import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  CommissionRuleRecord,
  ExpenseCategory,
  ExpenseRecord,
  MarketingCampaignRecord,
  PaymentMethod,
  PosSaleItem,
  PosSaleRecord,
  ProductRecord,
  StockMovementRecord,
  StockMovementType,
  SupplierRecord,
} from '../types/sokostyle';

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function makeReceiptCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `POS-${num}-${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function actorName(user: User): string {
  return (user.displayName || user.email || 'Staff').slice(0, 120);
}

// ---------------------------------------------------------------------------
// Expenses
// ---------------------------------------------------------------------------
export async function loadExpenses(businessId: string): Promise<ExpenseRecord[]> {
  const path = `businesses/${businessId}/expenses`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ExpenseRecord, 'id'>) }));
    rows.sort((a, b) => (b.incurredDate || '').localeCompare(a.incurredDate || ''));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createExpense(
  user: User,
  businessId: string,
  input: {
    branchId?: string;
    branchName?: string;
    category: ExpenseCategory;
    description: string;
    amountRwf: number;
    paymentMethod: PaymentMethod;
    incurredDate: string;
  },
): Promise<string> {
  const id = makeId('exp');
  const path = `businesses/${businessId}/expenses/${id}`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'expenses', id), {
      businessId,
      ...(input.branchId ? { branchId: input.branchId.slice(0, 128) } : {}),
      ...(input.branchName ? { branchName: input.branchName.slice(0, 100) } : {}),
      category: input.category,
      description: input.description.trim().slice(0, 240) || 'Operating expense',
      amountRwf: Math.max(0, Math.round(input.amountRwf)),
      paymentMethod: input.paymentMethod,
      incurredDate: input.incurredDate.slice(0, 16),
      recordedByUid: user.uid,
      recordedByName: actorName(user),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteExpense(businessId: string, expenseId: string): Promise<void> {
  const path = `businesses/${businessId}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'expenses', expenseId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// Suppliers
