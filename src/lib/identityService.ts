import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  BusinessCategory,
  BusinessRecord,
  BusinessRole,
  InvitationRecord,
  MemberRecord,
  PermissionKey,
  PlatformAuditLogRecord,
  UserMembershipRecord,
} from '../types/sokostyle';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`.slice(0, 64);
}

/**
 * Loads ALL business memberships for a personal SokoStyle account (active or revoked).
 * Supports one account holding Owner at Business A, Barber at Business B, etc.
 */
export async function loadUserMemberships(uid: string): Promise<UserMembershipRecord[]> {
  const path = `users/${uid}/memberships`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => d.data() as UserMembershipRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Loads authorized BusinessRecords across both owned businesses and staff memberships.
 * Always re-checks server-side access on every getDoc.
 */
export async function loadAuthorizedWorkspaces(uid: string): Promise<{
  businesses: BusinessRecord[];
  memberships: UserMembershipRecord[];
}> {
  const [memberships, ownedSnap] = await Promise.all([
    loadUserMemberships(uid),
    getDocs(query(collection(db, 'businesses'), where('ownerId', '==', uid), limit(25))).catch(
      (err) => handleFirestoreError(err, OperationType.LIST, 'businesses'),
    ),
  ]);

  const byId = new Map<string, BusinessRecord>();
  ownedSnap.docs.forEach((d) => {
    byId.set(d.id, { id: d.id, ...(d.data() as Omit<BusinessRecord, 'id'>) });
  });

  // Load businesses where user is an active invited/linked member
  const memberBizIds = memberships
    .filter((m) => m.status === 'active' && !byId.has(m.businessId))
    .map((m) => m.businessId);

  await Promise.all(
    memberBizIds.map(async (bizId) => {
      try {
        const snap = await getDoc(doc(db, 'businesses', bizId));
        if (snap.exists()) {
          byId.set(snap.id, { id: snap.id, ...(snap.data() as Omit<BusinessRecord, 'id'>) });
        }
      } catch {
        // If access was revoked between listing and fetch, silently skip stale membership
      }
    }),
  );

  // Merge implicit owner memberships for legacy businesses created before membership index existed
  const memMap = new Map<string, UserMembershipRecord>();
  memberships.forEach((m) => memMap.set(m.businessId, m));

  ownedSnap.docs.forEach((d) => {
    const biz = d.data() as Omit<BusinessRecord, 'id'>;
    if (!memMap.has(d.id)) {
      memMap.set(d.id, {
        userId: uid,
        businessId: d.id,
        businessName: biz.name,
        businessCategory: biz.category,
        memberId: 'owner',
        role: 'owner',
        permissions: [
          'view_business_profile',
          'edit_business_identity',
          'create_branch',
          'edit_branch_settings',
          'archive_branch',
          'manage_users',
          'assign_branch_staff',
          'change_template',
          'edit_branch_workflow',
          'manage_services',
          'view_config_history',
        ],
        branchIds: [],
        status: 'active',
      });
    }
  });

  const businesses = Array.from(byId.values()).sort((a, b) => {
    const at = a.updatedAt?.toMillis?.() ?? 0;
    const bt = b.updatedAt?.toMillis?.() ?? 0;
    return bt - at;
  });

  return { businesses, memberships: Array.from(memMap.values()) };
}

/**
 * Ensures the owner's membership index doc exists in users/{uid}/memberships/{businessId}.
 */
export async function syncOwnerMembershipIndex(
  ownerUid: string,
  business: { id: string; name: string; category: BusinessCategory },
  memberId = 'owner',
): Promise<void> {
  const path = `users/${ownerUid}/memberships/${business.id}`;
  try {
    await setDoc(
      doc(db, 'users', ownerUid, 'memberships', business.id),
      {
        userId: ownerUid,
        businessId: business.id,
        businessName: business.name.slice(0, 120),
        businessCategory: business.category,
        memberId,
        role: 'owner' as BusinessRole,
        permissions: [
          'view_business_profile',
          'edit_business_identity',
          'create_branch',
          'edit_branch_settings',
          'archive_branch',
          'manage_users',
          'assign_branch_staff',
          'change_template',
          'edit_branch_workflow',
          'manage_services',
          'view_config_history',
        ] as PermissionKey[],
        branchIds: [],
        status: 'active',
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Sends an explicit business staff invitation to a verified email identity.
 * NEVER silently grants access — the invitee must accept it explicitly.
 */
export async function createStaffInvitation(
  actor: User,
  business: BusinessRecord,
  member: MemberRecord,
): Promise<string> {
  const email = (member.email ?? '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('A valid staff email address is required to send an invitation.');
  }
  const invId = makeId('inv');
  const path = `invitations/${invId}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'invitations', invId), {
      businessId: business.id,
      businessName: business.name.slice(0, 120),
      businessCategory: business.category,
      memberId: member.id,
      invitedEmail: email.slice(0, 160),
      invitedName: member.name.trim().slice(0, 120),
      role: member.role,
      permissions: member.permissions.slice(0, 20),
      branchIds: member.branchIds.slice(0, 20),
      status: 'pending',
      invitedByUid: actor.uid,
      invitedByName: (actor.displayName || actor.email || 'Owner').slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'businesses', business.id, 'members', member.id), {
      status: 'invited',
      email,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', business.id, 'auditLogs', makeId('log')), {
      businessId: business.id,
      scope: 'member',
      scopeId: member.id,
      scopeName: member.name.slice(0, 120),
      version: 1,
      changedByUid: actor.uid,
      changedByName: (actor.displayName || actor.email || 'Owner').slice(0, 120),
      summary: `Sent staff invitation to ${email} as ${member.role.replace('_', ' ')}.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: member.status },
      newValues: { status: 'invited', invitedEmail: email, role: member.role },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return invId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadMyPendingInvitations(email: string | null | undefined): Promise<InvitationRecord[]> {
  if (!email) return [];
  const normalized = email.trim().toLowerCase();
  const path = 'invitations';
  try {
    const q = query(
      collection(db, path),
      where('invitedEmail', '==', normalized),
      limit(30),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<InvitationRecord, 'id'>) }))
      .filter((inv) => inv.status === 'pending');
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function loadBusinessInvitations(businessId: string): Promise<InvitationRecord[]> {
  const path = 'invitations';
  try {
    const q = query(
      collection(db, path),
      where('businessId', '==', businessId),
      limit(40),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InvitationRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

/**
 * Atomic acceptance of a pending invitation:
 * 1) flips invitation status pending -> accepted
 * 2) creates businesses/{biz}/access/{uid} with exact role/permissions/branchIds
 * 3) creates/updates users/{uid}/memberships/{biz}
 * 4) links businesses/{biz}/members/{memberId}.linkedUid = user.uid
 * All validated atomically by Firestore security rules using get()/getAfter().
 */
export async function acceptInvitation(user: User, inv: InvitationRecord): Promise<void> {
  const path = `invitations/${inv.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'invitations', inv.id), {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', inv.businessId, 'access', user.uid), {
      businessId: inv.businessId,
      uid: user.uid,
      role: inv.role,
      permissions: inv.permissions,
      branchIds: inv.branchIds,
      status: 'active',
      invitationId: inv.id,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'memberships', inv.businessId), {
      userId: user.uid,
      businessId: inv.businessId,
      businessName: inv.businessName,
      businessCategory: inv.businessCategory,
      memberId: inv.memberId,
      role: inv.role,
      permissions: inv.permissions,
      branchIds: inv.branchIds,
      status: 'active',
      invitationId: inv.id,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'businesses', inv.businessId, 'members', inv.memberId), {
      linkedUid: user.uid,
      status: 'active',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function declineInvitation(invId: string): Promise<void> {
  const path = `invitations/${invId}`;
  try {
    await updateDoc(doc(db, 'invitations', invId), {
      status: 'declined',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function revokeInvitation(invId: string): Promise<void> {
  const path = `invitations/${invId}`;
  try {
    await updateDoc(doc(db, 'invitations', invId), {
      status: 'revoked',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Revokes a linked staff member's business access WITHOUT deleting their personal SokoStyle account
 * or customer history or other business memberships.
 */
export async function revokeMemberAccess(
  actor: User,
  business: BusinessRecord,
  member: MemberRecord,
): Promise<void> {
  const path = `businesses/${business.id}/members/${member.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', business.id, 'members', member.id), {
      status: 'inactive',
      updatedAt: serverTimestamp(),
    });
    if (member.linkedUid) {
      batch.set(
        doc(db, 'businesses', business.id, 'access', member.linkedUid),
        {
          businessId: business.id,
          uid: member.linkedUid,
          role: member.role,
          permissions: [],
          branchIds: [],
          status: 'revoked',
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      batch.set(
        doc(db, 'users', member.linkedUid, 'memberships', business.id),
        {
          userId: member.linkedUid,
          businessId: business.id,
          businessName: business.name,
          businessCategory: business.category,
          memberId: member.id,
          role: member.role,
          permissions: [],
          branchIds: [],
          status: 'revoked',
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    }
    batch.set(doc(db, 'businesses', business.id, 'auditLogs', makeId('log')), {
      businessId: business.id,
      scope: 'member',
      scopeId: member.id,
      scopeName: member.name.slice(0, 120),
      version: 1,
      changedByUid: actor.uid,
      changedByName: (actor.displayName || actor.email || 'Owner').slice(0, 120),
      summary: `Revoked business membership for ${member.name}. Personal SokoStyle account remains active.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: member.status },
      newValues: { status: 'inactive', accessStatus: 'revoked' },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Links an existing guest queue ticket to a signed-in customer account after verifying the code exists.
 * NEVER auto-merges by name or phone number.
 */
export async function claimGuestQueueTicket(user: User, ticketCode: string): Promise<boolean> {
  const clean = ticketCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (clean.length < 4) return false;
  const pubSnap = await getDoc(doc(db, 'publicTickets', clean));
  if (!pubSnap.exists()) return false;
  const data = pubSnap.data() as {
    ticketCode: string;
    businessId: string;
    businessName: string;
    branchName: string;
    serviceName: string;
    status: string;
  };
  const path = `users/${user.uid}/activity/claimed_${clean}`;
  try {
    await setDoc(doc(db, 'users', user.uid, 'activity', `claimed_${clean}`), {
      userId: user.uid,
      kind: 'queue',
      businessId: data.businessId,
      businessName: data.businessName,
      branchName: data.branchName,
      code: data.ticketCode,
      serviceName: data.serviceName,
      priceRwf: 0,
      status: data.status,
      scheduledLabel: 'Linked guest ticket',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Writes an append-only central platform admin audit log entry.
 */
export async function writePlatformAuditLog(
  adminUser: User,
  entry: {
    action: string;
    targetType: PlatformAuditLogRecord['targetType'];
    targetId: string;
    targetName: string;
    reason: string;
    previousValues: Record<string, unknown>;
    newValues: Record<string, unknown>;
  },
): Promise<void> {
  const id = makeId('plog');
  const path = `platformAuditLogs/${id}`;
  try {
    await setDoc(doc(db, 'platformAuditLogs', id), {
      actorUid: adminUser.uid,
      actorEmail: (adminUser.email ?? '').slice(0, 160),
      actorName: (adminUser.displayName || adminUser.email || 'Superadmin').slice(0, 120),
      action: entry.action.slice(0, 80),
      targetType: entry.targetType,
      targetId: entry.targetId.slice(0, 128),
      targetName: entry.targetName.slice(0, 120),
      reason: entry.reason.slice(0, 300),
      previousValues: entry.previousValues,
      newValues: entry.newValues,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function loadPlatformAuditLogs(): Promise<PlatformAuditLogRecord[]> {
  const path = 'platformAuditLogs';
  try {
    const snap = await getDocs(
      query(collection(db, path), orderBy('createdAt', 'desc'), limit(80)),
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PlatformAuditLogRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}
