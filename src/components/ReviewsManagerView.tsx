import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Flag,
  Link2,
  MessageCircle,
  MessageSquare,
  QrCode,
  RefreshCw,
  Star,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import {
  flagPublicReview,
  loadBusinessReviews,
  replyToReview,
} from '../lib/operationsService';
import { toBusinessSlug } from '../lib/platformService';
import { buildBusinessReviewUrl, buildReviewWhatsAppUrl } from '../lib/reviewLinks';
import type { BusinessRecord, PublicReviewRecord } from '../types/sokostyle';

interface ReviewsManagerViewProps {
  business: BusinessRecord;
}

type ReviewFilter = 'all' | 'needs_reply' | 'flagged';

export function ReviewsManagerView({ business }: ReviewsManagerViewProps) {
  const [reviews, setReviews] = useState<PublicReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [draftReplies, setDraftReplies] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedReviewLink, setCopiedReviewLink] = useState<'general' | 'invite' | null>(null);
  const [invitePhone, setInvitePhone] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const bizSlug = useMemo(
    () => toBusinessSlug(business.name, business.id),
    [business.name, business.id],
  );
  const reviewTarget = useMemo(
    () => ({
      slug: bizSlug,
      customDomain: business.customDomain,
      customDomainStatus: business.customDomainStatus,
    }),
    [bizSlug, business.customDomain, business.customDomainStatus],
  );
  const generalReviewUrl = useMemo(
    () => buildBusinessReviewUrl(reviewTarget),
    [reviewTarget],
  );
  const cleanInviteCode = inviteCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const inviteReviewUrl = useMemo(
    () => buildBusinessReviewUrl(reviewTarget, cleanInviteCode || undefined),
    [reviewTarget, cleanInviteCode],
  );
  const inviteWhatsAppUrl = useMemo(
    () =>
      buildReviewWhatsAppUrl(invitePhone, {
        businessName: business.name,
        reviewUrl: inviteReviewUrl,
        code: cleanInviteCode || undefined,
      }),
    [invitePhone, business.name, inviteReviewUrl, cleanInviteCode],
  );

  const handleCopyReviewUrl = async (url: string, key: 'general' | 'invite') => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedReviewLink(key);
      window.setTimeout(
        () => setCopiedReviewLink((curr) => (curr === key ? null : curr)),
        2000,
      );
    } catch {
      setCopiedReviewLink(null);
    }
  };

  const refresh = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await loadBusinessReviews(business.id);
      setReviews(list);
      const initial: Record<string, string> = {};
      list.forEach((r) => {
        if (r.businessReply) initial[r.id] = r.businessReply;
      });
      setDraftReplies((prev) => ({ ...initial, ...prev }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer reviews.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
  }, [business.id]);

  const stats = useMemo(() => {
    const visible = reviews.filter((r) => r.moderationStatus !== 'hidden');
    const avg = visible.length
      ? visible.reduce((sum, r) => sum + (r.rating || 0), 0) / visible.length
      : 0;
    const needsReply = reviews.filter((r) => !r.businessReply && r.moderationStatus !== 'hidden').length;
    const flagged = reviews.filter((r) => r.flagged).length;
    return { total: reviews.length, visible: visible.length, avg, needsReply, flagged };
  }, [reviews]);

  const filtered = useMemo(() => {
    if (filter === 'needs_reply') return reviews.filter((r) => !r.businessReply);
    if (filter === 'flagged') return reviews.filter((r) => r.flagged);
    return reviews;
  }, [reviews, filter]);

  const handleSaveReply = async (review: PublicReviewRecord) => {
    const text = (draftReplies[review.id] ?? '').trim();
    if (!text) return;
    setBusyId(review.id);
    setError(null);
    try {
      await replyToReview(review.id, text);
      setNotice(`Published reply to ${review.authorName}'s review.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save reply.');
    } finally {
      setBusyId(null);
    }
  };

  const handleFlag = async (review: PublicReviewRecord) => {
    setBusyId(review.id);
    setError(null);
    try {
      await flagPublicReview(review.id, 'Flagged by business owner for admin moderation review');
      setNotice(`Flagged ${review.authorName}'s review for platform admin moderation.`);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to flag review.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyThankYou = async (review: PublicReviewRecord) => {
    const text = `Thank you ${review.authorName} for visiting ${business.name} and leaving a ${review.rating}-star review for ${review.serviceName}! We look forward to welcoming you again.`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(review.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#006e51]">
            Reputation &amp; Trust → Verified Reviews
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526] mt-0.5">
            Customer Reviews
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Verified reviews submitted after completed queue visits appear here and on your public website. Reply promptly to build trust.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0b1526] hover:bg-slate-50 cursor-pointer self-start"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <section className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row items-stretch lg:items-center gap-5">
        <div className="flex items-center gap-4 shrink-0">
          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs shrink-0">
            <QRCodeSVG value={generalReviewUrl} size={96} level="M" />
          </div>
          <div className="space-y-1.5 max-w-[220px]">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#006e51]">
              <QrCode className="w-3.5 h-3.5" />
              Desk Review QR
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              Customers scan to rate in seconds — no code needed, or enter a visit code for a Verified badge.
            </p>
            <button
              type="button"
              onClick={() => void handleCopyReviewUrl(generalReviewUrl, 'general')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-[#0b1526] cursor-pointer"
            >
              {copiedReviewLink === 'general' ? (
                <Check className="w-3.5 h-3.5 text-[#006e51]" />
              ) : (
                <Link2 className="w-3.5 h-3.5" />
              )}
              {copiedReviewLink === 'general' ? 'Copied!' : 'Copy review link'}
            </button>
          </div>
        </div>

        <div className="hidden lg:block w-px self-stretch bg-slate-200" />

        <div className="flex-1 min-w-0 space-y-2.5">
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0b1526]">
              Collect More Customer Reviews
            </h2>
            <p className="text-xs text-slate-500">
              Send a one-tap WhatsApp review link after service. Leave the code blank for a quick review, or pre-fill (<span className="font-mono">SS-</span>, <span className="font-mono">BK-</span>, or <span className="font-mono">OR-</span>) for a Verified Visit badge.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="tel"
              value={invitePhone}
              onChange={(e) => setInvitePhone(e.target.value)}
              placeholder="Customer WhatsApp (+250 788 ...)"
              className="px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
            />
            <input
              type="text"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              placeholder="Visit code (optional, e.g. SS-ABC123)"
              className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl bg-white"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {inviteWhatsAppUrl ? (
              <a
                href={inviteWhatsAppUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#006e51] hover:bg-[#005a42] text-white text-xs font-bold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                Send on WhatsApp
              </a>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-400 text-xs font-bold">
                <MessageCircle className="w-3.5 h-3.5" />
                Enter phone for WhatsApp
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleCopyReviewUrl(inviteReviewUrl, 'invite')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0b1526] cursor-pointer"
            >
              {copiedReviewLink === 'invite' ? (
                <Check className="w-3.5 h-3.5 text-[#006e51]" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              {copiedReviewLink === 'invite' ? 'Link copied' : 'Copy invite link'}
            </button>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Average rating</p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums inline-flex items-center gap-1.5">
            {stats.visible > 0 ? stats.avg.toFixed(1) : '—'}
            <Star className="w-5 h-5 text-amber-400 fill-amber-400" />
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Total reviews</p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{stats.total}</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-amber-800">Needs reply</p>
          <p className="font-display text-2xl font-extrabold text-amber-900 mt-1 tabular-nums">{stats.needsReply}</p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Flagged</p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{stats.flagged}</p>
        </div>
      </div>

      {error && <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">{error}</div>}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-xs text-[#006e51] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            {notice}
          </span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {([
          { id: 'all', label: `All (${stats.total})` },
          { id: 'needs_reply', label: `Needs reply (${stats.needsReply})` },
          { id: 'flagged', label: `Flagged (${stats.flagged})` },
        ] as const).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
              filter === item.id
                ? 'bg-[#0b1526] text-white border-[#0b1526]'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-slate-500 py-10 text-center">Loading reviews...</p>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
          <MessageSquare className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No reviews in this view</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Share your desk QR code or WhatsApp review link above after a customer finishes a visit (<span className="font-mono">SS-XXXXXX</span>, <span className="font-mono">BK-XXXXXX</span>, or <span className="font-mono">OR-XXXXXX</span>).
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <div key={rev.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#0b1526]">{rev.authorName}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
                        />
                      ))}
                    </span>
                    {(!rev.verificationType || rev.verificationType === 'verified_code') ? (
                      <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-[#006e51] uppercase">
                        Verified visit
                      </span>
                    ) : rev.verificationType === 'phone' ? (
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                        Phone{rev.phoneLast4 ? ` · •••${rev.phoneLast4}` : ''}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-600 uppercase">
                        Customer
                      </span>
                    )}
                    {rev.moderationStatus === 'hidden' && (
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-600 uppercase">
                        Hidden by admin
                      </span>
                    )}
                    {rev.flagged && (
                      <span className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-800 uppercase">
                        Flagged
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {rev.serviceName} · {rev.branchName}
                    {(!rev.verificationType || rev.verificationType === 'verified_code') ? (
                      <> · <span className="font-mono">{rev.ticketCode}</span></>
                    ) : null}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopyThankYou(rev)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedId === rev.id ? <Check className="w-3.5 h-3.5 text-[#006e51]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedId === rev.id ? 'Copied' : 'Copy thanks'}
                  </button>
                  {!rev.flagged && (
                    <button
                      type="button"
                      disabled={busyId === rev.id}
                      onClick={() => void handleFlag(rev)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-600 hover:bg-amber-50 hover:text-amber-800 cursor-pointer disabled:opacity-50"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      Flag
                    </button>
                  )}
                </div>
              </div>

              {rev.comment && (
                <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
              )}

              <div className="border-t border-slate-100 pt-3 space-y-2">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Public owner reply
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={draftReplies[rev.id] ?? ''}
                    onChange={(e) =>
                      setDraftReplies((prev) => ({ ...prev, [rev.id]: e.target.value }))
                    }
                    placeholder="Write a helpful public response..."
                    className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                  />
                  <button
                    type="button"
                    disabled={busyId === rev.id || !(draftReplies[rev.id] ?? '').trim()}
                    onClick={() => void handleSaveReply(rev)}
                    className="px-4 py-2 rounded-xl bg-[#006e51] text-white text-xs font-bold hover:bg-[#005a42] disabled:opacity-45 cursor-pointer shrink-0"
                  >
                    {rev.businessReply ? 'Update reply' : 'Publish reply'}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