// ---------------------------------------------------------------------------
export async function loadSuppliers(businessId: string): Promise<SupplierRecord[]> {
  const path = `businesses/${businessId}/suppliers`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupplierRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createSupplier(
  businessId: string,
  input: {
    name: string;
    contactName?: string;
    phone: string;
    email?: string;
    category: string;
    notes?: string;
  },
): Promise<string> {
  const id = makeId('sup');
  const path = `businesses/${businessId}/suppliers/${id}`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'suppliers', id), {
      businessId,
      name: input.name.trim().slice(0, 120),
      ...(input.contactName?.trim() ? { contactName: input.contactName.trim().slice(0, 120) } : {}),
      phone: input.phone.trim().slice(0, 40),
      ...(input.email?.trim() ? { email: input.email.trim().slice(0, 160) } : {}),
      category: input.category.trim().slice(0, 60) || 'Hair care',
      ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 400) } : {}),
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateSupplierStatus(
  businessId: string,
  supplierId: string,
  status: 'active' | 'archived',
): Promise<void> {
  const path = `businesses/${businessId}/suppliers/${supplierId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'suppliers', supplierId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Inventory & Stock Movements (shared with online storefront products!)
// ---------------------------------------------------------------------------
export async function loadStockMovements(businessId: string): Promise<StockMovementRecord[]> {
  const path = `businesses/${businessId}/stockMovements`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StockMovementRecord, 'id'>) }));
    rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function recordStockAdjustment(
  user: User,
  businessId: string,
  product: ProductRecord,
  input: {
    type: StockMovementType;
    qtyChange: number; // positive magnitude; sign applied by type for 'damaged'/'sale'
    supplierName?: string;
    note?: string;
  },
): Promise<number> {
  const path = `businesses/${businessId}/products/${product.id}`;
  const signedDelta =
    input.type === 'in'
      ? Math.abs(Math.round(input.qtyChange))
      : input.type === 'damaged' || input.type === 'sale'
        ? -Math.abs(Math.round(input.qtyChange))
        : Math.round(input.qtyChange);
  const nextQty = Math.max(0, Math.min(100000, Math.round(product.stockQty + signedDelta)));
  const actualDelta = nextQty - product.stockQty;
  const moveId = makeId('mov');
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'products', product.id), {
      stockQty: nextQty,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'businesses', businessId, 'stockMovements', moveId), {
      businessId,
      productId: product.id,
      productName: product.name.slice(0, 120),
      type: input.type,
      qtyDelta: actualDelta,
      resultingQty: nextQty,
      ...(input.supplierName?.trim() ? { supplierName: input.supplierName.trim().slice(0, 120) } : {}),
      ...(input.note?.trim() ? { note: input.note.trim().slice(0, 240) } : {}),
      recordedByUid: user.uid,
      recordedByName: actorName(user),
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return nextQty;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Unified POS & Sales (updates Payments Ledger + Product Stock atomically!)
// ---------------------------------------------------------------------------
export async function loadPosSales(businessId: string): Promise<PosSaleRecord[]> {
  const path = `businesses/${businessId}/posSales`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(150)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PosSaleRecord, 'id'>) }));
    rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createPosSale(
  user: User,
  businessId: string,
  input: {
    branchId: string;
    branchName: string;
    customerName: string;
    customerPhone: string;
    staffName: string;
    items: PosSaleItem[];
    discountRwf: number;
    paymentMethod: PaymentMethod;
    notes?: string;
    productsSnapshot: ProductRecord[];
  },
): Promise<{ saleId: string; receiptCode: string; totalRwf: number }> {
  const saleId = makeId('pos');
  const paymentId = makeId('pay');
  const receiptCode = makeReceiptCode();
  const path = `businesses/${businessId}/posSales/${saleId}`;

  const subtotalRwf = Math.max(
    0,
    input.items.reduce((sum, item) => sum + Math.round(item.unitPriceRwf) * Math.max(1, Math.round(item.qty)), 0),
  );
  const discountRwf = Math.max(0, Math.min(subtotalRwf, Math.round(input.discountRwf || 0)));
  const totalRwf = Math.max(0, subtotalRwf - discountRwf);
  const summaryName = input.items
    .map((i) => (i.qty > 1 ? `${i.name} ×${i.qty}` : i.name))
    .join(', ')
    .slice(0, 120);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businesses', businessId, 'posSales', saleId), {
      businessId,
      branchId: input.branchId.slice(0, 128),
      branchName: input.branchName.slice(0, 100),
      receiptCode,
      customerName: (input.customerName.trim() || 'Walk-in Client').slice(0, 120),
      customerPhone: input.customerPhone.trim().slice(0, 40),
      staffName: (input.staffName.trim() || actorName(user)).slice(0, 120),
      items: input.items.slice(0, 40).map((it) => ({
        kind: it.kind,
        refId: it.refId.slice(0, 128),
        name: it.name.slice(0, 100),
        unitPriceRwf: Math.max(0, Math.round(it.unitPriceRwf)),
        qty: Math.max(1, Math.round(it.qty)),
      })),
      subtotalRwf,
      discountRwf,
      totalRwf,
      paymentMethod: input.paymentMethod,
      status: 'completed',
      paymentId,
      cashierUid: user.uid,
      cashierName: actorName(user),
      ...(input.notes?.trim() ? { notes: input.notes.trim().slice(0, 300) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Record matching entry in Payments Ledger
    batch.set(doc(db, 'businesses', businessId, 'payments', paymentId), {
      businessId,
      branchId: input.branchId.slice(0, 128),
      branchName: input.branchName.slice(0, 100),
      linkedKind: 'direct',
      linkedId: saleId,
      linkedCode: receiptCode,
      customerName: (input.customerName.trim() || 'Walk-in Client').slice(0, 120),
      customerPhone: input.customerPhone.trim().slice(0, 40),
      serviceName: summaryName || 'POS Sale',
      staffName: (input.staffName.trim() || actorName(user)).slice(0, 120),
      amountChargedRwf: subtotalRwf,
      discountRwf,
      amountReceivedRwf: totalRwf,
      balanceRwf: 0,
      paymentMethod: input.paymentMethod,
      status: 'paid',
      recordedByUid: user.uid,
      recordedByName: actorName(user),
      notes: `POS receipt ${receiptCode}${input.notes?.trim() ? ` · ${input.notes.trim()}` : ''}`.slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Atomically decrement shared product inventory & log movement
    for (const item of input.items) {
      if (item.kind !== 'product') continue;
      const prod = input.productsSnapshot.find((p) => p.id === item.refId);
      if (!prod) continue;
      const nextQty = Math.max(0, Math.round(prod.stockQty - item.qty));
      const delta = nextQty - prod.stockQty;
      batch.update(doc(db, 'businesses', businessId, 'products', prod.id), {
        stockQty: nextQty,
        updatedAt: serverTimestamp(),
      });
      const movId = makeId('mov');
      batch.set(doc(db, 'businesses', businessId, 'stockMovements', movId), {
        businessId,
        productId: prod.id,
        productName: prod.name.slice(0, 120),
        type: 'sale',
        qtyDelta: delta,
        resultingQty: nextQty,
        note: `POS receipt ${receiptCode}`,
        recordedByUid: user.uid,
        recordedByName: actorName(user),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return { saleId, receiptCode, totalRwf };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function refundPosSale(businessId: string, sale: PosSaleRecord): Promise<void> {
  const path = `businesses/${businessId}/posSales/${sale.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', businessId, 'posSales', sale.id), {
      status: 'refunded',
      updatedAt: serverTimestamp(),
    });
    if (sale.paymentId) {
      batch.update(doc(db, 'businesses', businessId, 'payments', sale.paymentId), {
        status: 'refunded',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

// ---------------------------------------------------------------------------
// Staff Commission Rules
// ---------------------------------------------------------------------------
export async function loadCommissionRules(businessId: string): Promise<CommissionRuleRecord[]> {
  const path = `businesses/${businessId}/commissionRules`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommissionRuleRecord, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveCommissionRule(
  businessId: string,
  memberId: string,
  memberName: string,
  serviceRatePercent: number,
  productRatePercent: number,
): Promise<void> {
  const path = `businesses/${businessId}/commissionRules/${memberId}`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'commissionRules', memberId), {
      businessId,
      memberId: memberId.slice(0, 128),
      memberName: memberName.slice(0, 120),
      serviceRatePercent: Math.max(0, Math.min(100, Math.round(serviceRatePercent))),
      productRatePercent: Math.max(0, Math.min(100, Math.round(productRatePercent))),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

// ---------------------------------------------------------------------------
// Marketing Campaigns
// ---------------------------------------------------------------------------
export async function loadCampaigns(businessId: string): Promise<MarketingCampaignRecord[]> {
  const path = `businesses/${businessId}/campaigns`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(100)));
    const rows = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketingCampaignRecord, 'id'>) }));
    rows.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    return rows;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function createCampaign(
  user: User,
  businessId: string,
  input: {
    title: string;
    channel: 'whatsapp' | 'announcement' | 'qr';
    audience: 'all' | 'returning' | 'inactive';
    message: string;
    discountCode?: string;
    recipientCount: number;
  },
): Promise<string> {
  const id = makeId('cmp');
  const path = `businesses/${businessId}/campaigns/${id}`;
  try {
    await setDoc(doc(db, 'businesses', businessId, 'campaigns', id), {
      businessId,
      title: input.title.trim().slice(0, 120),
      channel: input.channel,
      audience: input.audience,
      message: input.message.trim().slice(0, 600),
      ...(input.discountCode?.trim() ? { discountCode: input.discountCode.trim().toUpperCase().slice(0, 40) } : {}),
      status: 'active',
      recipientCount: Math.max(0, Math.round(input.recipientCount)),
      createdByUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateCampaignStatus(
  businessId: string,
  campaignId: string,
  status: 'draft' | 'active' | 'sent',
): Promise<void> {
  const path = `businesses/${businessId}/campaigns/${campaignId}`;
  try {
    await updateDoc(doc(db, 'businesses', businessId, 'campaigns', campaignId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteCampaign(businessId: string, campaignId: string): Promise<void> {
  const path = `businesses/${businessId}/campaigns/${campaignId}`;
  try {
    await deleteDoc(doc(db, 'businesses', businessId, 'campaigns', campaignId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ---------------------------------------------------------------------------
// CSV Export helper
// ---------------------------------------------------------------------------
export function exportRowsToCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
