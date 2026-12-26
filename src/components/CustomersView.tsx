import { useState } from 'react';
import { Search, Plus, X } from 'lucide-react';
import { formatRwf } from '../data/templates';
import { saveBusinessCustomerNote } from '../lib/operationsService';
import type {
  BusinessCustomerRecord,
  BusinessRecord,
  BusinessRole,
  MemberRecord,
} from '../types/sokostyle';

interface CustomersViewProps {
  business: BusinessRecord;
  activeRole: BusinessRole;
  members: MemberRecord[];
  customers: BusinessCustomerRecord[];
  onRefresh: () => Promise<void>;
}

export function CustomersView({
  business,
  activeRole,
  members,
  customers,
  onRefresh,
}: CustomersViewProps) {
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<{
    id?: string;
    name: string;
    phone: string;
    preferredStaffName: string;
    preferencesNote: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);

  const canSeeSpendAndPhone = activeRole !== 'staff';

  const filtered = customers.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      (canSeeSpendAndPhone && c.phone.toLowerCase().includes(q)) ||
      c.preferredStaffName.toLowerCase().includes(q)
    );
  });

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    setSaving(true);
    try {
      await saveBusinessCustomerNote(business.id, editing);
      setEditing(null);
      await onRefresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">Returning customer relationships</p>
          <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
            Customers
          </h2>
        </div>
        <button
          type="button"
          onClick={() =>
            setEditing({
              name: '',
              phone: '+250 788 ',
              preferredStaffName: '',
              preferencesNote: '',
            })
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-neutral-950 rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add customer note
        </button>
      </div>

      <div className="bg-white border border-neutral-200 rounded-xl p-4 relative">
        <Search className="w-4 h-4 text-neutral-400 absolute left-7 top-6.5" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={canSeeSpendAndPhone ? 'Search by name, phone number, or usual barber...' : 'Search by name or usual barber...'}
          className="w-full pl-9 pr-3.5 py-2 text-sm border border-neutral-300 rounded-lg"
        />
      </div>

      {activeRole === 'staff' && (
        <p className="text-xs text-neutral-500">
          Privacy mode: phone numbers and payment totals are hidden for staff accounts. Service preferences and usual barber notes remain visible.
        </p>
      )}

      <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <p className="p-10 text-sm text-neutral-500 text-center">
            No customer profiles recorded yet. Recording a payment or adding a note creates a returning customer profile automatically.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Usual barber / stylist</th>
                  <th className="py-3 px-4 font-medium">Service preferences</th>
                  <th className="py-3 px-4 font-medium text-right">Visits</th>
                  {canSeeSpendAndPhone && <th className="py-3 px-4 font-medium text-right">Recorded spend</th>}
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-neutral-100">
                    <td className="py-3 px-4">
                      <p className="font-medium text-neutral-950">{c.name}</p>
                      {canSeeSpendAndPhone && (
                        <p className="font-mono text-[11px] text-neutral-500">{c.phone || '—'}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs text-neutral-700">{c.preferredStaffName || 'No preference'}</td>
                    <td className="py-3 px-4 text-xs text-neutral-600 max-w-xs truncate">{c.preferencesNote || '—'}</td>
                    <td className="py-3 px-4 font-mono text-xs text-right tabular-nums">{c.visitsCount}</td>
                    {canSeeSpendAndPhone && (
                      <td className="py-3 px-4 font-mono text-xs text-right tabular-nums font-medium">
                        {formatRwf(c.totalSpentRwf)}
                      </td>
                    )}
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setEditing({
                            id: c.id,
                            name: c.name,
                            phone: c.phone,
                            preferredStaffName: c.preferredStaffName,
                            preferencesNote: c.preferencesNote,
                          })
                        }
                        className="text-xs font-medium text-[#0f766e] hover:underline cursor-pointer"
                      >
                        Edit notes
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl border border-neutral-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-neutral-950">Customer profile</h3>
              <button type="button" onClick={() => setEditing(null)} className="p-1 text-neutral-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSave(e)} className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Customer name *</span>
                <input
                  required
                  value={editing.name}
                  onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Phone number</span>
                <input
                  value={editing.phone}
                  onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Preferred barber / stylist</span>
                <select
                  value={editing.preferredStaffName}
                  onChange={(e) => setEditing({ ...editing, preferredStaffName: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="">No preference</option>
                  {members.filter((m) => m.status === 'active').map((m) => (
                    <option key={m.id} value={m.name}>{m.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Service preferences</span>
                <textarea
                  rows={3}
                  value={editing.preferencesNote}
                  onChange={(e) => setEditing({ ...editing, preferencesNote: e.target.value })}
                  placeholder="e.g. Low fade, sensitive skin, prefers warm towel"
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 text-sm font-semibold text-white bg-[#0f766e] rounded-lg disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save customer note'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
