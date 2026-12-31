import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, AlertCircle } from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  BUSINESS_CATEGORIES,
  BUSINESS_TEMPLATES,
  ENTRY_METHOD_META,
  formatRwf,
  getRecommendedTemplate,
  getTemplateById,
  RWANDA_DISTRICTS,
} from '../data/templates';
import { validateConfiguration } from '../lib/configEngine';
import {
  applyWebsiteTemplateTokens,
  buildDefaultWebsiteConfig,
  getDefaultTemplateForCategory,
  getWebsiteTemplateById,
  WEBSITE_TEMPLATES,
} from '../data/websiteDefaults';
import {
  createBranch,
  createBusinessDraft,
  createMember,
  createService,
  updateBusinessConfigTransactional,
  updateBusinessIdentity,
} from '../lib/firestoreService';
import type {
  AppointmentMode,
  BranchRecord,
  BusinessCategory,
  BusinessRecord,
  EntryMethod,
  MemberRecord,
  OperationalConfig,
  ResourceRecord,
  ServiceRecord,
  WebsiteTemplateId,
} from '../types/sokostyle';

interface OnboardingWizardProps {
  user: User;
  existingBusiness: BusinessRecord | null;
  branches: BranchRecord[];
  services: ServiceRecord[];
  members: MemberRecord[];
  resourcesByBranch: Record<string, ResourceRecord[]>;
  onRefresh: (businessId: string) => Promise<void>;
  onComplete: () => void;
}

const STEPS = [
  { num: 1, title: 'Account' },
  { num: 2, title: 'Business Identity' },
  { num: 3, title: 'Template' },
  { num: 4, title: 'First Branch' },
  { num: 5, title: 'Operations' },
  { num: 6, title: 'Team & Services' },
  { num: 7, title: 'Review' },
  { num: 8, title: 'Activate' },
];

