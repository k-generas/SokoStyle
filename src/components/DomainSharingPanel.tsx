import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  DOMAIN_CONFIG,
  RESERVED_SUBDOMAINS,
  buildStorefrontUrl,
  getRequiredDnsRecords,
  isValidDomainName,
  sanitizeHostname,
  validateStorefrontSlug,
} from '../lib/domainConfig';
import {
  checkCustomDomainAvailability,
  checkSlugAvailability,
  generateDomainVerificationToken,
  toBusinessSlug,
} from '../lib/platformService';
import { COUNTRY_CONFIGS, SUPPORTED_COUNTRIES, getCountryConfig } from '../lib/countriesConfig';
import { getProvidersForCountry } from '../lib/paymentProviders';
import type { BusinessRecord, DomainConnectionStatus } from '../types/sokostyle';
import type { AppLang } from '../lib/i18n';

interface DomainSharingPanelProps {
  business: BusinessRecord;
  onSaveFields: (patch: Partial<BusinessRecord>, auditSummary: string) => Promise<void>;
}

const STATUS_META: Record<DomainConnectionStatus, { label: string; cls: string }> = {
  not_connected: { label: 'Not connected', cls: 'bg-slate-100 text-slate-600' },
  pending_verification: { label: 'Pending verification', cls: 'bg-amber-100 text-amber-800' },
  verification_failed: { label: 'Verification failed', cls: 'bg-red-100 text-red-700' },
  dns_required: { label: 'DNS configuration required', cls: 'bg-amber-100 text-amber-800' },
  verifying: { label: 'Verifying...', cls: 'bg-blue-100 text-blue-800' },
  connected: { label: 'Connected', cls: 'bg-emerald-100 text-emerald-800' },
  ssl_pending: { label: 'SSL pending (add in hosting)', cls: 'bg-blue-100 text-blue-800' },
  active: { label: 'Active', cls: 'bg-emerald-100 text-emerald-800' },
  disconnected: { label: 'Disconnected', cls: 'bg-slate-100 text-slate-600' },
};

