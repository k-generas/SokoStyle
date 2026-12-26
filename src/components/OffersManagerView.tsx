import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ExternalLink,
  PauseCircle,
  PlayCircle,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import {
  createPublicOffer,
  deletePublicOffer,
  loadBusinessOffers,
  updatePublicOfferStatus,
} from '../lib/platformService';
import type { BranchRecord, BusinessRecord, PublicOfferRecord } from '../types/sokostyle';

interface OffersManagerViewProps {
  business: BusinessRecord;
  branches: BranchRecord[];
}

export function OffersManagerView({ business, branches }: OffersManagerViewProps) {
  const [offers, setOffers] = useState<PublicOfferRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [discountLabel, setDiscountLabel] = useState('');
  const [description, setDescription] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [validUntil, setValidUntil] = useState('');

  const primaryDistrict =
    branches.find((b) => b.status === 'active')?.district ||
    branches[0]?.district ||
    'Kigali';

  const fetchOffers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await loadBusinessOffers(business.id, business.ownerId);
      setOffers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load offers.');
    } finally {
      setLoading(false);
    }
  }, [business.id, business.ownerId]);

  useEffect(() => {
    void fetchOffers();
  }, [fetchOffers]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !discountLabel.trim()) {
      setError('Please enter both a promotion title and discount label.');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await createPublicOffer(business, primaryDistrict, {
        title,
        discountLabel,
        description,
        promoCode,
        validUntil,
      });
      setTitle('');
      setDiscountLabel('');
      setDescription('');
      setPromoCode('');
      setValidUntil('');
      setNotice('Promotion published live on /offers.');
      await fetchOffers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not publish promotion.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (offer: PublicOfferRecord) => {
    const next = offer.status === 'active' ? 'paused' : 'active';
    setError(null);
    setNotice(null);
    try {
      await updatePublicOfferStatus(offer.id, next);
      setOffers((prev) =>
        prev.map((o) => (o.id === offer.id ? { ...o, status: next } : o)),
      );
      setNotice(next === 'active' ? `"${offer.title}" is now live.` : `"${offer.title}" paused.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update offer status.');
    }
  };

  const handleDelete = async (offer: PublicOfferRecord) => {
    setError(null);
    setNotice(null);
    try {
      await deletePublicOffer(offer.id);
      setOffers((prev) => prev.filter((o) => o.id !== offer.id));
      setNotice(`Removed "${offer.title}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete offer.');
    }
  };

  const activeCount = offers.filter((o) => o.status === 'active').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-extrabold tracking-tight text-[#0b1526]">
            Offers &amp; Promotions
          </h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Publish real, verifiable promotions directly to the public <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded">/offers</span> feed. Active promos link customers straight to your storefront.
          </p>
        </div>
        <a
          href="/offers"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-[#ecfdf5] hover:border-[#a7f3d0] text-sm font-bold text-[#0b1526] hover:text-[#006e51] transition-colors shrink-0"
        >
          <span>View live /offers</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Live promos</p>
          <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1 tabular-nums">
            {activeCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Paused</p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">
            {offers.length - activeCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Shown under district</p>
          <p className="text-base font-extrabold text-[#0b1526] mt-1.5 truncate">
            {primaryDistrict}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-sm font-semibold text-[#006e51]">
          {notice}
        </div>
      )}

      {/* Create form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="w-4 h-4 text-[#006e51]" />
          <h3 className="text-base font-extrabold text-[#0b1526]">Publish a new offer</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Offer title *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Mid-Week Fade & Beard Combo"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#0b1526] focus:outline-none focus:ring-2 focus:ring-[#19c35b]/40 focus:border-[#006e51]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Discount label *
            </label>
            <input
              type="text"
              required
              maxLength={32}
              value={discountLabel}
              onChange={(e) => setDiscountLabel(e.target.value)}
              placeholder="e.g., 20% OFF or 2,000 RWF OFF"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#0b1526] focus:outline-none focus:ring-2 focus:ring-[#19c35b]/40 focus:border-[#006e51]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Optional promo code
            </label>
            <input
              type="text"
              maxLength={24}
              value={promoCode}
              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
              placeholder="e.g., KIGALI20"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-mono uppercase text-[#0b1526] focus:outline-none focus:ring-2 focus:ring-[#19c35b]/40 focus:border-[#006e51]"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              Valid until (optional)
            </label>
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#0b1526] focus:outline-none focus:ring-2 focus:ring-[#19c35b]/40 focus:border-[#006e51]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 mb-1.5">
            Terms / details
          </label>
          <textarea
            rows={2}
            maxLength={300}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Valid Tue–Thu before 3 PM. Mention this code at reception or checkout."
            className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-[#0b1526] focus:outline-none focus:ring-2 focus:ring-[#19c35b]/40 focus:border-[#006e51]"
          />
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-xs text-slate-500">
            Staff apply discounts manually on the Payments screen—no auto-coupon gateway is charged.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#19c35b] hover:bg-[#14a84d] disabled:opacity-60 text-sm font-extrabold text-[#0b1526] cursor-pointer shrink-0"
          >
            <Tag className="w-4 h-4" />
            <span>{saving ? 'Publishing…' : 'Publish Offer'}</span>
          </button>
        </div>
      </form>

      {/* Offers list */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#0b1526]">Your published offers</h3>
          <span className="text-xs font-semibold text-slate-500">{offers.length} total</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading offers…</div>
        ) : offers.length === 0 ? (
          <div className="p-8 text-center space-y-1">
            <p className="text-sm font-bold text-[#0b1526]">No promotions yet</p>
            <p className="text-xs text-slate-500">
              Publish your first offer above to appear on the public /offers page.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#fff1f2] text-[#e11d48] text-xs font-extrabold">
                      {offer.discountLabel}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide ${
                        offer.status === 'active'
                          ? 'bg-[#ecfdf5] text-[#006e51]'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {offer.status}
                    </span>
                    {offer.promoCode && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 font-mono text-[11px] font-bold text-[#0b1526]">
                        {offer.promoCode}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-extrabold text-[#0b1526]">{offer.title}</p>
                  {offer.description && (
                    <p className="text-xs text-slate-600">{offer.description}</p>
                  )}
                  {offer.validUntil && (
                    <p className="text-[11px] font-semibold text-slate-500">
                      Valid until {offer.validUntil}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleToggle(offer)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0b1526] cursor-pointer"
                  >
                    {offer.status === 'active' ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5 text-[#006e51]" />
                        <span>Activate</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(offer)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-200 hover:bg-rose-50 text-xs font-bold text-rose-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
