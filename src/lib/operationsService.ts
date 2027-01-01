import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import { writePlatformAuditLog } from './identityService';
import type {
  BusinessCustomerRecord,
  MemberRecord,
  PaymentMethod,
  PaymentRecord,
  PaymentStatus,
  PublicReviewRecord,
  QueueTicketRecord,
  StaffAvailabilityStatus,
} from '../types/sokostyle';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`.slice(0, 64);
}

function makeCustomerKey(phone: string, _name: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 8) return `ph_${digits.slice(-12)}`;
  return `gst_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export const AVAILABILITY_META: Record<
  StaffAvailabilityStatus,
  { label: string; dotClass: string; textClass: string }
> = {
  available: { label: 'Available', dotClass: 'bg-emerald-500', textClass: 'text-emerald-700' },
  serving: { label: 'Serving', dotClass: 'bg-teal-600', textClass: 'text-[#0f766e]' },
  on_break: { label: 'On break', dotClass: 'bg-amber-500', textClass: 'text-amber-700' },
  unavailable: { label: 'Unavailable', dotClass: 'bg-red-500', textClass: 'text-red-700' },
  off_duty: { label: 'Off duty', dotClass: 'bg-neutral-400', textClass: 'text-neutral-500' },
};

export async function updateMemberAvailability(
  user: User,
  businessId: string,
  member: MemberRecord,
  nextStatus: StaffAvailabilityStatus,
): Promise<void> {
  const path = `businesses/${businessId}/members/${member.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'members', member.id), {
      availabilityStatus: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeId('log')), {
      businessId,
      scope: 'member',
      scopeId: member.id,
      scopeName: member.name.slice(0, 120),
      version: 1,
      changedByUid: user.uid,
      changedByName: (user.displayName || user.email || 'Staff').slice(0, 120),
      summary: `${member.name} availability changed to ${AVAILABILITY_META[nextStatus].label}.`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { availabilityStatus: member.availabilityStatus ?? 'available' },
      newValues: { availabilityStatus: nextStatus },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

/**
 * Atomically assigns the oldest eligible waiting ticket in a branch to an
 * available, service-qualified staff member using a Firestore transaction.
 * Prevents two barbers or receptionists from claiming the same ticket.
 */
export async function assignNextAvailableAtomic(
  user: User,
  businessId: string,
  ticketCandidate: QueueTicketRecord,
  memberCandidate: MemberRecord,
): Promise<{ ticketCode: string; staffName: string }> {
  const ticketRef = doc(db, 'businesses', businessId, 'queueTickets', ticketCandidate.id);
  const memberRef = doc(db, 'businesses', businessId, 'members', memberCandidate.id);
  const publicRef = doc(db, 'publicTickets', ticketCandidate.ticketCode);
  const logRef = doc(db, 'businesses', businessId, 'auditLogs', makeId('log'));

  try {
    const nowIso = new Date().toISOString();
    await runTransaction(db, async (tx) => {
      const [tSnap, mSnap] = await Promise.all([tx.get(ticketRef), tx.get(memberRef)]);
      if (!tSnap.exists()) throw new Error('Queue ticket no longer exists.');
      if (!mSnap.exists()) throw new Error('Selected staff member no longer exists.');

      const tData = tSnap.data() as QueueTicketRecord;
      const mData = mSnap.data() as MemberRecord;

      if (tData.status !== 'waiting') {
        throw new Error(`Ticket ${tData.ticketCode} was already ${tData.status.replace('_', ' ')}.`);
      }
      if (mData.status !== 'active') {
        throw new Error(`${mData.name} is not an active staff member.`);
      }
      const avail = mData.availabilityStatus ?? 'available';
      if (avail !== 'available') {
        throw new Error(`${mData.name} is currently ${AVAILABILITY_META[avail].label.toLowerCase()}.`);
      }
      if (mData.serviceIds.length > 0 && !mData.serviceIds.includes(tData.serviceId)) {
        throw new Error(`${mData.name} is not qualified for ${tData.serviceName}.`);
      }

      tx.update(ticketRef, {
        status: 'called',
        assignedStaffId: mData.linkedUid || memberCandidate.id,
        assignedStaffName: mData.name.slice(0, 120),
        calledAt: nowIso,
        updatedAt: serverTimestamp(),
      });
      tx.update(publicRef, {
        status: 'called',
        assignedStaffName: mData.name.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
      tx.update(memberRef, {
        availabilityStatus: 'serving',
        updatedAt: serverTimestamp(),
      });
      tx.set(logRef, {
        businessId,
        scope: 'queue',
        scopeId: ticketCandidate.id,
        scopeName: tData.ticketCode,
        version: 1,
        changedByUid: user.uid,
        changedByName: (user.displayName || user.email || 'Staff').slice(0, 120),
        summary: `Atomically assigned ${tData.ticketCode} to ${mData.name}.`,
        effectiveAt: nowIso.slice(0, 16).replace('T', ' ') + ' CAT',
        previousValues: { status: tData.status, assignedStaffName: tData.assignedStaffName },
        newValues: { status: 'called', assignedStaffName: mData.name },
        createdAt: serverTimestamp(),
      });
    });

    return { ticketCode: ticketCandidate.ticketCode, staffName: memberCandidate.name };
  } catch (err) {
    if (err instanceof Error && !err.message.includes('permission')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `businesses/${businessId}/queueTickets/${ticketCandidate.id}`);
  }
}

export async function loadBusinessPayments(
  businessId: string,
  scopedBranchIds?: string[] | null,
): Promise<PaymentRecord[]> {
  const path = `businesses/${businessId}/payments`;
  if (scopedBranchIds && scopedBranchIds.length === 0) {
    return [];
  }
  try {
    const q = scopedBranchIds
      ? query(
          collection(db, path),
          where('branchId', 'in', scopedBranchIds.slice(0, 30)),
          limit(120),
        )
      : query(collection(db, path), orderBy('createdAt', 'desc'), limit(120));
    const snap = await getDocs(q);
    const rows = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PaymentRecord, 'id'>),
    }));
    if (scopedBranchIds) {
      rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    }
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordServicePayment(
  user: User,
  businessId: string,
  input: {
    branchId: string;
    branchName: string;
    linkedKind: 'queue' | 'appointment' | 'direct';
    linkedId: string;
    linkedCode: string;
    customerName: string;
    customerPhone: string;
    serviceName: string;
    staffName: string;
    amountChargedRwf: number;
    discountRwf: number;
    amountReceivedRwf: number;
    tipRwf?: number;
    commissionRatePercent?: number;
    paymentMethod: PaymentMethod;
    notes?: string;
  },
): Promise<PaymentRecord> {
  const id = makeId('pay');
  const path = `businesses/${businessId}/payments/${id}`;
  const charged = Math.max(0, Math.round(input.amountChargedRwf));
  const discount = Math.min(charged, Math.max(0, Math.round(input.discountRwf)));
  const netDue = Math.max(0, charged - discount);
  const received = Math.max(0, Math.round(input.amountReceivedRwf));
  const balance = Math.max(0, netDue - received);
  const tipRwf = Math.max(0, Math.round(input.tipRwf ?? 0));
  const commissionRatePercent = Math.max(0, Math.min(100, Math.round(input.commissionRatePercent ?? 0)));
  const commissionRwf = Math.round((Math.min(received, netDue) * commissionRatePercent) / 100);
  const status: PaymentStatus =
    received === 0 && netDue > 0 ? 'unpaid' : balance > 0 ? 'partial' : 'paid';

  try {
    const batch = writeBatch(db);
    const payDoc = {
      businessId,
      branchId: input.branchId,
      branchName: input.branchName.slice(0, 100),
      linkedKind: input.linkedKind,
      linkedId: input.linkedId,
      linkedCode: input.linkedCode.slice(0, 32),
      customerName: input.customerName.trim().slice(0, 120) || 'Guest',
      customerPhone: input.customerPhone.trim().slice(0, 40),
      serviceName: input.serviceName.trim().slice(0, 120),
      staffName: input.staffName.trim().slice(0, 120) || 'Unassigned',
      amountChargedRwf: charged,
      discountRwf: discount,
      amountReceivedRwf: received,
      balanceRwf: balance,
      tipRwf,
      commissionRatePercent,
      commissionRwf,
      paymentMethod: input.paymentMethod,
      status,
      recordedByUid: user.uid,
      recordedByName: (user.displayName || user.email || 'Cashier').slice(0, 120),
      notes: (input.notes ?? '').trim().slice(0, 300),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    batch.set(doc(db, 'businesses', businessId, 'payments', id), payDoc);

    if (input.linkedKind === 'queue' && input.linkedId) {
      batch.update(doc(db, 'businesses', businessId, 'queueTickets', input.linkedId), {
        paymentId: id,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeId('log')), {
      businessId,
      scope: 'payment',
      scopeId: id,
      scopeName: input.linkedCode || input.serviceName,
      version: 1,
      changedByUid: user.uid,
      changedByName: (user.displayName || user.email || 'Cashier').slice(0, 120),
      summary: `Recorded ${status} payment (${received.toLocaleString()} / ${netDue.toLocaleString()} RWF${tipRwf > 0 ? `, tip ${tipRwf.toLocaleString()} RWF` : ''} via ${input.paymentMethod.replace('_', ' ')}).`,
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: {},
      newValues: { amountChargedRwf: charged, discountRwf: discount, amountReceivedRwf: received, balanceRwf: balance, tipRwf, commissionRatePercent, commissionRwf, paymentMethod: input.paymentMethod, status },
      createdAt: serverTimestamp(),
    });

    await batch.commit();

    // Best-effort customer profile visit counter update
    if (input.customerName.trim()) {
      void upsertBusinessCustomerStats(businessId, {
        name: input.customerName.trim(),
        phone: input.customerPhone.trim(),
        preferredStaffName: input.staffName.trim(),
        amountReceivedRwf: received,
      }).catch(() => {});
    }

    return { id, ...payDoc, createdAt: null, updatedAt: null };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function markPaymentRefunded(
  user: User,
  businessId: string,
  payment: PaymentRecord,
  reason: string,
): Promise<void> {
  const path = `businesses/${businessId}/payments/${payment.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'payments', payment.id), {
      status: 'refunded',
      notes: `${payment.notes ? payment.notes + ' | ' : ''}Refunded: ${reason.trim()}`.slice(0, 300),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'auditLogs', makeId('log')), {
      businessId,
      scope: 'payment',
      scopeId: payment.id,
      scopeName: payment.linkedCode || payment.serviceName,
      version: 1,
      changedByUid: user.uid,
      changedByName: (user.displayName || user.email || 'Owner').slice(0, 120),
      summary: `Payment marked refunded: ${reason.trim()}`.slice(0, 240),
      effectiveAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' CAT',
      previousValues: { status: payment.status, amountReceivedRwf: payment.amountReceivedRwf },
      newValues: { status: 'refunded', reason: reason.trim() },
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadBusinessCustomers(businessId: string): Promise<BusinessCustomerRecord[]> {
  const path = `businesses/${businessId}/customers`;
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('updatedAt', 'desc'), limit(100)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<BusinessCustomerRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function upsertBusinessCustomerStats(
  businessId: string,
  input: {
    name: string;
    phone: string;
    preferredStaffName?: string;
    preferencesNote?: string;
    amountReceivedRwf: number;
  },
): Promise<void> {
  const key = makeCustomerKey(input.phone, input.name);
  const ref = doc(db, 'businesses', businessId, 'customers', key);
  const todayLabel = new Date().toISOString().slice(0, 10);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      tx.set(ref, {
        businessId,
        name: input.name.slice(0, 120),
        phone: input.phone.slice(0, 40),
        preferredStaffName: (input.preferredStaffName ?? '').slice(0, 120),
        preferencesNote: (input.preferencesNote ?? '').slice(0, 400),
        visitsCount: 1,
        totalSpentRwf: Math.max(0, Math.round(input.amountReceivedRwf)),
        lastVisitLabel: todayLabel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data() as BusinessCustomerRecord;
      tx.update(ref, {
        name: input.name.slice(0, 120),
        phone: (input.phone || existing.phone).slice(0, 40),
        preferredStaffName: (input.preferredStaffName || existing.preferredStaffName).slice(0, 120),
        visitsCount: (existing.visitsCount || 0) + 1,
        totalSpentRwf: (existing.totalSpentRwf || 0) + Math.max(0, Math.round(input.amountReceivedRwf)),
        lastVisitLabel: todayLabel,
        updatedAt: serverTimestamp(),
      });
    }
  });
}

export async function saveBusinessCustomerNote(
  businessId: string,
  input: {
    id?: string;
    name: string;
    phone: string;
    preferredStaffName: string;
    preferencesNote: string;
  },
): Promise<void> {
  const id = input.id || makeCustomerKey(input.phone, input.name);
  const ref = doc(db, 'businesses', businessId, 'customers', id);
  const path = `businesses/${businessId}/customers/${id}`;
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        tx.set(ref, {
          businessId,
          name: input.name.trim().slice(0, 120),
          phone: input.phone.trim().slice(0, 40),
          preferredStaffName: input.preferredStaffName.trim().slice(0, 120),
          preferencesNote: input.preferencesNote.trim().slice(0, 400),
          visitsCount: 0,
          totalSpentRwf: 0,
          lastVisitLabel: 'New record',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(ref, {
          name: input.name.trim().slice(0, 120),
          phone: input.phone.trim().slice(0, 40),
          preferredStaffName: input.preferredStaffName.trim().slice(0, 120),
          preferencesNote: input.preferencesNote.trim().slice(0, 400),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function loadBusinessReviews(businessId: string): Promise<PublicReviewRecord[]> {
  const path = 'publicReviews';
  try {
    const snap = await getDocs(
      query(collection(db, path), where('businessId', '==', businessId), limit(50)),
    );
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicReviewRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function submitVerifiedReview(input: {
  businessId: string;
  slug: string;
  branchName: string;
  serviceName: string;
  ticketCode: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<string> {
  const cleanCode = input.ticketCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const id = `rev_${cleanCode}`;
  const path = `publicReviews/${id}`;
  try {
    const revRef = doc(db, 'publicReviews', id);
    const existing = await getDoc(revRef);
    if (existing.exists()) {
      throw new Error('A verified review has already been submitted for this code.');
    }
    await setDoc(revRef, {
      businessId: input.businessId,
      slug: input.slug,
      branchName: input.branchName.slice(0, 100),
      serviceName: input.serviceName.slice(0, 100),
      ticketCode: cleanCode,
      authorName: (input.authorName.trim() || 'Verified guest').slice(0, 80),
      rating: Math.max(1, Math.min(5, Math.round(input.rating))),
      comment: input.comment.trim().slice(0, 600),
      verificationType: 'verified_code',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    if (err instanceof Error && err.message.includes('already been submitted')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

function hashPhoneKey(businessId: string, digits: string): string {
  const str = `${businessId}:${digits}`;
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`
    .slice(0, 12)
    .toUpperCase();
}

export async function submitPublicReview(input: {
  businessId: string;
  slug: string;
  branchName: string;
  serviceName: string;
  authorName: string;
  phone?: string;
  rating: number;
  comment: string;
}): Promise<{
  id: string;
  ticketCode: string;
  verificationType: 'phone' | 'open';
  phoneLast4?: string;
}> {
  const rawDigits = (input.phone ?? '').replace(/[^\d]/g, '');
  const hasPhone = rawDigits.length >= 6;
  const bizShort = input.businessId.replace(/[^a-zA-Z0-9]/g, '').slice(-10) || 'biz';
  const commentClean = input.comment.trim().slice(0, 600);
  if (commentClean.length < 3) {
    throw new Error('Pick a quick message template or write at least a few words.');
  }

  let id: string;
  let ticketCode: string;
  let verificationType: 'phone' | 'open';
  let phoneLast4: string | undefined;

  if (hasPhone) {
    const hash = hashPhoneKey(input.businessId, rawDigits);
    phoneLast4 = rawDigits.slice(-4);
    ticketCode = `PH_${hash}`;
    id = `rev_ph_${bizShort}_${hash}`;
    verificationType = 'phone';
  } else {
    const rand = `${Date.now().toString(36).toUpperCase().slice(-5)}${Math.random().toString(36).toUpperCase().slice(2, 6)}`;
    ticketCode = `OPEN_${rand}`.slice(0, 24);
    id = `rev_open_${bizShort}_${rand}`;
    verificationType = 'open';
  }

  const path = `publicReviews/${id}`;
  try {
    const revRef = doc(db, 'publicReviews', id);
    if (hasPhone) {
      const existing = await getDoc(revRef);
      if (existing.exists()) {
        throw new Error('A review has already been submitted for this phone number at this business.');
      }
    }
    const payload: Record<string, unknown> = {
      businessId: input.businessId,
      slug: input.slug,
      branchName: (input.branchName.trim() || 'Main Branch').slice(0, 100),
      serviceName: (input.serviceName.trim() || 'General Service').slice(0, 100),
      ticketCode,
      authorName: (input.authorName.trim() || 'Customer').slice(0, 80),
      rating: Math.max(1, Math.min(5, Math.round(input.rating))),
      comment: commentClean,
      verificationType,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (phoneLast4) {
      payload.phoneLast4 = phoneLast4;
    }
    await setDoc(revRef, payload);
    return { id, ticketCode, verificationType, phoneLast4 };
  } catch (err) {
    if (err instanceof Error && err.message.includes('already been submitted')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function replyToReview(reviewId: string, reply: string): Promise<void> {
  const path = `publicReviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'publicReviews', reviewId), {
      businessReply: reply.trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function flagPublicReview(reviewId: string, reason: string): Promise<void> {
  const path = `publicReviews/${reviewId}`;
  try {
    await updateDoc(doc(db, 'publicReviews', reviewId), {
      flagged: true,
      flagReason: (reason.trim() || 'Flagged for moderation').slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadAllReviewsForAdmin(): Promise<PublicReviewRecord[]> {
  const path = 'publicReviews';
  try {
    const snap = await getDocs(query(collection(db, path), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PublicReviewRecord, 'id'>),
    }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function moderatePublicReview(
  adminUser: User,
  review: PublicReviewRecord,
  moderationStatus: 'visible' | 'hidden',
  reason: string,
): Promise<void> {
  const path = `publicReviews/${review.id}`;
  try {
    await updateDoc(doc(db, 'publicReviews', review.id), {
      moderationStatus,
      flagged: moderationStatus === 'visible' ? false : Boolean(review.flagged),
      updatedAt: serverTimestamp(),
    });
    await writePlatformAuditLog(adminUser, {
      action: `review_${moderationStatus}`,
      targetType: 'review',
      targetId: review.id,
      targetName: `${review.ticketCode} (${review.authorName})`,
      reason: reason.trim() || `Review marked ${moderationStatus}`,
      previousValues: { moderationStatus: review.moderationStatus ?? 'visible', flagged: Boolean(review.flagged) },
      newValues: { moderationStatus },
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}