export function DomainSharingPanel({ business, onSaveFields }: DomainSharingPanelProps) {
  const defaultSlug = toBusinessSlug(business.name, business.id);
  const [slugDraft, setSlugDraft] = useState(business.storefrontSlug || defaultSlug);
  const [domainDraft, setDomainDraft] = useState(business.customDomain || '');
  const [preferredMode, setPreferredMode] = useState<'platform' | 'subdomain' | 'custom'>(
    business.preferredDomainMode || 'platform',
  );
  const [countryDraft, setCountryDraft] = useState((business.country || 'RW').toUpperCase());
  const [currencyDraft, setCurrencyDraft] = useState(business.currency || 'RWF');
  const [publicLangs, setPublicLangs] = useState<AppLang[]>(
    (business.publicLanguages as AppLang[] | undefined) || ['en'],
  );

  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; msg: string } | null>(null);
  const [verifyNote, setVerifyNote] = useState<string | null>(null);

  const status: DomainConnectionStatus = business.customDomain
    ? business.customDomainStatus || 'pending_verification'
    : 'not_connected';
  const statusInfo = STATUS_META[status];
  const countryCfg = getCountryConfig(countryDraft);
  const countryProviders = useMemo(() => getProvidersForCountry(countryCfg.code), [countryCfg.code]);

  const activeSlug = business.storefrontSlug || defaultSlug;
  const currentLiveUrl = buildStorefrontUrl(activeSlug, {
    customDomain: business.customDomain,
    customDomainActive: status === 'active' || status === 'connected',
  });
  const futureSubdomainLabel = DOMAIN_CONFIG.storefrontSubdomainBase
    ? `https://${activeSlug}.${DOMAIN_CONFIG.storefrontSubdomainBase}`
    : `${activeSlug}.sokostyle.com (once wildcard domain is configured)`;

  const dnsRecords = useMemo(() => {
    if (!business.customDomain) return [];
    const base = getRequiredDnsRecords(business.customDomain);
    return base.map((r) =>
      r.type === 'TXT'
        ? { ...r, value: business.customDomainToken || '(click Save domain to generate token)' }
        : r,
    );
  }, [business.customDomain, business.customDomainToken]);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSaveSlug = async () => {
    setFeedback(null);
    const check = validateStorefrontSlug(slugDraft);
    if (!check.valid) {
      setFeedback({ kind: 'err', msg: check.error || 'Invalid subdomain slug.' });
      return;
    }
    setBusy(true);
    try {
      const avail = await checkSlugAvailability(check.slug, business.id);
      if (!avail.available) {
        setFeedback({ kind: 'err', msg: avail.reason || 'Subdomain already in use.' });
        return;
      }
      await onSaveFields(
        { storefrontSlug: check.slug, preferredDomainMode: preferredMode },
        `Updated storefront slug to "${check.slug}".`,
      );
      setSlugDraft(check.slug);
      setFeedback({ kind: 'ok', msg: `Storefront slug "${check.slug}" saved and synced.` });
    } catch (err) {
      setFeedback({ kind: 'err', msg: err instanceof Error ? err.message : 'Unable to save slug.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCustomDomain = async () => {
    setFeedback(null);
    setVerifyNote(null);
    const clean = sanitizeHostname(domainDraft);
    if (!clean || !isValidDomainName(clean)) {
      setFeedback({ kind: 'err', msg: 'Please enter a valid domain name (e.g. mysalon.com).' });
      return;
    }
    setBusy(true);
    try {
      const avail = await checkCustomDomainAvailability(clean, business.id);
      if (!avail.available) {
        setFeedback({ kind: 'err', msg: avail.reason || 'Domain is already claimed.' });
        return;
      }
      const token =
        business.customDomain === clean && business.customDomainToken
          ? business.customDomainToken
          : generateDomainVerificationToken(business.id);
      await onSaveFields(
        {
          customDomain: clean,
          customDomainToken: token,
          customDomainStatus: 'dns_required',
          preferredDomainMode: preferredMode,
        },
        `Configured custom domain "${clean}" (pending DNS verification).`,
      );
      setDomainDraft(clean);
      setFeedback({
        kind: 'ok',
        msg: 'Domain saved as pending DNS verification. Add the DNS records below, then click Verify DNS.',
      });
    } catch (err) {
      setFeedback({ kind: 'err', msg: err instanceof Error ? err.message : 'Could not save domain.' });
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyDns = async () => {
    if (!business.customDomain) return;
    setVerifying(true);
    setVerifyNote(null);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        domain: business.customDomain,
        token: business.customDomainToken || '',
      });
      const res = await fetch(`/api/domains/verify?${params.toString()}`);
      if (!res.ok) {
        setVerifyNote('DNS verification service is unavailable on static hosting. Configure DNS records manually and add the domain in Vercel Domains.');
        return;
      }
      const data = (await res.json()) as {
        status: DomainConnectionStatus;
        verified: boolean;
        note?: string;
      };
      await onSaveFields(
        { customDomainStatus: data.status },
        `Ran DNS verification for "${business.customDomain}": ${data.status}.`,
      );
      setVerifyNote(data.note || `Checked DNS: ${data.status}`);
    } catch {
      setVerifyNote('Could not reach live DNS verification endpoint. Verification was not changed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleDisconnectDomain = async () => {
    if (!business.customDomain) return;
    setBusy(true);
    setFeedback(null);
    try {
      await onSaveFields(
        {
          customDomain: '',
          customDomainToken: '',
          customDomainStatus: 'disconnected',
          preferredDomainMode: 'platform',
        },
        `Disconnected custom domain "${business.customDomain}".`,
      );
      setDomainDraft('');
      setPreferredMode('platform');
      setFeedback({ kind: 'ok', msg: 'Custom domain disconnected. Your SokoStyle link remains live.' });
    } catch (err) {
      setFeedback({ kind: 'err', msg: err instanceof Error ? err.message : 'Unable to disconnect domain.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLocalization = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      await onSaveFields(
        {
          country: countryDraft,
          currency: currencyDraft,
          timezone: countryCfg.timezone,
          publicLanguages: publicLangs.length > 0 ? publicLangs : ['en'],
        },
        `Updated regional settings (${countryDraft}, ${currencyDraft}, languages: ${publicLangs.join(', ')}).`,
      );
      setFeedback({ kind: 'ok', msg: `Regional settings saved (${countryCfg.name} · ${currencyDraft}).` });
    } catch (err) {
      setFeedback({ kind: 'err', msg: err instanceof Error ? err.message : 'Could not save regional settings.' });
    } finally {
      setBusy(false);
    }
  };

  const toggleLang = (l: AppLang) => {
    setPublicLangs((prev) => {
      if (prev.includes(l)) return prev.length > 1 ? prev.filter((x) => x !== l) : prev;
      return [...prev, l];
    });
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.kind === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Storefront URL & Subdomain Slug */}
      <div className="p-5 rounded-xl border border-neutral-200 bg-white space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-neutral-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#006e51]" /> Domain &amp; Sharing
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Live URL: <span className="font-mono font-semibold text-neutral-800">{currentLiveUrl}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void copyText('live', currentLiveUrl)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-semibold hover:bg-neutral-50 cursor-pointer"
            >
              {copiedKey === 'live' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedKey === 'live' ? 'Copied' : 'Copy link'}
            </button>
            <a
              href={`/shops/${defaultSlug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#006e51] text-white text-xs font-bold hover:bg-[#005841]"
            >
              Open <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-end">
          <label className="block">
            <span className="text-xs font-semibold text-neutral-900">Preferred storefront slug (subdomain)</span>
            <input
              type="text"
              value={slugDraft}
              onChange={(e) => setSlugDraft(e.target.value.toLowerCase())}
              placeholder="e.g. kigali-fresh-cuts"
              className="mt-1.5 w-full px-3.5 py-2 text-sm font-mono border border-neutral-300 rounded-lg bg-white"
            />
            <span className="block text-[11px] text-neutral-500 mt-1">
              Subdomain preview: <span className="font-mono">{futureSubdomainLabel}</span>
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveSlug()}
              className="px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              Save slug
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1 text-[11px]">
          <span className="font-semibold text-neutral-500">Preferred canonical mode:</span>
          {(['platform', 'subdomain', 'custom'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPreferredMode(m)}
              className={`px-2.5 py-1 rounded-md border font-semibold cursor-pointer capitalize ${
                preferredMode === m
                  ? 'border-[#006e51] bg-emerald-50 text-[#006e51]'
                  : 'border-neutral-200 text-neutral-600'
              }`}
            >
              {m === 'platform' ? 'Platform URL' : m === 'subdomain' ? 'Subdomain' : 'Custom Domain'}
            </button>
          ))}
        </div>
        <p className="text-[11px] text-neutral-400">
          Reserved names protected: {Array.from(RESERVED_SUBDOMAINS).slice(0, 10).join(', ')}…
        </p>
      </div>

      {/* Custom Domain Connection & Real DNS Verification */}
      <div className="p-5 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#006e51]" />
            <h4 className="text-sm font-bold text-neutral-900">Custom Domain &amp; DNS Verification</h4>
          </div>
          <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${statusInfo.cls}`}>
            {statusInfo.label}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <label className="md:col-span-2 block">
            <span className="text-xs font-semibold text-neutral-900">Your custom domain</span>
            <input
              type="text"
              maxLength={160}
              value={domainDraft}
              onChange={(e) => setDomainDraft(e.target.value)}
              placeholder="e.g. ngabofashionhairsaloon.com"
              className="mt-1.5 w-full px-3.5 py-2 text-sm font-mono border border-neutral-300 rounded-lg bg-white"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleSaveCustomDomain()}
              className="flex-1 px-4 py-2 rounded-lg bg-[#006e51] text-white text-xs font-bold hover:bg-[#005841] disabled:opacity-50 cursor-pointer"
            >
              Save domain
            </button>
            {business.customDomain && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDisconnectDomain()}
                title="Disconnect custom domain"
                className="p-2 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {business.customDomain && dnsRecords.length > 0 && (
          <div className="space-y-3">
            <div className="overflow-x-auto bg-white rounded-lg border border-neutral-200">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-neutral-50 text-neutral-500 uppercase font-bold">
                  <tr>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Host</th>
                    <th className="px-3 py-2">Value</th>
                    <th className="px-3 py-2 text-right">Copy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {dnsRecords.map((r) => (
                    <tr key={`${r.type}-${r.host}`}>
                      <td className="px-3 py-2 font-mono font-bold">{r.type}</td>
                      <td className="px-3 py-2 font-mono">{r.host}</td>
                      <td className="px-3 py-2 font-mono break-all text-neutral-700">{r.value}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => void copyText(r.type, r.value)}
                          className="text-[#006e51] font-bold hover:underline cursor-pointer"
                        >
                          {copiedKey === r.type ? 'Copied' : 'Copy'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={verifying}
                onClick={() => void handleVerifyDns()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                {verifying ? 'Checking DNS...' : 'Verify DNS ownership'}
              </button>
              <span className="text-[11px] text-neutral-500">
                A domain only becomes active after DNS verification and HTTPS/SSL provisioning in Vercel Domains.
              </span>
            </div>
            {verifyNote && (
              <p className="text-xs text-neutral-700 bg-white border border-neutral-200 rounded-lg p-3">
                {verifyNote}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Country, Currency & Public Languages */}
      <div className="p-5 rounded-xl border border-neutral-200 bg-white space-y-4">
        <div>
          <h4 className="text-sm font-bold text-neutral-900">Operating Country, Currency &amp; Storefront Languages</h4>
          <p className="text-xs text-neutral-500 mt-0.5">
            Rwanda (RWF) is active. Kenya, Uganda, and South Africa configurations are prepared for expansion.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs font-semibold text-neutral-900">Country</span>
            <select
              value={countryDraft}
              onChange={(e) => {
                const next = e.target.value;
                setCountryDraft(next);
                const cfg = COUNTRY_CONFIGS[next as keyof typeof COUNTRY_CONFIGS];
                if (cfg) setCurrencyDraft(cfg.defaultCurrency);
              }}
              className="mt-1.5 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
            >
              {SUPPORTED_COUNTRIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.name} ({c.availability === 'live' ? 'Live' : 'Prepared / Coming soon'})
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs font-semibold text-neutral-900">Currency (no silent conversion)</span>
            <input
              type="text"
              readOnly
              value={`${currencyDraft} · ${countryCfg.timezone}`}
              className="mt-1.5 w-full px-3 py-2 text-sm font-mono border border-neutral-200 rounded-lg bg-neutral-50 text-neutral-700"
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-semibold text-neutral-900">Public storefront languages</span>
          <div className="flex flex-wrap gap-2">
            {([
              ['en', 'English'],
              ['rw', 'Kinyarwanda'],
              ['fr', 'Français'],
              ['sw', 'Kiswahili'],
            ] as Array<[AppLang, string]>).map(([code, label]) => {
              const active = publicLangs.includes(code);
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => toggleLang(code)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                    active ? 'border-[#006e51] bg-emerald-50 text-[#006e51]' : 'border-neutral-200 text-neutral-600'
                  }`}
                >
                  {label} ({code.toUpperCase()})
                </button>
              );
            })}
          </div>
        </div>

        <div className="text-[11px] text-neutral-500 space-y-1">
          <p className="font-semibold text-neutral-700">
            Payment providers configured for {countryCfg.name}:
          </p>
          <ul className="flex flex-wrap gap-2">
            {countryProviders.map((p) => (
              <li key={p.id} className="px-2 py-1 rounded bg-neutral-100 text-neutral-700 font-medium">
                {p.label} — {p.status === 'manual_recording_live' ? 'Manual ledger live' : 'Credentials required'}
              </li>
            ))}
          </ul>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSaveLocalization()}
          className="px-4 py-2 rounded-lg bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
        >
          Save regional settings
        </button>
      </div>
    </div>
  );
}