export function OnboardingWizard({
  user,
  existingBusiness,
  branches,
  services,
  members,
  resourcesByBranch,
  onRefresh,
  onComplete,
}: OnboardingWizardProps) {
  const initialStep = existingBusiness ? Math.max(2, Math.min(8, existingBusiness.onboardingStep)) : 2;
  const [step, setStep] = useState<number>(initialStep);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Step 2: Identity
  const [name, setName] = useState(existingBusiness?.name ?? '');
  const [category, setCategory] = useState<BusinessCategory>(existingBusiness?.category ?? 'barbershop');
  const [audienceType, setAudienceType] = useState<'business' | 'individual'>(
    existingBusiness?.websiteConfig?.audienceType ??
      (existingBusiness?.category === 'other' ? 'individual' : 'business'),
  );
  const [phone, setPhone] = useState(existingBusiness?.phone ?? '+250 788 ');
  const [email, setEmail] = useState(existingBusiness?.email ?? user.email ?? '');
  const [description, setDescription] = useState(existingBusiness?.description ?? '');
  const [website, setWebsite] = useState(existingBusiness?.website ?? '');

  // Step 3: Operational & visual storefront template
  const [templateId, setTemplateId] = useState<string>(
    existingBusiness?.templateId ?? getRecommendedTemplate(category).id,
  );
  const [websiteTemplateId, setWebsiteTemplateId] = useState<WebsiteTemplateId>(
    existingBusiness?.websiteConfig?.templateId ?? getDefaultTemplateForCategory(category),
  );

  // Step 4: Branch
  const [branchName, setBranchName] = useState(branches[0]?.name ?? 'Main Branch');
  const [branchCode, setBranchCode] = useState(branches[0]?.code ?? 'KGL-01');
  const [branchDistrict, setBranchDistrict] = useState(branches[0]?.district ?? RWANDA_DISTRICTS[1]);
  const [branchAddress, setBranchAddress] = useState(branches[0]?.address ?? '');
  const [branchPhone, setBranchPhone] = useState(branches[0]?.phone ?? '+250 788 ');

  // Step 5: Operations
  const activeTemplate = getTemplateById(templateId);
  const [config, setConfig] = useState<OperationalConfig>(
    existingBusiness?.config ?? activeTemplate.defaults,
  );

  // Step 6: Optional starter service & staff
  const [addStarterServices, setAddStarterServices] = useState(services.length === 0);
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('+250 788 ');

  const currentBizId = existingBusiness?.id ?? null;

  const showSuccess = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleSaveIdentityAndNext = async () => {
    if (name.trim().length < 2) {
      setError('Enter a business name with at least 2 characters.');
      return;
    }
    if (phone.trim().length < 7) {
      setError('Enter a valid contact phone number.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const recommended = getRecommendedTemplate(category);
      if (!existingBusiness) {
        const newId = await createBusinessDraft(user, {
          name,
          category,
          phone,
          email,
          description,
          website,
          templateId: recommended.id,
          onboardingStep: 3,
        });
        setTemplateId(recommended.id);
        setConfig(recommended.defaults);
        await onRefresh(newId);
        showSuccess('Draft saved. You can continue anytime.');
        setStep(3);
      } else {
        await updateBusinessIdentity(
          user,
          existingBusiness,
          {
            name,
            category,
            phone,
            email,
            description,
            website,
            onboardingStep: Math.max(existingBusiness.onboardingStep, 3),
          },
          'Updated business identity during onboarding.',
        );
        await onRefresh(existingBusiness.id);
        showSuccess('Identity saved.');
        setStep(3);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save business identity.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!existingBusiness) return;
    setSaving(true);
    setError(null);
    try {
      const tpl = getTemplateById(templateId);
      const nextCfg: OperationalConfig = {
        ...tpl.defaults,
        lockedKeys: config.lockedKeys ?? [],
      };
      await updateBusinessConfigTransactional(
        user,
        existingBusiness.id,
        existingBusiness.configVersion,
        nextCfg,
        {
          templateId: tpl.id,
          templateVersion: tpl.version,
          scope: 'template',
          summary: `Selected operational template "${tpl.name}".`,
          onboardingStep: Math.max(existingBusiness.onboardingStep, 4),
        },
      );
      const baseSiteConfig =
        existingBusiness.websiteConfig ?? buildDefaultWebsiteConfig({ ...existingBusiness, category, name });
      const nextSiteConfig = {
        ...applyWebsiteTemplateTokens(baseSiteConfig, websiteTemplateId),
        audienceType,
        websiteTitle: existingBusiness.name || name,
      };
      const chosenVisual = getWebsiteTemplateById(websiteTemplateId);
      await updateBusinessIdentity(
        user,
        existingBusiness,
        {
          websiteConfig: nextSiteConfig,
          websiteDraft: nextSiteConfig,
          brandColor: nextSiteConfig.accentColor,
        },
        `Applied storefront design "${chosenVisual.name}" (${audienceType}).`,
      );
      setConfig(nextCfg);
      await onRefresh(existingBusiness.id);
      showSuccess(`Applied "${tpl.name}" and "${chosenVisual.name}" storefront design.`);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply template.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBranch = async () => {
    if (!existingBusiness) return;
    if (branches.length === 0 && branchName.trim().length < 2) {
      setError('Enter your first branch name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (branches.length === 0) {
        await createBranch(user, existingBusiness.id, {
          code: branchCode || 'KGL-01',
          name: branchName,
          district: branchDistrict,
          address: branchAddress || branchDistrict,
          phone: branchPhone.trim() || existingBusiness.phone,
          status: 'active',
          copyDefaults: true,
        });
      }
      await updateBusinessIdentity(
        user,
        existingBusiness,
        { onboardingStep: Math.max(existingBusiness.onboardingStep, 5) },
        'Completed branch step in onboarding.',
      );
      await onRefresh(existingBusiness.id);
      showSuccess('Branch structure saved.');
      setStep(5);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save branch.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOperations = async () => {
    if (!existingBusiness) return;
    if (config.queue.enabled && config.entryMethods.length === 0) {
      setError('Select at least one customer entry method when queue is enabled.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateBusinessConfigTransactional(
        user,
        existingBusiness.id,
        existingBusiness.configVersion,
        config,
        {
          summary: 'Customized operational rules during onboarding.',
          onboardingStep: Math.max(existingBusiness.onboardingStep, 6),
        },
      );
      await onRefresh(existingBusiness.id);
      showSuccess('Operational rules saved.');
      setStep(6);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save operations.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTeamAndServices = async () => {
    if (!existingBusiness) return;
    setSaving(true);
    setError(null);
    try {
      if (addStarterServices && services.length === 0) {
        const tpl = getTemplateById(existingBusiness.templateId);
        for (const s of tpl.starterServices) {
          await createService(user, existingBusiness.id, s);
        }
      }
      if (newStaffName.trim().length >= 2) {
        await createMember(user, existingBusiness.id, {
          name: newStaffName,
          phone: newStaffPhone,
          role: 'staff',
          permissions: ['view_business_profile'],
          branchIds: branches.map((b) => b.id),
          serviceIds: [],
          status: 'active',
        });
        setNewStaffName('');
      }
      await updateBusinessIdentity(
        user,
        existingBusiness,
        { onboardingStep: Math.max(existingBusiness.onboardingStep, 7) },
        'Completed initial services and staff setup.',
      );
      await onRefresh(existingBusiness.id);
      showSuccess('Starter services & team saved.');
      setStep(7);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed saving starter catalogue.');
    } finally {
      setSaving(false);
    }
  };

  const validationIssues = existingBusiness
    ? validateConfiguration(existingBusiness, branches, services, members, resourcesByBranch)
    : [];
  const blockingErrors = validationIssues.filter((i) => i.severity === 'error');

  const handleActivateBusiness = async () => {
    if (!existingBusiness) return;
    if (blockingErrors.length > 0) {
      setError('Resolve all blocking validation errors before activating the business.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateBusinessIdentity(
        user,
        existingBusiness,
        {
          status: 'active',
          onboardingStep: 8,
          onboardingCompleted: true,
        },
        'Activated business workspace after onboarding review.',
      );
      await onRefresh(existingBusiness.id);
      showSuccess('Business workspace activated.');
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate business.');
    } finally {
      setSaving(false);
    }
  };

  const toggleEntryMethod = (method: EntryMethod) => {
    setConfig((prev) => {
      const exists = prev.entryMethods.includes(method);
      const next = exists
        ? prev.entryMethods.filter((m) => m !== method)
        : [...prev.entryMethods, method];
      return { ...prev, entryMethods: next };
    });
  };

  return (
    <div className="max-w-4xl mx-auto">
      <div className="mb-8">
        <p className="text-xs font-medium text-[#0f766e] mb-1">Business Onboarding</p>
        <h2 className="font-display text-2xl font-bold text-neutral-950">
          {existingBusiness ? `Setup: ${existingBusiness.name}` : 'Register your business'}
        </h2>
        <p className="text-sm text-neutral-600 mt-1">
          Progress saves automatically as a draft at each step. You can pause and finish later.
        </p>
      </div>

      {/* Stepper */}
      <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-6 border-b border-neutral-200">
        {STEPS.map((s) => {
          const isCurrent = step === s.num;
          const isDone = s.num === 1 || (existingBusiness ? s.num < step : false);
          const clickable = s.num >= 2 && (Boolean(currentBizId) || s.num === 2);
          return (
            <button
              key={s.num}
              type="button"
              disabled={!clickable}
              onClick={() => clickable && setStep(s.num)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-default ${
                isCurrent
                  ? 'bg-neutral-950 text-white'
                  : isDone
                    ? 'bg-neutral-200/80 text-neutral-800 hover:bg-neutral-200'
                    : 'text-neutral-500'
              }`}
            >
              <span className="font-mono tabular-nums">{s.num}.</span>
              <span>{s.title}</span>
              {isDone && !isCurrent && <Check className="w-3 h-3 text-[#0f766e]" />}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-2.5 p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="mb-6 p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}

      <div className="bg-white border border-neutral-200 rounded-xl p-6 lg:p-8">
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                Business identity
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Identity belongs to the business account, separate from individual branches.
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-neutral-700">Account type *</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: 'business',
                      title: 'Business / Salon',
                      desc: 'Barbershops, hair & beauty salons, nail studios, spas, and multi-branch brands.',
                    },
                    {
                      id: 'individual',
                      title: 'Individual / Solo Artist',
                      desc: 'Independent barber, stylist, braider, makeup artist, or chair renter.',
                    },
                  ] as const
                ).map((opt) => {
                  const active = audienceType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setAudienceType(opt.id);
                        if (opt.id === 'individual' && !existingBusiness?.websiteConfig?.templateId) {
                          setWebsiteTemplateId(category === 'barbershop' ? 'pro_barber_dark' : 'lavender_studio');
                        }
                      }}
                      className={`text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0f766e] bg-teal-50/40'
                          : 'border-neutral-200 bg-white hover:border-neutral-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-sm font-semibold text-neutral-950">{opt.title}</span>
                        {active && <Check className="w-4 h-4 text-[#0f766e] shrink-0" />}
                      </div>
                      <p className="text-xs text-neutral-600 mt-1">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">
                  {audienceType === 'individual' ? 'Brand or artist name *' : 'Business name *'}
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={audienceType === 'individual' ? 'e.g. Jean Paul Fades' : 'e.g. Kigali Fresh Cuts'}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Business category *</span>
                <select
                  value={category}
                  onChange={(e) => {
                    const nextCat = e.target.value as BusinessCategory;
                    setCategory(nextCat);
                    setTemplateId(getRecommendedTemplate(nextCat).id);
                    setWebsiteTemplateId(getDefaultTemplateForCategory(nextCat));
                  }}
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-neutral-900"
                >
                  {BUSINESS_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Phone number *</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+250 788 000 000"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Business email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hello@business.rw"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-neutral-700">Description</span>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of your salon, specialty, or styling group"
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Website / Social link</span>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://instagram.com/..."
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                />
              </label>

              <div className="flex items-end">
                <p className="text-xs text-neutral-500 py-2.5">
                  Defaults: <strong className="text-neutral-800">Rwanda</strong> · <strong className="text-neutral-800">RWF</strong> · <strong className="text-neutral-800">Africa/Kigali</strong>
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={handleSaveIdentityAndNext}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save & choose template'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                Choose an operational template
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Templates provide starting defaults only—you can adjust every setting later without locking your business.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {BUSINESS_TEMPLATES.map((tpl) => {
                const isSelected = templateId === tpl.id;
                const isRecommended = tpl.category === (existingBusiness?.category ?? category);
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={`text-left p-5 rounded-xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-[#0f766e] bg-teal-50/40'
                        : 'border-neutral-200 bg-white hover:border-neutral-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-semibold text-sm text-neutral-950">
                        {tpl.name}
                      </span>
                      {isRecommended && (
                        <span className="text-xs font-medium text-[#0f766e]">Recommended</span>
                      )}
                    </div>
                    <p className="text-xs text-neutral-600 mt-1.5 leading-relaxed">{tpl.summary}</p>
                    <ul className="mt-3 space-y-1 text-xs text-neutral-500">
                      {tpl.highlights.map((h) => (
                        <li key={h}>· {h}</li>
                      ))}
                    </ul>
                  </button>
                );
              })}
            </div>

            <div className="pt-6 border-t border-neutral-200 space-y-4">
              <div>
                <h4 className="font-display text-base font-semibold text-neutral-950">
                  Choose your storefront design template
                </h4>
                <p className="text-xs text-neutral-500 mt-1">
                  Pick the look customers see on your public booking website. You can customize colors, photos, and switch templates anytime from your dashboard.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[520px] overflow-y-auto pr-1">
                {WEBSITE_TEMPLATES.filter((t) => Boolean(t.previewImage)).map((vt) => {
                  const selected = websiteTemplateId === vt.id;
                  const fitsAudience = vt.audienceFit === 'all' || vt.audienceFit === audienceType;
                  return (
                    <button
                      key={vt.id}
                      type="button"
                      onClick={() => setWebsiteTemplateId(vt.id)}
                      className={`text-left rounded-xl border overflow-hidden flex flex-col transition-all cursor-pointer ${
                        selected
                          ? 'border-[#0f766e] ring-2 ring-[#0f766e]/20 bg-teal-50/30'
                          : 'border-neutral-200 bg-white hover:border-neutral-400'
                      }`}
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100">
                        <img
                          src={vt.previewImage}
                          alt={`${vt.name} preview`}
                          className="w-full h-full object-cover object-top"
                        />
                        {selected && (
                          <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-[#0f766e] text-white text-[10px] font-bold">
                            Selected
                          </span>
                        )}
                        <span
                          className={`absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                            vt.themeMode === 'dark' ? 'bg-black/80 text-white' : 'bg-white/95 text-neutral-800'
                          }`}
                        >
                          {vt.themeMode}
                        </span>
                      </div>
                      <div className="p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-xs font-bold text-neutral-950 truncate">
                            {vt.name}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {[vt.bgColor, vt.accentColor].map((hex, idx) => (
                              <span
                                key={`${vt.id}-${idx}`}
                                className="w-3 h-3 rounded-full border border-neutral-300"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-[11px] font-medium text-[#0f766e]">
                          {fitsAudience ? vt.bestForLabel : `Also great: ${vt.bestForLabel}`}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                onClick={handleSaveTemplate}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Applying...' : 'Apply template & continue'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                Branch structure
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Set up your first branch. You can add additional branches with distinct local workflows anytime.
              </p>
            </div>

            {branches.length > 0 ? (
              <div className="p-4 rounded-lg bg-[#f6f7f8] border border-neutral-200 text-sm text-neutral-700">
                <p className="font-medium text-neutral-900">
                  Existing branches ({branches.length}):
                </p>
                <p className="text-xs text-neutral-600 mt-1">
                  {branches.map((b) => `${b.name} (${b.code})`).join(' · ')}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Branch name *</span>
                  <input
                    type="text"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="e.g. Kimironko"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Branch code *</span>
                  <input
                    type="text"
                    value={branchCode}
                    onChange={(e) => setBranchCode(e.target.value)}
                    placeholder="KGL-KIM"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">District / City</span>
                  <select
                    value={branchDistrict}
                    onChange={(e) => setBranchDistrict(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white focus:outline-none focus:border-neutral-900"
                  >
                    {RWANDA_DISTRICTS.map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Branch phone</span>
                  <input
                    type="tel"
                    value={branchPhone}
                    onChange={(e) => setBranchPhone(e.target.value)}
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm font-mono border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                  />
                </label>
                <label className="block md:col-span-2">
                  <span className="text-xs font-medium text-neutral-700">Physical address</span>
                  <input
                    type="text"
                    value={branchAddress}
                    onChange={(e) => setBranchAddress(e.target.value)}
                    placeholder="KG 11 Ave, Building / Floor"
                    className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg focus:outline-none focus:border-neutral-900"
                  />
                </label>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                onClick={handleSaveBranch}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save branch & continue'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                Configure core operations
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Decide how customers enter your service flow, queue policy, and appointments.
              </p>
            </div>

            <div>
              <p className="text-xs font-medium text-neutral-700 mb-3">Customer entry methods</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ENTRY_METHOD_META.map((em) => {
                  const active = config.entryMethods.includes(em.id);
                  return (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => toggleEntryMethod(em.id)}
                      className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#0f766e] bg-teal-50/40'
                          : 'border-neutral-200 hover:border-neutral-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-neutral-900">{em.label}</span>
                        {active && <Check className="w-4 h-4 text-[#0f766e]" />}
                      </div>
                      <p className="text-xs text-neutral-500 mt-1">{em.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-4 border-t border-neutral-200">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Appointment mode</span>
                <select
                  value={config.appointments.mode}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      appointments: { ...prev.appointments, mode: e.target.value as AppointmentMode },
                    }))
                  }
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="disabled">Appointments disabled (walk-in only)</option>
                  <option value="appointments_only">Appointments only</option>
                  <option value="hybrid">Appointments and walk-ins together</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Queue organization</span>
                <select
                  value={config.queue.organization}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      queue: { ...prev.queue, organization: e.target.value as typeof prev.queue.organization },
                    }))
                  }
                  className="mt-1.5 w-full px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="shared">Shared queue</option>
                  <option value="per_staff">Per staff member</option>
                  <option value="per_service">Per service</option>
                </select>
              </label>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                onClick={handleSaveOperations}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save operations & continue'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                Initial services &amp; team
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Seed recommended starter services in RWF and optionally add your first team member.
              </p>
            </div>

            {services.length === 0 ? (
              <div className="p-4 rounded-lg bg-[#f6f7f8] border border-neutral-200">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addStarterServices}
                    onChange={(e) => setAddStarterServices(e.target.checked)}
                    className="mt-1"
                  />
                  <div>
                    <p className="text-sm font-medium text-neutral-900">
                      Add recommended starter services from template
                    </p>
                    <div className="mt-2 space-y-1 text-xs text-neutral-600">
                      {getTemplateById(existingBusiness?.templateId ?? templateId).starterServices.map((s) => (
                        <p key={s.name} className="tabular-nums">
                          {s.name} · {s.durationMinutes} min · {formatRwf(s.priceRwf)}
                        </p>
                      ))}
                    </div>
                  </div>
                </label>
              </div>
            ) : (
              <p className="text-sm text-neutral-600">
                {services.length} service(s) already configured in catalogue.
              </p>
            )}

            <div className="pt-4 border-t border-neutral-200">
              <p className="text-xs font-medium text-neutral-700 mb-3">Optional: Add first barber or stylist</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  type="text"
                  value={newStaffName}
                  onChange={(e) => setNewStaffName(e.target.value)}
                  placeholder="Full name (optional)"
                  className="px-3.5 py-2.5 text-sm border border-neutral-300 rounded-lg"
                />
                <input
                  type="tel"
                  value={newStaffPhone}
                  onChange={(e) => setNewStaffPhone(e.target.value)}
                  placeholder="+250 788 000 000"
                  className="px-3.5 py-2.5 text-sm font-mono border border-neutral-300 rounded-lg"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setStep(5)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                onClick={handleSaveTeamAndServices}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Review configuration'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {(step === 7 || step === 8) && existingBusiness && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-lg font-semibold text-neutral-950">
                Review &amp; activate workspace
              </h3>
              <p className="text-sm text-neutral-500 mt-1">
                Verify your operational summary and resolve any blocking configuration warnings.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div className="p-4 rounded-lg bg-[#f6f7f8] border border-neutral-200">
                <p className="text-xs text-neutral-500">Business</p>
                <p className="font-semibold text-neutral-950 mt-1">{existingBusiness.name}</p>
                <p className="text-xs text-neutral-600 mt-0.5 capitalize">
                  {existingBusiness.category.replace('_', ' ')} · {existingBusiness.currency}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#f6f7f8] border border-neutral-200">
                <p className="text-xs text-neutral-500">Template</p>
                <p className="font-semibold text-neutral-950 mt-1">
                  {getTemplateById(existingBusiness.templateId).name}
                </p>
                <p className="text-xs text-neutral-600 mt-0.5 font-mono tabular-nums">
                  Config v{existingBusiness.configVersion}
                </p>
              </div>
              <div className="p-4 rounded-lg bg-[#f6f7f8] border border-neutral-200">
                <p className="text-xs text-neutral-500">Scale</p>
                <p className="font-semibold text-neutral-950 mt-1 tabular-nums">
                  {branches.length} branch(es) · {services.length} service(s)
                </p>
                <p className="text-xs text-neutral-600 mt-0.5 tabular-nums">
                  {members.length} team member(s)
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-neutral-200">
              <p className="text-xs font-medium text-neutral-700 mb-3">
                Configuration validation ({validationIssues.length} notice(s))
              </p>
              {validationIssues.length === 0 ? (
                <div className="p-4 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900 flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>All checks passed. Your workspace is ready for activation.</span>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {validationIssues.map((issue) => (
                    <div
                      key={issue.id}
                      className={`p-3.5 rounded-lg border text-sm ${
                        issue.severity === 'error'
                          ? 'bg-red-50 border-red-200 text-red-900'
                          : 'bg-amber-50 border-amber-200 text-amber-900'
                      }`}
                    >
                      <p className="font-medium">
                        {issue.severity === 'error' ? 'Blocking' : 'Warning'} · {issue.scopeName}
                      </p>
                      <p className="text-xs mt-1">{issue.message} {issue.actionHint}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => setStep(6)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm text-neutral-700 hover:text-neutral-950 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Back
              </button>
              <button
                type="button"
                onClick={handleActivateBusiness}
                disabled={saving || blockingErrors.length > 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0f766e] rounded-lg hover:bg-[#115e59] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Activating...' : 'Activate business workspace'}
                <Check className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
