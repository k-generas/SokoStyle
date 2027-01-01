import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Eye,
  Film,
  ImagePlus,
  Loader2,
  MessageCircle,
  Plus,
  QrCode,
  Share2,
  ShoppingBag,
  Scissors,
  Sparkles,
  Store,
  Trash2,
  Upload,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { User } from 'firebase/auth';
import {
  BUSINESS_TEMPLATES,
  DAY_LABELS,
  DEFAULT_WEEKLY_HOURS,
  ENTRY_METHOD_META,
  formatRwf,
  getRecommendedTemplate,
  getTemplateById,
  PAYMENT_METHOD_META,
} from '../data/templates';
import { RWANDA_GEO_HIERARCHY } from '../data/rwandaGeo';
import {
  applyWebsiteTemplateTokens,
  buildDefaultWebsiteConfig,
  getButtonRadiusClass,
  getDefaultTemplateForCategory,
  getFontClass,
  getWebsiteTemplateById,
  WEBSITE_TEMPLATES,
} from '../data/websiteDefaults';
import { validateConfiguration } from '../lib/configEngine';
import { buildStorefrontUrl } from '../lib/domainConfig';
import {
  createBranch,
  createBusinessDraft,
  createGalleryItem,
  createMember,
  createProduct,
  createService,
  loadGalleryItems,
  loadProducts,
  updateBusinessConfigTransactional,
  updateBusinessIdentity,
  updateMember,
  updateProduct,
  updateService,
} from '../lib/firestoreService';
import { compressImageFile, compressImageFiles } from '../lib/imageUpload';
import { buildWhatsAppUrl } from '../lib/integrations';
import { toBusinessSlug } from '../lib/platformService';
import { ImagePickerField } from './ImagePickerField';
import type {
  AppointmentMode,
  BranchRecord,
  BusinessCategory,
  BusinessRecord,
  BusinessRole,
  BusinessStructure,
  EntryMethod,
  GalleryItemRecord,
  MemberRecord,
  OfferingsMode,
  OperationalConfig,
  PaymentMethod,
  ProductRecord,
  ResourceRecord,
  ServiceRecord,
  StorefrontSettings,
  WebsiteTemplateId,
  WeeklyHours,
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
  onPublishToDirectory?: (business: BusinessRecord) => Promise<void> | void;
}

interface OnboardingCategoryOption {
  id: string;
  label: string;
  desc: string;
  baseCategory: BusinessCategory;
  defaultStructure?: BusinessStructure;
  defaultOfferings?: OfferingsMode;
}

const ONBOARDING_CATEGORIES: OnboardingCategoryOption[] = [
  { id: 'barbershop', label: 'Barbershop', desc: 'Haircuts, fades, beard grooming & walk-ins', baseCategory: 'barbershop', defaultOfferings: 'services' },
  { id: 'hair_salon', label: 'Hair salon', desc: 'Styling, braiding, wigs, treatments & color', baseCategory: 'hair_salon', defaultOfferings: 'both' },
  { id: 'nail_studio', label: 'Nail studio', desc: 'Manicures, pedicures, gel & nail art', baseCategory: 'nail_studio', defaultOfferings: 'services' },
  { id: 'spa', label: 'Spa & wellness', desc: 'Massage, facials, body treatments & rooms', baseCategory: 'spa', defaultOfferings: 'services' },
  { id: 'beauty_salon', label: 'Beauty studio', desc: 'Full beauty services, skincare & glam', baseCategory: 'beauty_salon', defaultOfferings: 'both' },
  { id: 'makeup_artist', label: 'Makeup artist', desc: 'Bridal, event & editorial makeup', baseCategory: 'beauty_salon', defaultStructure: 'independent', defaultOfferings: 'services' },
  { id: 'lash_brow', label: 'Lash & brow studio', desc: 'Lash extensions, lifts, tinting & microblading', baseCategory: 'beauty_salon', defaultOfferings: 'services' },
  { id: 'independent_stylist', label: 'Independent stylist', desc: 'Solo barber, braider or chair renter', baseCategory: 'other', defaultStructure: 'independent', defaultOfferings: 'services' },
  { id: 'beauty_shop', label: 'Beauty product shop', desc: 'Wigs, extensions, oils, skincare & retail', baseCategory: 'other', defaultOfferings: 'products' },
  { id: 'other', label: 'Other beauty business', desc: 'Flexible setup for any personal care brand', baseCategory: 'other', defaultOfferings: 'both' },
];

const DEFAULT_STOREFRONT_SETTINGS: StorefrontSettings = {
  published: true,
  marketplaceVisible: true,
  showPricesPublicly: true,
  showStaffPublicly: true,
  showGalleryPublicly: true,
  showProductsPublicly: true,
  showReviewsPublicly: true,
  showOffersPublicly: true,
  requireStaffSelection: false,
};

const DRAFT_STORAGE_KEY = 'soko_onboarding_draft_v2';

interface StarterServiceDraft {
  id: string;
  name: string;
  category: string;
  description: string;
  durationMinutes: number;
  priceRwf: number;
  imageUrl?: string;
}

const STEP_META = [
  { num: 1, title: 'Category' },
  { num: 2, title: 'Structure' },
  { num: 3, title: 'Offerings' },
  { num: 4, title: 'Template' },
  { num: 5, title: 'Profile' },
  { num: 6, title: 'Services' },
  { num: 7, title: 'Products' },
  { num: 8, title: 'Team' },
  { num: 9, title: 'Operations' },
  { num: 10, title: 'Customize' },
  { num: 11, title: 'Payments' },
  { num: 12, title: 'Publish' },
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
  onPublishToDirectory,
}: OnboardingWizardProps) {
  const loadLocalDraft = (): Record<string, unknown> => {
    if (existingBusiness) return {};
    try {
      const raw = window.localStorage.getItem(`${DRAFT_STORAGE_KEY}_${user.uid}`);
      return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  };
  const savedDraft = useMemo(loadLocalDraft, [existingBusiness, user.uid]);

  const initialCategoryOption = useMemo(() => {
    if (existingBusiness?.businessSubcategory) {
      return (
        ONBOARDING_CATEGORIES.find(
          (c) => c.label.toLowerCase() === existingBusiness.businessSubcategory?.toLowerCase(),
        )?.id ??
        ONBOARDING_CATEGORIES.find((c) => c.baseCategory === existingBusiness.category)?.id ??
        'barbershop'
      );
    }
    if (existingBusiness) {
      return ONBOARDING_CATEGORIES.find((c) => c.baseCategory === existingBusiness.category)?.id ?? 'barbershop';
    }
    return typeof savedDraft.selectedCatId === 'string' ? savedDraft.selectedCatId : 'barbershop';
  }, [existingBusiness, savedDraft]);

  const [step, setStep] = useState<number>(() => {
    if (existingBusiness) {
      return Math.max(1, Math.min(12, existingBusiness.onboardingStep || 1));
    }
    return typeof savedDraft.step === 'number' ? Math.max(1, Math.min(5, savedDraft.step)) : 1;
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [previewTemplateId, setPreviewTemplateId] = useState<WebsiteTemplateId | null>(null);
  const [publishedLive, setPublishedLive] = useState(Boolean(existingBusiness?.onboardingCompleted && existingBusiness?.status === 'active'));
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Step 1: Category
  const [selectedCatId, setSelectedCatId] = useState<string>(initialCategoryOption);
  const activeCategoryOpt =
    ONBOARDING_CATEGORIES.find((c) => c.id === selectedCatId) ?? ONBOARDING_CATEGORIES[0];
  const category: BusinessCategory = activeCategoryOpt.baseCategory;

  // Step 2: Structure
  const [structure, setStructure] = useState<BusinessStructure>(
    existingBusiness?.businessStructure ??
      (existingBusiness?.websiteConfig?.audienceType === 'individual'
        ? 'independent'
        : (savedDraft.structure as BusinessStructure | undefined) ?? 'single_branch'),
  );

  // Step 3: Offerings
  const [offerings, setOfferings] = useState<OfferingsMode>(
    existingBusiness?.offeringsMode ??
      (savedDraft.offerings as OfferingsMode | undefined) ??
      activeCategoryOpt.defaultOfferings ??
      'services',
  );

  // Step 4: Templates (operational + visual storefront)
  const [templateId, setTemplateId] = useState<string>(
    existingBusiness?.templateId ?? getRecommendedTemplate(category).id,
  );
  const [websiteTemplateId, setWebsiteTemplateId] = useState<WebsiteTemplateId>(
    existingBusiness?.websiteConfig?.templateId ??
      (savedDraft.websiteTemplateId as WebsiteTemplateId | undefined) ??
      getDefaultTemplateForCategory(category),
  );

  // Step 5: Business Profile & Rwanda Location & Hours
  const [name, setName] = useState(
    existingBusiness?.name ?? (typeof savedDraft.name === 'string' ? savedDraft.name : ''),
  );
  const [description, setDescription] = useState(
    existingBusiness?.description ??
      (typeof savedDraft.description === 'string' ? savedDraft.description : ''),
  );
  const [phone, setPhone] = useState(
    existingBusiness?.phone ?? (typeof savedDraft.phone === 'string' ? savedDraft.phone : '+250 788 '),
  );
  const [whatsappPhone, setWhatsappPhone] = useState(
    existingBusiness?.whatsappPhone ??
      (typeof savedDraft.whatsappPhone === 'string' ? savedDraft.whatsappPhone : ''),
  );
  const [email, setEmail] = useState(existingBusiness?.email ?? user.email ?? '');
  const [logoUrl, setLogoUrl] = useState(existingBusiness?.logoUrl ?? '');
  const [coverImageUrl, setCoverImageUrl] = useState(existingBusiness?.coverImageUrl ?? '');

  const defaultProvince = existingBusiness?.locationMeta?.province || 'Kigali City';
  const [province, setProvince] = useState(defaultProvince);
  const [district, setDistrict] = useState(
    existingBusiness?.locationMeta?.district || branches[0]?.district || 'Gasabo',
  );
  const [sector, setSector] = useState(existingBusiness?.locationMeta?.sector || '');
  const [cell, setCell] = useState(existingBusiness?.locationMeta?.cell || '');
  const [village, setVillage] = useState(existingBusiness?.locationMeta?.village || '');
  const [address, setAddress] = useState(branches[0]?.address || '');
  const [landmark, setLandmark] = useState(existingBusiness?.locationMeta?.landmark || '');
  const [branchName, setBranchName] = useState(branches[0]?.name || 'Main Branch');
  const [extraBranchName, setExtraBranchName] = useState('');
  const [extraBranchDistrict, setExtraBranchDistrict] = useState('Nyarugenge');
  const [extraBranchAddress, setExtraBranchAddress] = useState('');
  const [weeklyHours, setWeeklyHours] = useState<WeeklyHours>(
    branches[0]?.hours ?? DEFAULT_WEEKLY_HOURS,
  );

  // Step 6: Services
  const [starterServices, setStarterServices] = useState<StarterServiceDraft[]>(() =>
    getTemplateById(existingBusiness?.templateId ?? templateId).starterServices.map((s, idx) => ({
      id: `starter_${idx}_${s.name}`,
      name: s.name,
      category: s.category || 'Services',
      description: '',
      durationMinutes: s.durationMinutes,
      priceRwf: s.priceRwf,
    })),
  );
  const [seedStarters, setSeedStarters] = useState(services.length === 0);
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState('Haircut');
  const [svcDesc, setSvcDesc] = useState('');
  const [svcDuration, setSvcDuration] = useState(30);
  const [svcPrice, setSvcPrice] = useState(5000);
  const [svcImageUrl, setSvcImageUrl] = useState('');
  const [galleryItems, setGalleryItems] = useState<GalleryItemRecord[]>([]);
  const [galleryUploading, setGalleryUploading] = useState(false);
  const [galleryConsent, setGalleryConsent] = useState(false);
  const [pickingStarterPhotoId, setPickingStarterPhotoId] = useState<string | null>(null);

  // Step 7: Products
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('Hair care');
  const [prodDesc, setProdDesc] = useState('');
  const [prodPrice, setProdPrice] = useState(15000);
  const [prodComparePrice, setProdComparePrice] = useState('');
  const [prodAskWhatsApp, setProdAskWhatsApp] = useState(false);
  const [prodVariantLabel, setProdVariantLabel] = useState('');
  const [prodVariantsInput, setProdVariantsInput] = useState('');
  const [prodStock, setProdStock] = useState(10);
  const [prodImageUrl, setProdImageUrl] = useState('');

  // Step 8: Staff
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffPhone, setNewStaffPhone] = useState('+250 788 ');
  const [newStaffRole, setNewStaffRole] = useState<BusinessRole>('staff');
  const [newStaffPhotoUrl, setNewStaffPhotoUrl] = useState('');
  const [uploadingMemberPhotoId, setUploadingMemberPhotoId] = useState<string | null>(null);

  // Step 9 & 11: Operations & Payments config
  const [config, setConfig] = useState<OperationalConfig>(
    existingBusiness?.config ?? getTemplateById(templateId).defaults,
  );

  // Step 10: Customize
  const chosenVisualTpl = getWebsiteTemplateById(websiteTemplateId);
  const [brandColor, setBrandColor] = useState(
    existingBusiness?.brandColor || existingBusiness?.websiteConfig?.accentColor || chosenVisualTpl.accentColor,
  );
  const [storefrontSlug, setStorefrontSlug] = useState(
    existingBusiness?.storefrontSlug || (existingBusiness ? toBusinessSlug(existingBusiness.name, existingBusiness.id) : ''),
  );
  const [footerTagline, setFooterTagline] = useState(
    existingBusiness?.websiteConfig?.footerTagline || '',
  );
  const [instagramUrl, setInstagramUrl] = useState(existingBusiness?.instagramUrl || '');
  const [tiktokUrl, setTiktokUrl] = useState(existingBusiness?.tiktokUrl || '');
  const [facebookUrl, setFacebookUrl] = useState(existingBusiness?.facebookUrl || '');
  const [sfSettings, setSfSettings] = useState<StorefrontSettings>({
    ...DEFAULT_STOREFRONT_SETTINGS,
    ...(existingBusiness?.storefrontSettings ?? {}),
  });

  // Load products when business exists
  useEffect(() => {
    if (!existingBusiness?.id) return;
    let active = true;
    void loadGalleryItems(existingBusiness.id)
      .then((list) => {
        if (active) setGalleryItems(list.filter((g) => g.mediaType !== 'video' && Boolean(g.imageUrl)));
      })
      .catch(() => {
        if (active) setGalleryItems([]);
      });
    return () => {
      active = false;
    };
  }, [existingBusiness?.id]);

  const handleQuickGalleryUpload = async (files: FileList | null) => {
    if (!existingBusiness || !files || files.length === 0) return;
    setGalleryUploading(true);
    setError(null);
    try {
      const { images, errors } = await compressImageFiles(files, 'gallery', 12);
      if (images.length === 0) {
        setError(errors[0] || 'Could not process selected images.');
        return;
      }
      await Promise.all(
        images.map((url, idx) =>
          createGalleryItem(user, existingBusiness.id, {
            imageUrl: url,
            mediaType: 'image',
            category: 'Featured Work',
            status: galleryConsent ? 'published' : 'private',
            featured: idx === 0 && galleryItems.length === 0,
            customerConsentConfirmed: galleryConsent,
            sortOrder: galleryItems.length + idx,
          }),
        ),
      );
      const refreshed = await loadGalleryItems(existingBusiness.id);
      setGalleryItems(refreshed.filter((g) => g.mediaType !== 'video' && Boolean(g.imageUrl)));
      showSuccess(
        `Uploaded ${images.length} photo${images.length > 1 ? 's' : ''} to your Gallery${galleryConsent ? ' (published)' : ' (private until consent)'}. Tap any photo below to use it on a service!`,
      );
      if (errors.length > 0) setError(errors[0]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload gallery photos.');
    } finally {
      setGalleryUploading(false);
    }
  };

  useEffect(() => {
    if (!existingBusiness) return;
    let active = true;
    setProductsLoading(true);
    void loadProducts(existingBusiness.id)
      .then((rows) => {
        if (active) setProducts(rows);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [existingBusiness]);

  // Persist local draft before business doc is created so refresh never loses steps 1-4
  useEffect(() => {
    if (existingBusiness) return;
    try {
      window.localStorage.setItem(
        `${DRAFT_STORAGE_KEY}_${user.uid}`,
        JSON.stringify({
          step: Math.min(step, 5),
          selectedCatId,
          structure,
          offerings,
          websiteTemplateId,
          name,
          description,
          phone,
          whatsappPhone,
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }, [existingBusiness, user.uid, step, selectedCatId, structure, offerings, websiteTemplateId, name, description, phone, whatsappPhone]);

  const offersServices = offerings === 'services' || offerings === 'both';
  const offersProducts = offerings === 'products' || offerings === 'both';
  const isIndependent = structure === 'independent';
  const isMultiBranch = structure === 'multi_branch';

  // Active visible steps based on business configuration
  const activeSteps = useMemo(
    () =>
      STEP_META.filter((s) => {
        if (s.num === 6 && !offersServices) return false;
        if (s.num === 7 && !offersProducts) return false;
        if (s.num === 8 && isIndependent) return false;
        if (s.num === 9 && !offersServices) return false;
        return true;
      }),
    [offersServices, offersProducts, isIndependent],
  );

  const currentIndex = Math.max(0, activeSteps.findIndex((s) => s.num === step));
  const nextStepNum = activeSteps[currentIndex + 1]?.num ?? 12;
  const prevStepNum = activeSteps[currentIndex - 1]?.num ?? 1;

  // Keep Rwanda dropdowns synced
  const provinceObj =
    RWANDA_GEO_HIERARCHY.find((p) => p.name === province) ?? RWANDA_GEO_HIERARCHY[0];
  const districtObj =
    provinceObj.districts.find(
      (d) => d.name === district || d.legacyLabel === district,
    ) ?? provinceObj.districts[0];

  const showSuccess = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const persistProgress = async (nextStep: number, extra: Record<string, unknown> = {}, summary = 'Saved onboarding progress.') => {
    if (!existingBusiness) return;
    await updateBusinessIdentity(
      user,
      existingBusiness,
      {
        onboardingStep: Math.max(existingBusiness.onboardingStep || 1, nextStep),
        ...extra,
      },
      summary,
    );
    await onRefresh(existingBusiness.id);
  };

  const handleStep1Next = async () => {
    const opt = activeCategoryOpt;
    setTemplateId(getRecommendedTemplate(opt.baseCategory).id);
    if (!existingBusiness) {
      if (opt.defaultStructure) setStructure(opt.defaultStructure);
      if (opt.defaultOfferings) setOfferings(opt.defaultOfferings);
      setWebsiteTemplateId(getDefaultTemplateForCategory(opt.baseCategory));
    } else {
      setSaving(true);
      try {
        await persistProgress(
          2,
          { category: opt.baseCategory, businessSubcategory: opt.label },
          `Selected business category "${opt.label}".`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save category.');
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }
    setStep(2);
  };

  const handleStep2Next = async () => {
    if (existingBusiness) {
      setSaving(true);
      try {
        await persistProgress(
          3,
          { businessStructure: structure },
          `Set business structure to ${structure.replace('_', ' ')}.`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save structure.');
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }
    setStep(3);
  };

  const handleStep3Next = async () => {
    const nextShowProducts = offerings === 'products' || offerings === 'both';
    const nextSf: StorefrontSettings = { ...sfSettings, showProductsPublicly: nextShowProducts };
    setSfSettings(nextSf);
    if (existingBusiness) {
      setSaving(true);
      try {
        await persistProgress(
          4,
          { offeringsMode: offerings, storefrontSettings: nextSf },
          `Set offerings mode to ${offerings}.`,
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save offerings.');
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }
    setStep(4);
  };

  const handleStep4Next = async () => {
    const tpl = getTemplateById(templateId);
    const chosenVisual = getWebsiteTemplateById(websiteTemplateId);
    setBrandColor(chosenVisual.accentColor);
    setStarterServices(
      tpl.starterServices.map((s, idx) => ({
        id: `starter_${idx}_${s.name}`,
        name: s.name,
        category: s.category || 'Services',
        description: '',
        durationMinutes: s.durationMinutes,
        priceRwf: s.priceRwf,
      })),
    );
    if (existingBusiness) {
      setSaving(true);
      setError(null);
      try {
        const nextCfg: OperationalConfig = {
          ...tpl.defaults,
          appointments: {
            ...tpl.defaults.appointments,
            mode: offersServices ? tpl.defaults.appointments.mode : 'disabled',
          },
          queue: {
            ...tpl.defaults.queue,
            enabled: offersServices ? tpl.defaults.queue.enabled : false,
          },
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
            onboardingStep: Math.max(existingBusiness.onboardingStep || 1, 5),
          },
        );
        const baseSiteConfig =
          existingBusiness.websiteConfig ?? buildDefaultWebsiteConfig({ ...existingBusiness, category, name });
        const nextSiteConfig = {
          ...applyWebsiteTemplateTokens(baseSiteConfig, websiteTemplateId),
          audienceType: isIndependent ? ('individual' as const) : ('business' as const),
          websiteTitle: existingBusiness.name || name || 'My Business',
        };
        await updateBusinessIdentity(
          user,
          existingBusiness,
          {
            websiteConfig: nextSiteConfig,
            websiteDraft: nextSiteConfig,
            brandColor: nextSiteConfig.accentColor,
          },
          `Selected storefront template "${chosenVisual.name}".`,
        );
        setConfig(nextCfg);
        await onRefresh(existingBusiness.id);
        showSuccess(`Applied "${chosenVisual.name}".`);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to apply template.');
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }
    setStep(5);
  };

  const handleStep5SaveProfile = async () => {
    if (name.trim().length < 2) {
      setError('Enter your business name (at least 2 characters).');
      return;
    }
    if (phone.trim().length < 7) {
      setError('Enter a valid contact phone number.');
      return;
    }
    setSaving(true);
    setError(null);
    const locMeta = {
      province,
      district: districtObj.name,
      ...(sector.trim() ? { sector: sector.trim().slice(0, 60) } : {}),
      ...(cell.trim() ? { cell: cell.trim().slice(0, 60) } : {}),
      ...(village.trim() ? { village: village.trim().slice(0, 60) } : {}),
      ...(landmark.trim() ? { landmark: landmark.trim().slice(0, 120) } : {}),
    };
    const formattedDistrict = districtObj.legacyLabel || districtObj.name;
    const formattedAddress = [address.trim(), sector.trim(), cell.trim(), village.trim(), landmark.trim()]
      .filter(Boolean)
      .join(', ') || formattedDistrict;
    try {
      let bizId = existingBusiness?.id;
      const chosenVisual = getWebsiteTemplateById(websiteTemplateId);
      if (!existingBusiness) {
        bizId = await createBusinessDraft(user, {
          name: name.trim(),
          category,
          businessSubcategory: activeCategoryOpt.label,
          businessStructure: structure,
          offeringsMode: offerings,
          locationMeta: locMeta,
          phone: phone.trim(),
          whatsappPhone: whatsappPhone.trim() || phone.trim(),
          email: email.trim(),
          description: description.trim(),
          templateId,
          onboardingStep: nextStepNum,
        });
        try {
          window.localStorage.removeItem(`${DRAFT_STORAGE_KEY}_${user.uid}`);
        } catch {
          // ignore
        }
        // Apply selected visual template, logo & cover right after draft creation
        const fakeBiz: BusinessRecord = {
          id: bizId,
          ownerId: user.uid,
          name: name.trim(),
          category,
          status: 'setup',
          phone: phone.trim(),
          country: 'Rwanda',
          currency: 'RWF',
          timezone: 'Africa/Kigali',
          templateId,
          templateVersion: 1,
          configVersion: 1,
          onboardingStep: nextStepNum,
          onboardingCompleted: false,
          config: getTemplateById(templateId).defaults,
        };
        const siteCfg = {
          ...applyWebsiteTemplateTokens(buildDefaultWebsiteConfig(fakeBiz), websiteTemplateId),
          audienceType: isIndependent ? ('individual' as const) : ('business' as const),
          websiteTitle: name.trim(),
        };
        await updateBusinessIdentity(
          user,
          fakeBiz,
          {
            logoUrl: logoUrl.trim(),
            coverImageUrl: coverImageUrl.trim(),
            brandColor: chosenVisual.accentColor,
            storefrontSlug: toBusinessSlug(name.trim(), bizId),
            storefrontSettings: {
              ...DEFAULT_STOREFRONT_SETTINGS,
              showProductsPublicly: offersProducts,
            },
            websiteConfig: siteCfg,
            websiteDraft: siteCfg,
          },
          'Initialized storefront design and branding during onboarding.',
        );
        setStorefrontSlug(toBusinessSlug(name.trim(), bizId));
        // Create primary branch with operating hours
        await createBranch(user, bizId, {
          code: 'BR-01',
          name: isIndependent ? name.trim() : branchName.trim() || 'Main Branch',
          district: formattedDistrict,
          address: formattedAddress,
          phone: phone.trim(),
          status: 'active',
          copyDefaults: true,
          hours: weeklyHours,
        });
        if (isMultiBranch && extraBranchName.trim().length >= 2) {
          await createBranch(user, bizId, {
            code: 'BR-02',
            name: extraBranchName.trim(),
            district: extraBranchDistrict,
            address: extraBranchAddress.trim() || extraBranchDistrict,
            phone: phone.trim(),
            status: 'active',
            copyDefaults: true,
            hours: weeklyHours,
          });
          setExtraBranchName('');
          setExtraBranchAddress('');
        }
        await onRefresh(bizId);
      } else {
        await updateBusinessIdentity(
          user,
          existingBusiness,
          {
            name: name.trim(),
            category,
            businessSubcategory: activeCategoryOpt.label,
            businessStructure: structure,
            offeringsMode: offerings,
            locationMeta: locMeta,
            phone: phone.trim(),
            whatsappPhone: whatsappPhone.trim() || phone.trim(),
            email: email.trim(),
            description: description.trim(),
            logoUrl: logoUrl.trim(),
            coverImageUrl: coverImageUrl.trim(),
            onboardingStep: Math.max(existingBusiness.onboardingStep || 1, nextStepNum),
          },
          'Updated business profile and location during onboarding.',
        );
        if (branches.length === 0) {
          await createBranch(user, existingBusiness.id, {
            code: 'BR-01',
            name: isIndependent ? name.trim() : branchName.trim() || 'Main Branch',
            district: formattedDistrict,
            address: formattedAddress,
            phone: phone.trim(),
            status: 'active',
            copyDefaults: true,
            hours: weeklyHours,
          });
        }
        if (isMultiBranch && extraBranchName.trim().length >= 2) {
          await createBranch(user, existingBusiness.id, {
            code: `BR-0${branches.length + 1}`,
            name: extraBranchName.trim(),
            district: extraBranchDistrict,
            address: extraBranchAddress.trim() || extraBranchDistrict,
            phone: phone.trim(),
            status: 'active',
            copyDefaults: true,
            hours: weeklyHours,
          });
          setExtraBranchName('');
          setExtraBranchAddress('');
        }
        await onRefresh(existingBusiness.id);
      }
      showSuccess('Business profile & location saved.');
      setStep(nextStepNum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save business profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddInlineService = async () => {
    if (!existingBusiness || svcName.trim().length < 2) {
      setError('Enter a service name (at least 2 characters).');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createService(user, existingBusiness.id, {
        name: svcName.trim(),
        category: svcCategory.trim() || 'Services',
        description: svcDesc.trim(),
        imageUrl: svcImageUrl.trim(),
        durationMinutes: Math.max(5, Math.round(svcDuration)),
        bufferMinutes: 0,
        priceRwf: Math.max(0, Math.round(svcPrice)),
        requiresResource: false,
        resourceType: 'none',
        status: 'active',
      });
      setSvcName('');
      setSvcDesc('');
      setSvcImageUrl('');
      await onRefresh(existingBusiness.id);
      showSuccess('Service added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add service.');
    } finally {
      setSaving(false);
    }
  };

  const handleStep6Next = async () => {
    if (!existingBusiness) return;
    setSaving(true);
    setError(null);
    try {
      if (seedStarters && services.length === 0 && starterServices.length > 0) {
        for (const s of starterServices) {
          if (s.name.trim().length < 2) continue;
          await createService(user, existingBusiness.id, {
            name: s.name.trim(),
            category: s.category.trim() || 'Services',
            description: s.description.trim(),
            ...(s.imageUrl?.trim() ? { imageUrl: s.imageUrl.trim() } : {}),
            durationMinutes: Math.max(5, Math.round(s.durationMinutes)),
            bufferMinutes: 0,
            priceRwf: Math.max(0, Math.round(s.priceRwf)),
            requiresResource: false,
            resourceType: 'none',
            status: 'active',
          });
        }
      }
      await persistProgress(nextStepNum, {}, 'Completed services setup in onboarding.');
      showSuccess('Services saved.');
      setStep(nextStepNum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save services.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddInlineProduct = async () => {
    if (!existingBusiness || prodName.trim().length < 2) {
      setError('Enter a product name (at least 2 characters).');
      return;
    }
    const parsedCompare = prodComparePrice.trim()
      ? Math.max(0, Math.round(Number(prodComparePrice) || 0))
      : undefined;
    const parsedVariants = prodVariantsInput
      .split(',')
      .map((v) => v.trim().slice(0, 32))
      .filter(Boolean)
      .slice(0, 20);
    setSaving(true);
    setError(null);
    try {
      await createProduct(user, existingBusiness.id, {
        name: prodName.trim(),
        category: prodCategory.trim() || 'Hair care',
        description: prodDesc.trim(),
        imageUrl: prodImageUrl.trim(),
        priceRwf: Math.max(0, Math.round(prodPrice)),
        ...(parsedCompare && parsedCompare > 0 ? { compareAtPriceRwf: parsedCompare } : {}),
        askPriceOnWhatsApp: prodAskWhatsApp,
        ...(prodVariantLabel.trim() ? { variantLabel: prodVariantLabel.trim().slice(0, 40) } : {}),
        ...(parsedVariants.length > 0 ? { variants: parsedVariants } : {}),
        stockQty: Math.max(0, Math.round(prodStock)),
      });
      setProdName('');
      setProdDesc('');
      setProdComparePrice('');
      setProdAskWhatsApp(false);
      setProdVariantLabel('');
      setProdVariantsInput('');
      setProdImageUrl('');
      setProducts(await loadProducts(existingBusiness.id));
      await onRefresh(existingBusiness.id);
      showSuccess('Product added to your shop.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add product.');
    } finally {
      setSaving(false);
    }
  };

  const handleStep7Next = async () => {
    if (!existingBusiness) return;
    setSaving(true);
    try {
      await persistProgress(
        nextStepNum,
        { storefrontSettings: { ...sfSettings, showProductsPublicly: true } },
        'Completed products setup in onboarding.',
      );
      setStep(nextStepNum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to proceed.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddInlineStaff = async () => {
    if (!existingBusiness || newStaffName.trim().length < 2) {
      setError('Enter the team member name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createMember(user, existingBusiness.id, {
        name: newStaffName.trim(),
        phone: newStaffPhone.trim(),
        role: newStaffRole,
        permissions:
          newStaffRole === 'business_manager'
            ? ['view_business_profile', 'manage_services', 'assign_branch_staff']
            : ['view_business_profile'],
        branchIds: branches.map((b) => b.id),
        serviceIds: [],
        status: 'active',
        ...(newStaffPhotoUrl.trim() ? { photoUrl: newStaffPhotoUrl.trim() } : {}),
      });
      setNewStaffName('');
      setNewStaffPhotoUrl('');
      await onRefresh(existingBusiness.id);
      showSuccess('Team member added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add team member.');
    } finally {
      setSaving(false);
    }
  };

  const handleMemberPhotoUpload = async (member: MemberRecord, file?: File | null) => {
    if (!existingBusiness || !file) return;
    setUploadingMemberPhotoId(member.id);
    setError(null);
    try {
      const dataUrl = await compressImageFile(file, 'staff');
      await updateMember(
        user,
        existingBusiness.id,
        member,
        { photoUrl: dataUrl },
        `Updated profile photo for ${member.name}.`,
      );
      await onRefresh(existingBusiness.id);
      showSuccess(`Photo saved for ${member.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploadingMemberPhotoId(null);
    }
  };

  const handleMemberPhotoRemove = async (member: MemberRecord) => {
    if (!existingBusiness) return;
    setUploadingMemberPhotoId(member.id);
    setError(null);
    try {
      await updateMember(
        user,
        existingBusiness.id,
        member,
        { photoUrl: '' },
        `Removed profile photo for ${member.name}.`,
      );
      await onRefresh(existingBusiness.id);
      showSuccess(`Removed photo for ${member.name}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove photo.');
    } finally {
      setUploadingMemberPhotoId(null);
    }
  };

  const handleStep8Next = async () => {
    if (!existingBusiness) return;
    setSaving(true);
    try {
      await persistProgress(nextStepNum, {}, 'Completed team setup in onboarding.');
      setStep(nextStepNum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to proceed.');
    } finally {
      setSaving(false);
    }
  };

  const handleStep9SaveOps = async () => {
    if (!existingBusiness) return;
    if (offersServices && config.queue.enabled && config.entryMethods.length === 0) {
      setError('Select at least one entry method when walk-in queue is enabled.');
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
          summary: 'Configured booking and queue operations during onboarding.',
          onboardingStep: Math.max(existingBusiness.onboardingStep || 1, nextStepNum),
        },
      );
      await onRefresh(existingBusiness.id);
      showSuccess('Operations saved.');
      setStep(nextStepNum);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save operations.');
    } finally {
      setSaving(false);
    }
  };

  const handleStep10Customize = async () => {
    if (!existingBusiness) return;
    setSaving(true);
    setError(null);
    try {
      const cleanSlug = toBusinessSlug(storefrontSlug || existingBusiness.name, existingBusiness.id);
      const baseSiteConfig =
        existingBusiness.websiteConfig ?? buildDefaultWebsiteConfig(existingBusiness);
      const nextSiteConfig = {
        ...applyWebsiteTemplateTokens(baseSiteConfig, websiteTemplateId),
        accentColor: brandColor || baseSiteConfig.accentColor,
        footerTagline: footerTagline.trim().slice(0, 140),
        audienceType: isIndependent ? ('individual' as const) : ('business' as const),
      };
      await updateBusinessIdentity(
        user,
        existingBusiness,
        {
          brandColor,
          storefrontSlug: cleanSlug,
          instagramUrl: instagramUrl.trim(),
          tiktokUrl: tiktokUrl.trim(),
          facebookUrl: facebookUrl.trim(),
          storefrontSettings: sfSettings,
          websiteConfig: nextSiteConfig,
          websiteDraft: nextSiteConfig,
          onboardingStep: Math.max(existingBusiness.onboardingStep || 1, 11),
        },
        'Customized storefront branding and sections during onboarding.',
      );
      setStorefrontSlug(cleanSlug);
      await onRefresh(existingBusiness.id);
      showSuccess('Storefront design saved.');
      setStep(11);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save customization.');
    } finally {
      setSaving(false);
    }
  };

  const handleStep11Payments = async () => {
    if (!existingBusiness) return;
    setSaving(true);
    setError(null);
    try {
      await updateBusinessConfigTransactional(
        user,
        existingBusiness.id,
        existingBusiness.configVersion,
        config,
        {
          summary: 'Configured payment methods during onboarding.',
          onboardingStep: Math.max(existingBusiness.onboardingStep || 1, 12),
        },
      );
      await onRefresh(existingBusiness.id);
      showSuccess('Payment preferences saved.');
      setStep(12);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save payment settings.');
    } finally {
      setSaving(false);
    }
  };

  const validationIssues = existingBusiness
    ? validateConfiguration(existingBusiness, branches, services, members, resourcesByBranch)
    : [];
  const blockingErrors = validationIssues.filter((i) => i.severity === 'error');

  const handlePublishFinal = async () => {
    if (!existingBusiness) return;
    if (blockingErrors.length > 0) {
      setError('Resolve all blocking errors below before publishing.');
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
          onboardingStep: 12,
          onboardingCompleted: true,
          storefrontSettings: {
            ...DEFAULT_STOREFRONT_SETTINGS,
            ...(existingBusiness.storefrontSettings ?? {}),
            ...sfSettings,
            published: true,
          },
        },
        'Completed onboarding and published storefront.',
      );
      if (onPublishToDirectory) {
        await onPublishToDirectory({
          ...existingBusiness,
          status: 'active',
          onboardingCompleted: true,
          onboardingStep: 12,
        });
      }
      await onRefresh(existingBusiness.id);
      setPublishedLive(true);
      showSuccess('Your business storefront is now live!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish storefront.');
    } finally {
      setSaving(false);
    }
  };

  const liveSlug = existingBusiness
    ? existingBusiness.storefrontSlug || toBusinessSlug(existingBusiness.name, existingBusiness.id)
    : toBusinessSlug(name || 'my-shop', 'preview');
  const liveUrl = buildStorefrontUrl(liveSlug);

  const toggleEntryMethod = (method: EntryMethod) => {
    setConfig((prev) => ({
      ...prev,
      entryMethods: prev.entryMethods.includes(method)
        ? prev.entryMethods.filter((m) => m !== method)
        : [...prev.entryMethods, method],
    }));
  };

  const togglePaymentMethod = (method: PaymentMethod) => {
    setConfig((prev) => {
      const current = prev.operations.paymentMethods ?? [];
      const next = current.includes(method)
        ? current.filter((m) => m !== method)
        : [...current, method];
      return {
        ...prev,
        operations: { ...prev.operations, paymentMethods: next.length ? next : ['cash'] },
      };
    });
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // clipboard blocked
    }
  };

  const handleShareUrl = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: existingBusiness?.name || name,
          text: `Visit ${existingBusiness?.name || name} on SokoStyle`,
          url: liveUrl,
        });
        return;
      } catch {
        // user cancelled share
      }
    }
    await handleCopyUrl();
  };

  const previewTpl = previewTemplateId ? getWebsiteTemplateById(previewTemplateId) : null;

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header & progress */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#006e51]">
            Business Setup · Step {currentIndex + 1} of {activeSteps.length}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526] mt-0.5">
            {existingBusiness ? existingBusiness.name : 'Launch your SokoStyle business'}
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Everything saves automatically so you can pause and resume anytime.
          </p>
        </div>
        <div className="w-full sm:w-44 space-y-1">
          <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-[#006e51] transition-all duration-300"
              style={{ width: `${Math.round(((currentIndex + 1) / activeSteps.length) * 100)}%` }}
            />
          </div>
          <p className="text-[11px] font-mono text-slate-500 sm:text-right">
            {Math.round(((currentIndex + 1) / activeSteps.length) * 100)}% complete
          </p>
        </div>
      </div>

      {/* Conditional Stepper */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200">
        {activeSteps.map((s, idx) => {
          const isCurrent = s.num === step;
          const isDone = idx < currentIndex;
          const canClick = existingBusiness ? true : s.num <= Math.max(step, 5);
          return (
            <button
              key={s.num}
              type="button"
              disabled={!canClick}
              onClick={() => canClick && setStep(s.num)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed transition-colors ${
                isCurrent
                  ? 'bg-[#0b1526] text-white'
                  : isDone
                    ? 'bg-[#ecfdf5] text-[#006e51] hover:bg-[#d1fae5]'
                    : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              <span className="font-mono text-[11px]">{idx + 1}.</span>
              <span>{s.title}</span>
              {isDone && !isCurrent && <Check className="w-3 h-3" />}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-sm font-medium text-[#006e51]">
          {notice}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 shadow-xs">
        {/* STEP 1 — CATEGORY */}
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">What type of beauty business are you?</h3>
              <p className="text-sm text-slate-500 mt-1">
                We tailor recommended services, storefront templates, and dashboard tools to match your business.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {ONBOARDING_CATEGORIES.map((opt) => {
                const active = selectedCatId === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedCatId(opt.id)}
                    className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                      active
                        ? 'border-[#006e51] bg-[#ecfdf5]/60 ring-2 ring-[#006e51]/15'
                        : 'border-slate-200 hover:border-slate-400 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold text-[#0b1526]">{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-[#006e51] shrink-0" />}
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
            <div className="flex justify-end pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleStep1Next}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2 — STRUCTURE */}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">How is your business structured?</h3>
              <p className="text-sm text-slate-500 mt-1">
                Solo professionals skip extra staff setup. Multi-branch brands unlock branch management tools.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  {
                    id: 'independent' as BusinessStructure,
                    icon: UserIcon,
                    title: 'Independent professional',
                    desc: 'Solo barber, stylist, makeup artist, or chair renter working without a team.',
                  },
                  {
                    id: 'single_branch' as BusinessStructure,
                    icon: Store,
                    title: 'Single-location business',
                    desc: 'One salon, barbershop, studio, spa, or beauty retail shop with optional staff.',
                  },
                  {
                    id: 'multi_branch' as BusinessStructure,
                    icon: Building2,
                    title: 'Multiple-branch business',
                    desc: 'Two or more locations with branch hours, staff assignments, and consolidated reports.',
                  },
                ]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = structure === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStructure(opt.id)}
                    className={`text-left p-5 rounded-xl border transition-all cursor-pointer flex flex-col gap-3 ${
                      active
                        ? 'border-[#006e51] bg-[#ecfdf5]/60 ring-2 ring-[#006e51]/15'
                        : 'border-slate-200 hover:border-slate-400 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-10 h-10 rounded-xl bg-slate-100 text-[#0b1526] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </span>
                      {active && <Check className="w-4 h-4 text-[#006e51]" />}
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#0b1526]">{opt.title}</p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep2Next}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3 — OFFERINGS */}
        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">What do you offer customers?</h3>
              <p className="text-sm text-slate-500 mt-1">
                We only activate the setup steps, dashboard modules, and website sections you actually need.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(
                [
                  {
                    id: 'services' as OfferingsMode,
                    icon: Scissors,
                    title: 'Services only',
                    desc: 'Haircuts, braids, nails, makeup, or spa treatments. No inventory clutter.',
                  },
                  {
                    id: 'products' as OfferingsMode,
                    icon: ShoppingBag,
                    title: 'Physical products only',
                    desc: 'Wigs, extensions, oils, cosmetics & retail with WhatsApp inquiry shop. No booking setup.',
                  },
                  {
                    id: 'both' as OfferingsMode,
                    icon: Sparkles,
                    title: 'Both services & products',
                    desc: 'Full salon booking/queue plus an online beauty product shop on the same website.',
                  },
                ]
              ).map((opt) => {
                const Icon = opt.icon;
                const active = offerings === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOfferings(opt.id)}
                    className={`text-left p-5 rounded-xl border transition-all cursor-pointer flex flex-col gap-3 ${
                      active
                        ? 'border-[#006e51] bg-[#ecfdf5]/60 ring-2 ring-[#006e51]/15'
                        : 'border-slate-200 hover:border-slate-400 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="w-10 h-10 rounded-xl bg-slate-100 text-[#0b1526] flex items-center justify-center">
                        <Icon className="w-5 h-5" />
                      </span>
                      {active && <Check className="w-4 h-4 text-[#006e51]" />}
                    </div>
                    <div>
                      <p className="font-display text-sm font-bold text-[#0b1526]">{opt.title}</p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">{opt.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep3Next}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4 — STOREFRONT TEMPLATE SELECTION */}
        {step === 4 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Pick your storefront design</h3>
              <p className="text-sm text-slate-500 mt-1">
                Every template connects to your real business info, services, products, gallery, and staff. You can switch designs anytime without losing any data.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[540px] overflow-y-auto pr-1">
              {WEBSITE_TEMPLATES.filter((t) => Boolean(t.previewImage)).map((vt) => {
                const selected = websiteTemplateId === vt.id;
                return (
                  <div
                    key={vt.id}
                    className={`rounded-xl border overflow-hidden flex flex-col transition-all ${
                      selected
                        ? 'border-[#006e51] ring-2 ring-[#006e51]/20 bg-[#ecfdf5]/30'
                        : 'border-slate-200 bg-white hover:border-slate-400'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setWebsiteTemplateId(vt.id)}
                      className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 cursor-pointer text-left"
                    >
                      <img
                        src={vt.previewImage}
                        alt={`${vt.name} template preview`}
                        className="w-full h-full object-cover object-top"
                      />
                      {selected && (
                        <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#006e51] text-white text-[10px] font-bold">
                          Selected
                        </span>
                      )}
                      <span
                        className={`absolute bottom-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          vt.themeMode === 'dark' ? 'bg-black/80 text-white' : 'bg-white/95 text-slate-800'
                        }`}
                      >
                        {vt.themeMode}
                      </span>
                    </button>
                    <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold text-[#0b1526] truncate">
                            {vt.name}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {[vt.bgColor, vt.accentColor].map((hex, idx) => (
                              <span
                                key={`${vt.id}-${idx}`}
                                className="w-3 h-3 rounded-full border border-slate-300"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        <p className="text-[11px] font-medium text-[#006e51] mt-0.5">{vt.bestForLabel}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setWebsiteTemplateId(vt.id)}
                          className={`flex-1 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                            selected
                              ? 'bg-[#006e51] text-white'
                              : 'bg-[#0b1526] text-white hover:bg-slate-800'
                          }`}
                        >
                          {selected ? 'Selected' : 'Use template'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewTemplateId(vt.id)}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Preview
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {offersServices && (
              <div className="pt-5 border-t border-slate-200 space-y-3">
                <h4 className="font-display text-sm font-bold text-[#0b1526]">Starting workflow preset</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {BUSINESS_TEMPLATES.map((tpl) => {
                    const active = templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setTemplateId(tpl.id)}
                        className={`text-left p-3.5 rounded-xl border cursor-pointer transition-colors ${
                          active
                            ? 'border-[#006e51] bg-[#ecfdf5]/50'
                            : 'border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#0b1526]">{tpl.name}</span>
                          {tpl.category === category && (
                            <span className="text-[11px] font-semibold text-[#006e51]">Recommended</span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{tpl.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep4Next}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Applying...' : 'Use design & continue'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 5 — PROFILE, RWANDA LOCATION & HOURS */}
        {step === 5 && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Business profile &amp; location</h3>
              <p className="text-sm text-slate-500 mt-1">
                Customers see these details on your storefront, Google search preview, and WhatsApp links.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block md:col-span-2">
                <span className="text-xs font-bold text-slate-700">
                  {isIndependent ? 'Brand or artist name *' : 'Business name *'}
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isIndependent ? 'e.g. Grace Makeup Studio' : 'e.g. Kigali Fresh Cuts'}
                  className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                />
              </label>

              <label className="block md:col-span-2">
                <span className="text-xs font-bold text-slate-700">Business description</span>
                <textarea
                  rows={2}
                  maxLength={600}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Tell customers what makes your salon, studio, or shop special."
                  className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">Phone number *</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+250 788 123 456"
                  className="mt-1 w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">WhatsApp number (for bookings &amp; shop inquiries)</span>
                <input
                  type="tel"
                  value={whatsappPhone}
                  onChange={(e) => setWhatsappPhone(e.target.value)}
                  placeholder="+250 788 123 456"
                  className="mt-1 w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">Email (optional)</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="hello@mybusiness.rw"
                  className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                />
              </label>
              {!isIndependent && (
                <label className="block">
                  <span className="text-xs font-bold text-slate-700">Primary branch name</span>
                  <input
                    type="text"
                    value={branchName}
                    onChange={(e) => setBranchName(e.target.value)}
                    placeholder="e.g. Kimironko Branch"
                    className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                  />
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <ImagePickerField
                label="Business logo"
                value={logoUrl}
                onChange={setLogoUrl}
                preset="logo"
                aspect="square"
                compact
                hint="Square logo shown in header, cards & QR page."
              />
              <ImagePickerField
                label="Storefront cover image"
                value={coverImageUrl}
                onChange={setCoverImageUrl}
                preset="cover"
                aspect="wide"
                compact
                hint="Hero photo welcoming visitors to your website."
              />
            </div>

            {/* Rwanda administrative location */}
            <div className="pt-4 border-t border-slate-200 space-y-3">
              <h4 className="font-display text-sm font-bold text-[#0b1526]">Location (Rwanda)</h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Province</span>
                  <select
                    value={province}
                    onChange={(e) => {
                      const nextP = e.target.value;
                      setProvince(nextP);
                      const pObj = RWANDA_GEO_HIERARCHY.find((p) => p.name === nextP);
                      if (pObj?.districts[0]) {
                        setDistrict(pObj.districts[0].name);
                        setSector('');
                      }
                    }}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {RWANDA_GEO_HIERARCHY.map((p) => (
                      <option key={p.name} value={p.name}>{p.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">District</span>
                  <select
                    value={districtObj.name}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      setSector('');
                    }}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {provinceObj.districts.map((d) => (
                      <option key={d.name} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Sector</span>
                  <select
                    value={sector}
                    onChange={(e) => setSector(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Select sector</option>
                    {districtObj.sectors.map((sec) => (
                      <option key={sec} value={sec}>{sec}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Cell (optional)</span>
                  <input
                    type="text"
                    value={cell}
                    onChange={(e) => setCell(e.target.value)}
                    placeholder="e.g. Bibare"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Village (optional)</span>
                  <input
                    type="text"
                    value={village}
                    onChange={(e) => setVillage(e.target.value)}
                    placeholder="e.g. Nyagatovu"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Landmark (optional)</span>
                  <input
                    type="text"
                    value={landmark}
                    onChange={(e) => setLandmark(e.target.value)}
                    placeholder="Near Kimironko Market"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block sm:col-span-3">
                  <span className="text-xs font-medium text-slate-700">Street / building address</span>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="KG 11 Ave, Building / Floor"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
              </div>
            </div>

            {isMultiBranch && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <p className="text-xs font-bold text-[#0b1526]">Add a second branch now (optional)</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={extraBranchName}
                    onChange={(e) => setExtraBranchName(e.target.value)}
                    placeholder="Branch name (e.g. Nyamirambo)"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    value={extraBranchDistrict}
                    onChange={(e) => setExtraBranchDistrict(e.target.value)}
                    placeholder="District"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    value={extraBranchAddress}
                    onChange={(e) => setExtraBranchAddress(e.target.value)}
                    placeholder="Address"
                    className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </div>
              </div>
            )}

            {/* Operating days & hours */}
            <div className="pt-4 border-t border-slate-200 space-y-2.5">
              <h4 className="font-display text-sm font-bold text-[#0b1526]">Operating hours</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {DAY_LABELS.map(({ key, label }) => {
                  const day = weeklyHours[key];
                  return (
                    <div key={key} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs">
                      <label className="flex items-center gap-2 font-semibold text-slate-700 cursor-pointer min-w-[100px]">
                        <input
                          type="checkbox"
                          checked={!day.closed}
                          onChange={(e) =>
                            setWeeklyHours((prev) => ({
                              ...prev,
                              [key]: { ...prev[key], closed: !e.target.checked },
                            }))
                          }
                          className="accent-[#006e51]"
                        />
                        {label}
                      </label>
                      {day.closed ? (
                        <span className="text-slate-400">Closed</span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="time"
                            value={day.open}
                            onChange={(e) =>
                              setWeeklyHours((prev) => ({
                                ...prev,
                                [key]: { ...prev[key], open: e.target.value },
                              }))
                            }
                            className="px-1.5 py-1 border border-slate-300 rounded"
                          />
                          <span>–</span>
                          <input
                            type="time"
                            value={day.close}
                            onChange={(e) =>
                              setWeeklyHours((prev) => ({
                                ...prev,
                                [key]: { ...prev[key], close: e.target.value },
                              }))
                            }
                            className="px-1.5 py-1 border border-slate-300 rounded"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(4)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep5SaveProfile}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save profile & continue'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 6 — SERVICES CONFIGURATION */}
        {step === 6 && existingBusiness && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Services, Prices &amp; Gallery</h3>
              <p className="text-sm text-slate-500 mt-1">
                Fast setup: upload your real salon photos once, then reuse them on any service with clear RWF prices and simple descriptions.
              </p>
            </div>

            {/* Express Gallery Upload */}
            <div className="p-4 rounded-xl bg-[#ecfdf5]/45 border border-[#a7f3d0] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ImagePlus className="w-4 h-4 text-[#006e51]" />
                  <p className="text-xs font-extrabold text-[#0b1526]">
                    Salon Gallery ({galleryItems.length} photo{galleryItems.length === 1 ? '' : 's'})
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full">
                  <Crown className="w-3 h-3" />
                  <Film className="w-3 h-3" />
                  Short videos (Premium) in Gallery
                </span>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#006e51] text-white text-xs font-bold hover:opacity-90 transition-opacity ${galleryUploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'}`}>
                  {galleryUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                  <span>{galleryUploading ? 'Uploading…' : 'Upload gallery photos (up to 12)'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files;
                      void handleQuickGalleryUpload(files).finally(() => {
                        e.target.value = '';
                      });
                    }}
                  />
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={galleryConsent}
                    onChange={(e) => setGalleryConsent(e.target.checked)}
                    className="accent-[#006e51]"
                  />
                  <span>Customer permission confirmed (show publicly on storefront)</span>
                </label>
              </div>
              {galleryItems.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {galleryItems.slice(0, 16).map((g) => (
                    <div key={g.id} className="w-14 h-14 rounded-lg overflow-hidden border border-white shadow-xs shrink-0 bg-slate-100">
                      <img src={g.imageUrl} alt={g.title || 'Salon work'} className="w-full h-full object-cover" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {services.length === 0 && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-bold text-[#0b1526] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={seedStarters}
                    onChange={(e) => setSeedStarters(e.target.checked)}
                    className="w-4 h-4 accent-[#006e51]"
                  />
                  Import recommended starter services (edit prices, descriptions, or attach gallery photos)
                </label>
                {seedStarters && (
                  <div className="space-y-2.5">
                    {starterServices.map((s) => {
                      const isPicking = pickingStarterPhotoId === s.id;
                      return (
                        <div key={s.id} className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-2">
                          <div className="grid grid-cols-12 gap-2 items-center">
                            <button
                              type="button"
                              onClick={() => setPickingStarterPhotoId(isPicking ? null : s.id)}
                              title="Pick a photo from your gallery"
                              className="col-span-2 sm:col-span-1 h-9 rounded-lg border border-dashed border-slate-300 bg-slate-50 overflow-hidden flex items-center justify-center text-slate-400 hover:border-[#006e51] hover:text-[#006e51] cursor-pointer"
                            >
                              {s.imageUrl ? (
                                <img src={s.imageUrl} alt={s.name} className="w-full h-full object-cover" />
                              ) : (
                                <ImagePlus className="w-4 h-4" />
                              )}
                            </button>
                            <input
                              type="text"
                              value={s.name}
                              onChange={(e) =>
                                setStarterServices((prev) =>
                                  prev.map((row) => (row.id === s.id ? { ...row, name: e.target.value } : row)),
                                )
                              }
                              className="col-span-5 sm:col-span-4 px-2.5 py-1.5 text-xs font-medium border border-slate-200 rounded-lg"
                              placeholder="Service name"
                            />
                            <input
                              type="number"
                              min={5}
                              value={s.durationMinutes}
                              onChange={(e) =>
                                setStarterServices((prev) =>
                                  prev.map((row) =>
                                    row.id === s.id ? { ...row, durationMinutes: Number(e.target.value) || 30 } : row,
                                  ),
                                )
                              }
                              className="col-span-2 px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-lg"
                              aria-label="Duration minutes"
                            />
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={s.priceRwf}
                              onChange={(e) =>
                                setStarterServices((prev) =>
                                  prev.map((row) =>
                                    row.id === s.id ? { ...row, priceRwf: Number(e.target.value) || 0 } : row,
                                  ),
                                )
                              }
                              className="col-span-2 sm:col-span-4 px-2 py-1.5 text-xs font-mono border border-slate-200 rounded-lg"
                              aria-label="Price RWF"
                            />
                            <button
                              type="button"
                              onClick={() => setStarterServices((prev) => prev.filter((row) => row.id !== s.id))}
                              className="col-span-1 p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer flex justify-center"
                              aria-label="Remove starter service"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          <input
                            type="text"
                            maxLength={240}
                            value={s.description}
                            onChange={(e) =>
                              setStarterServices((prev) =>
                                prev.map((row) => (row.id === s.id ? { ...row, description: e.target.value } : row)),
                              )
                            }
                            placeholder="Simple description shown to customers (optional)"
                            className="w-full px-2.5 py-1.5 text-[11px] border border-slate-200 rounded-lg bg-slate-50/60"
                          />
                          {isPicking && (
                            <div className="pt-1 flex flex-wrap items-center gap-2">
                              {galleryItems.length === 0 ? (
                                <span className="text-[11px] text-slate-500">
                                  Upload gallery photos above to reuse them here in one click.
                                </span>
                              ) : (
                                <>
                                  <span className="text-[11px] font-semibold text-slate-600">Pick photo:</span>
                                  {galleryItems.slice(0, 12).map((g) => (
                                    <button
                                      key={g.id}
                                      type="button"
                                      onClick={() => {
                                        setStarterServices((prev) =>
                                          prev.map((row) => (row.id === s.id ? { ...row, imageUrl: g.imageUrl } : row)),
                                        );
                                        setPickingStarterPhotoId(null);
                                      }}
                                      className={`w-10 h-10 rounded-lg overflow-hidden border-2 cursor-pointer ${
                                        s.imageUrl === g.imageUrl ? 'border-[#006e51]' : 'border-slate-200 hover:border-[#006e51]'
                                      }`}
                                    >
                                      <img src={g.imageUrl} alt="Gallery" className="w-full h-full object-cover" />
                                    </button>
                                  ))}
                                  {s.imageUrl && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setStarterServices((prev) =>
                                          prev.map((row) => (row.id === s.id ? { ...row, imageUrl: '' } : row)),
                                        );
                                        setPickingStarterPhotoId(null);
                                      }}
                                      className="text-[11px] text-rose-600 hover:underline cursor-pointer"
                                    >
                                      Clear
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Inline add service */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Add a service</p>
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                <label className="sm:col-span-2 block">
                  <span className="text-xs font-medium text-slate-700">Name *</span>
                  <input
                    type="text"
                    value={svcName}
                    onChange={(e) => setSvcName(e.target.value)}
                    placeholder="e.g. Classic Skin Fade"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Category</span>
                  <input
                    type="text"
                    value={svcCategory}
                    onChange={(e) => setSvcCategory(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Minutes</span>
                  <input
                    type="number"
                    min={5}
                    value={svcDuration}
                    onChange={(e) => setSvcDuration(Number(e.target.value) || 30)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Price (RWF)</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={svcPrice}
                    onChange={(e) => setSvcPrice(Number(e.target.value) || 0)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleAddInlineService}
                  className="h-10 px-3 rounded-lg bg-[#006e51] text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <input
                  type="text"
                  value={svcDesc}
                  onChange={(e) => setSvcDesc(e.target.value)}
                  placeholder="Simple service description shown to customers"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <ImagePickerField
                  label="Service photo (optional)"
                  value={svcImageUrl}
                  onChange={setSvcImageUrl}
                  preset="service"
                  aspect="square"
                  compact
                />
              </div>
              {galleryItems.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-slate-600 block">
                    Or click a photo from your Gallery
                  </span>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {galleryItems.slice(0, 14).map((g) => {
                      const selected = svcImageUrl === g.imageUrl;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => setSvcImageUrl(g.imageUrl)}
                          className={`relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer ${
                            selected ? 'border-[#006e51] ring-2 ring-[#006e51]/25' : 'border-slate-200 hover:border-slate-400'
                          }`}
                        >
                          <img src={g.imageUrl} alt="Gallery" className="w-full h-full object-cover" />
                          {selected && (
                            <span className="absolute inset-0 bg-[#006e51]/35 flex items-center justify-center text-white">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {services.length > 0 && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-600">Saved services ({services.length})</p>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {services.map((svc) => (
                    <div key={svc.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm bg-white">
                      <div>
                        <p className="font-semibold text-[#0b1526]">{svc.name}</p>
                        <p className="text-xs text-slate-500">
                          {svc.category} · {svc.durationMinutes} min · {formatRwf(svc.priceRwf)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateService(user, existingBusiness.id, svc, {
                            status: svc.status === 'active' ? 'inactive' : 'active',
                          });
                          await onRefresh(existingBusiness.id);
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                          svc.status === 'active'
                            ? 'bg-[#ecfdf5] text-[#006e51]'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {svc.status === 'active' ? 'Active' : 'Hidden'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(prevStepNum)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep6Next}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save services & continue'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 7 — PRODUCTS & WHATSAPP SHOP */}
        {step === 7 && existingBusiness && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Add products to your Shop</h3>
              <p className="text-sm text-slate-500 mt-1">
                Customers browse your products on your public website and tap WhatsApp to ask the price or request an item. Inquiries open WhatsApp pre-filled — they are never treated as paid orders automatically.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end">
                <label className="sm:col-span-2 block">
                  <span className="text-xs font-medium text-slate-700">Product name *</span>
                  <input
                    type="text"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g. Brazilian Body Wave Wig"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Category</span>
                  <input
                    type="text"
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className={`block ${prodAskWhatsApp ? 'opacity-60' : ''}`}>
                  <span className="text-xs font-medium text-slate-700">
                    {prodAskWhatsApp ? 'Price (hidden)' : 'Price (RWF)'}
                  </span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={prodPrice}
                    onChange={(e) => setProdPrice(Number(e.target.value) || 0)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Stock qty</span>
                  <input
                    type="number"
                    min={0}
                    value={prodStock}
                    onChange={(e) => setProdStock(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleAddInlineProduct}
                  className="h-10 px-3 rounded-lg bg-[#006e51] text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={prodComparePrice}
                  onChange={(e) => setProdComparePrice(e.target.value)}
                  placeholder="Previous price (for SALE badge)"
                  className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  maxLength={40}
                  value={prodVariantLabel}
                  onChange={(e) => setProdVariantLabel(e.target.value)}
                  placeholder="Option label (e.g. Select Size)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  value={prodVariantsInput}
                  onChange={(e) => setProdVariantsInput(e.target.value)}
                  placeholder='Options: 14", 16", 18" or S, M, L'
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#006e51] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prodAskWhatsApp}
                  onChange={(e) => setProdAskWhatsApp(e.target.checked)}
                  className="w-4 h-4 accent-[#006e51]"
                />
                <MessageCircle className="w-3.5 h-3.5" />
                Ask price on WhatsApp (hide fixed price on storefront)
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
                <input
                  type="text"
                  maxLength={300}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Product description (optional)"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <ImagePickerField
                  label="Product photo"
                  value={prodImageUrl}
                  onChange={setProdImageUrl}
                  preset="product"
                  aspect="square"
                  compact
                />
              </div>
            </div>

            {productsLoading ? (
              <p className="text-xs text-slate-500">Loading products...</p>
            ) : products.length > 0 ? (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {products.map((p) => {
                  const testWa = buildWhatsAppUrl(
                    existingBusiness.whatsappPhone || existingBusiness.phone,
                    `Hello ${existingBusiness.name}, I would like to ask about "${p.name}".`,
                  );
                  return (
                    <div key={p.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm bg-white">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0b1526] truncate">{p.name}</p>
                        <p className="text-xs text-slate-500">
                          {p.category} · {p.askPriceOnWhatsApp ? 'Ask on WhatsApp' : formatRwf(p.priceRwf)}
                          {p.variants?.length ? ` · ${p.variants.length} options` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {testWa && (
                          <a
                            href={testWa}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-[#ecfdf5] text-[#006e51] text-[11px] font-bold inline-flex items-center gap-1"
                          >
                            <MessageCircle className="w-3 h-3" /> Test
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            await updateProduct(user, existingBusiness.id, p, {
                              status: p.status === 'active' ? 'archived' : 'active',
                            });
                            setProducts(await loadProducts(existingBusiness.id));
                          }}
                          className="text-xs text-slate-500 hover:text-slate-900 cursor-pointer"
                        >
                          {p.status === 'active' ? 'Hide' : 'Show'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                You can skip adding products now and manage your full catalog anytime inside <strong>Products &amp; Stock</strong>.
              </p>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(prevStepNum)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep7Next}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 8 — TEAM & STAFF */}
        {step === 8 && existingBusiness && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Add your team</h3>
              <p className="text-sm text-slate-500 mt-1">
                Add barbers, stylists, receptionists, or managers. You can invite them to their own role workspaces anytime in Staff &amp; Team.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <label className="block sm:col-span-1">
                  <span className="text-xs font-medium text-slate-700">Full name *</span>
                  <input
                    type="text"
                    value={newStaffName}
                    onChange={(e) => setNewStaffName(e.target.value)}
                    placeholder="Eric Habimana"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Phone</span>
                  <input
                    type="tel"
                    value={newStaffPhone}
                    onChange={(e) => setNewStaffPhone(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Role</span>
                  <select
                    value={newStaffRole}
                    onChange={(e) => setNewStaffRole(e.target.value as BusinessRole)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="staff">Barber / Stylist</option>
                    <option value="receptionist">Receptionist</option>
                    <option value="branch_manager">Branch manager</option>
                    <option value="business_manager">Manager</option>
                    <option value="accountant">Accountant</option>
                  </select>
                </label>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleAddInlineStaff}
                  className="h-10 px-3 rounded-lg bg-[#006e51] text-white text-xs font-bold inline-flex items-center justify-center gap-1 hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" /> Add
                </button>
              </div>
              <ImagePickerField
                label="Professional photo (optional)"
                value={newStaffPhotoUrl}
                onChange={setNewStaffPhotoUrl}
                preset="staff"
                aspect="logo"
                compact
                hint="Shown on your storefront team page & booking cards"
              />
            </div>

            {members.length > 0 && (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {members.map((m) => {
                  const initials =
                    m.name
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((w) => w[0]?.toUpperCase() ?? '')
                      .join('') || 'ST';
                  const isBusy = uploadingMemberPhotoId === m.id;
                  return (
                    <div key={m.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm bg-white">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-full overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                          {m.photoUrl ? (
                            <img
                              src={m.photoUrl}
                              alt={m.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <span className="text-xs font-bold text-slate-600">{initials}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0b1526] truncate">{m.name}</p>
                          <p className="text-xs text-slate-500 capitalize">
                            {m.role.replace('_', ' ')}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-xs font-mono text-slate-400 hidden sm:inline">{m.phone}</span>
                        <label
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:border-[#006e51] hover:text-[#006e51] transition-colors ${
                            isBusy ? 'opacity-60 pointer-events-none' : 'cursor-pointer'
                          }`}
                        >
                          {isBusy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Camera className="w-3.5 h-3.5" />
                          )}
                          <span>{m.photoUrl ? 'Change photo' : 'Add photo'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              void handleMemberPhotoUpload(m, file);
                            }}
                          />
                        </label>
                        {m.photoUrl && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleMemberPhotoRemove(m)}
                            title={`Remove photo for ${m.name}`}
                            aria-label={`Remove photo for ${m.name}`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(prevStepNum)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep8Next}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 cursor-pointer"
              >
                Continue <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 9 — OPERATIONS & BOOKING */}
        {step === 9 && existingBusiness && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Booking &amp; queue rules</h3>
              <p className="text-sm text-slate-500 mt-1">
                Control online appointments, walk-ins, notice windows, and customer notifications.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Appointment mode</span>
                <select
                  value={config.appointments.mode}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      appointments: { ...prev.appointments, mode: e.target.value as AppointmentMode },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="hybrid">Appointments &amp; walk-ins together</option>
                  <option value="appointments_only">Appointments only</option>
                  <option value="disabled">Walk-ins / direct contact only (no online booking)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">Walk-in queue</span>
                <select
                  value={config.queue.enabled ? config.queue.organization : 'off'}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      queue:
                        e.target.value === 'off'
                          ? { ...prev.queue, enabled: false }
                          : {
                              ...prev.queue,
                              enabled: true,
                              organization: e.target.value as typeof prev.queue.organization,
                            },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="shared">Shared queue</option>
                  <option value="per_staff">Per barber / stylist</option>
                  <option value="per_service">Per service</option>
                  <option value="off">Walk-in queue disabled</option>
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Booking slot interval (minutes)</span>
                <input
                  type="number"
                  min={10}
                  max={120}
                  step={5}
                  value={config.appointments.slotIntervalMinutes}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      appointments: {
                        ...prev.appointments,
                        slotIntervalMinutes: Math.max(10, Number(e.target.value) || 30),
                      },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Advance booking limit (days)</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={config.appointments.maxAdvanceDays}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      appointments: {
                        ...prev.appointments,
                        maxAdvanceDays: Math.max(1, Number(e.target.value) || 30),
                      },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Cancellation notice (hours)</span>
                <input
                  type="number"
                  min={0}
                  max={168}
                  value={config.appointments.cancellationHours}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      appointments: {
                        ...prev.appointments,
                        cancellationHours: Math.max(0, Number(e.target.value) || 4),
                      },
                    }))
                  }
                  className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">Daily break window</span>
                <input
                  type="text"
                  value={config.operations.breakWindowLabel}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      operations: { ...prev.operations, breakWindowLabel: e.target.value },
                    }))
                  }
                  placeholder="13:00 - 13:45"
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </label>
            </div>

            {config.queue.enabled && (
              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700">Customer entry methods</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ENTRY_METHOD_META.map((em) => {
                    const active = config.entryMethods.includes(em.id);
                    return (
                      <button
                        key={em.id}
                        type="button"
                        onClick={() => toggleEntryMethod(em.id)}
                        className={`text-left p-3 rounded-xl border text-xs cursor-pointer ${
                          active ? 'border-[#006e51] bg-[#ecfdf5]/60 font-semibold text-[#006e51]' : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {em.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-4 text-xs font-semibold text-slate-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.appointments.confirmationRequired}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      appointments: { ...prev.appointments, confirmationRequired: e.target.checked },
                    }))
                  }
                  className="accent-[#006e51]"
                />
                Manual booking confirmation required
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.operations.notificationsWhatsapp}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      operations: { ...prev.operations, notificationsWhatsapp: e.target.checked },
                    }))
                  }
                  className="accent-[#006e51]"
                />
                WhatsApp updates enabled
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.operations.notificationsSms}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      operations: { ...prev.operations, notificationsSms: e.target.checked },
                    }))
                  }
                  className="accent-[#006e51]"
                />
                SMS reminders preference
              </label>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(prevStepNum)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep9SaveOps}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save operations & continue'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 10 — STOREFRONT CUSTOMIZATION */}
        {step === 10 && existingBusiness && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Customize your storefront</h3>
              <p className="text-sm text-slate-500 mt-1">
                Fine-tune your public link, brand color, social links, and visible sections. You can edit full page sections anytime in Website Editor.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Public storefront link slug</span>
                <div className="mt-1 flex items-center rounded-xl border border-slate-300 overflow-hidden">
                  <span className="px-3 py-2.5 bg-slate-50 text-xs font-mono text-slate-500 border-r border-slate-200">/shops/</span>
                  <input
                    type="text"
                    value={storefrontSlug}
                    onChange={(e) => setStorefrontSlug(e.target.value)}
                    className="flex-1 px-3 py-2.5 text-sm font-mono outline-none"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-bold text-slate-700">Accent brand color</span>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="w-11 h-10 rounded-lg border border-slate-300 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={brandColor}
                    onChange={(e) => setBrandColor(e.target.value)}
                    className="flex-1 px-3 py-2.5 text-sm font-mono border border-slate-300 rounded-xl"
                  />
                </div>
              </label>

              <label className="block md:col-span-2">
                <span className="text-xs font-bold text-slate-700">Footer tagline</span>
                <input
                  type="text"
                  maxLength={140}
                  value={footerTagline}
                  onChange={(e) => setFooterTagline(e.target.value)}
                  placeholder="Modern grooming & beauty in Kigali"
                  className="mt-1 w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-xl"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-700">Instagram URL</span>
                <input type="text" value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="https://instagram.com/..." className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-700">TikTok URL</span>
                <input type="text" value={tiktokUrl} onChange={(e) => setTiktokUrl(e.target.value)} placeholder="https://tiktok.com/@..." className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </label>
              <label className="block md:col-span-2">
                <span className="text-xs font-medium text-slate-700">Facebook URL</span>
                <input type="text" value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} placeholder="https://facebook.com/..." className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </label>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-200">
              <p className="text-xs font-bold text-slate-700">Visible storefront sections</p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-semibold text-slate-700">
                {(
                  [
                    ['showPricesPublicly', 'Show prices'],
                    ['showProductsPublicly', 'Shop / Products'],
                    ['showGalleryPublicly', 'Gallery'],
                    ['showStaffPublicly', 'Team / Staff'],
                    ['showReviewsPublicly', 'Reviews'],
                    ['showOffersPublicly', 'Promotions'],
                  ] as Array<[keyof StorefrontSettings, string]>
                ).map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(sfSettings[key])}
                      onChange={(e) => setSfSettings((prev) => ({ ...prev, [key]: e.target.checked }))}
                      className="accent-[#006e51]"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(prevStepNum)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep10Customize}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save & continue'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 11 — PAYMENT CONFIGURATION */}
        {step === 11 && existingBusiness && (
          <div className="space-y-6">
            <div>
              <h3 className="font-display text-xl font-bold text-[#0b1526]">Accepted payment methods</h3>
              <p className="text-sm text-slate-500 mt-1">
                Payments in SokoStyle are currently recorded and verified manually by your team (no automatic card/MoMo charging gateway is claimed here).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {PAYMENT_METHOD_META.map((pm) => {
                const active = (config.operations.paymentMethods ?? []).includes(pm.id);
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => togglePaymentMethod(pm.id)}
                    className={`text-left p-4 rounded-xl border cursor-pointer transition-colors ${
                      active
                        ? 'border-[#006e51] bg-[#ecfdf5]/60'
                        : 'border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-[#0b1526]">{pm.label}</span>
                      {active && <Check className="w-4 h-4 text-[#006e51]" />}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-1">Manual verification / recorded in ledger</p>
                  </button>
                );
              })}
            </div>

            {offersServices && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-bold text-[#0b1526] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.appointments.depositRequired}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        appointments: { ...prev.appointments, depositRequired: e.target.checked },
                      }))
                    }
                    className="accent-[#006e51]"
                  />
                  Request booking deposit before confirming appointments (optional)
                </label>
                {config.appointments.depositRequired && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">Deposit %</span>
                      <input
                        type="number"
                        min={5}
                        max={100}
                        value={config.appointments.depositPercent}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            appointments: { ...prev.appointments, depositPercent: Math.min(100, Math.max(5, Number(e.target.value) || 20)) },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">MoMo / Airtel number shown to customers</span>
                      <input
                        type="tel"
                        value={config.appointments.depositMomoNumber || ''}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            appointments: { ...prev.appointments, depositMomoNumber: e.target.value },
                          }))
                        }
                        placeholder="+250 788 123 456"
                        className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button type="button" onClick={() => setStep(10)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
              <button
                type="button"
                onClick={handleStep11Payments}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Review & publish'} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 12 — PREVIEW & PUBLICATION */}
        {step === 12 && existingBusiness && (
          <div className="space-y-6">
            {publishedLive ? (
              <div className="text-center space-y-5 py-4">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ecfdf5] text-[#006e51] flex items-center justify-center">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="font-display text-2xl font-extrabold text-[#0b1526]">
                    {existingBusiness.name} is live!
                  </h3>
                  <p className="text-sm text-slate-600 mt-1">
                    Share your storefront link or print your QR code so customers can discover, book, or message you on WhatsApp.
                  </p>
                </div>

                <div className="inline-flex flex-col items-center gap-3 p-5 rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <QRCodeSVG value={liveUrl} size={160} includeMargin />
                  <p className="text-xs font-mono text-slate-600 flex items-center gap-1.5">
                    <QrCode className="w-3.5 h-3.5 text-[#006e51]" />
                    {liveUrl}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <a
                    href={liveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-5 py-2.5 rounded-xl bg-[#006e51] text-white text-sm font-bold inline-flex items-center gap-2 hover:opacity-90"
                  >
                    <ExternalLink className="w-4 h-4" /> Open live storefront
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#0b1526] inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
                  >
                    {copiedUrl ? <Check className="w-4 h-4 text-[#006e51]" /> : <Copy className="w-4 h-4" />}
                    {copiedUrl ? 'Copied!' : 'Copy link'}
                  </button>
                  <button
                    type="button"
                    onClick={handleShareUrl}
                    className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-[#0b1526] inline-flex items-center gap-1.5 hover:bg-slate-50 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4" /> Share
                  </button>
                  <button
                    type="button"
                    onClick={onComplete}
                    className="px-5 py-2.5 rounded-xl bg-[#0b1526] text-white text-sm font-bold inline-flex items-center gap-1.5 hover:bg-slate-800 cursor-pointer"
                  >
                    Go to dashboard <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <h3 className="font-display text-xl font-bold text-[#0b1526]">Preview &amp; publish your storefront</h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Review your setup below. You can still jump back to any step before going live.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Business</p>
                    <p className="font-bold text-[#0b1526] mt-0.5 truncate">{existingBusiness.name}</p>
                    <p className="text-xs text-slate-600 mt-0.5 capitalize">
                      {existingBusiness.businessSubcategory || existingBusiness.category.replace('_', ' ')}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Mode</p>
                    <p className="font-bold text-[#0b1526] mt-0.5 capitalize">
                      {(existingBusiness.offeringsMode || offerings).replace('_', ' ')}
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 capitalize">
                      {(existingBusiness.businessStructure || structure).replace('_', ' ')}
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Template</p>
                    <p className="font-bold text-[#0b1526] mt-0.5 truncate">
                      {getWebsiteTemplateById(existingBusiness.websiteConfig?.templateId || websiteTemplateId).name}
                    </p>
                    <button
                      type="button"
                      onClick={() => setPreviewTemplateId(existingBusiness.websiteConfig?.templateId || websiteTemplateId)}
                      className="text-xs font-semibold text-[#006e51] hover:underline mt-0.5 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" /> Preview design
                    </button>
                  </div>
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-xs text-slate-500">Catalog &amp; Team</p>
                    <p className="font-bold text-[#0b1526] mt-0.5 tabular-nums">
                      {services.length} services · {products.length} products
                    </p>
                    <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                      {branches.length} branch(es) · {members.length} team
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-bold text-slate-700">
                    Readiness check ({blockingErrors.length} blocking · {validationIssues.length - blockingErrors.length} notes)
                  </p>
                  {validationIssues.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#ecfdf5] border border-[#a7f3d0] text-sm text-[#006e51] flex items-center gap-2">
                      <Check className="w-4 h-4 shrink-0" />
                      All checks passed! Your storefront is ready to publish.
                    </div>
                  ) : (
                    validationIssues.map((issue) => (
                      <div
                        key={issue.id}
                        className={`p-3 rounded-xl border text-xs ${
                          issue.severity === 'error'
                            ? 'bg-red-50 border-red-200 text-red-900'
                            : 'bg-amber-50 border-amber-200 text-amber-900'
                        }`}
                      >
                        <p className="font-bold">
                          {issue.severity === 'error' ? 'Blocking' : 'Tip'} · {issue.scopeName}
                        </p>
                        <p className="mt-0.5">{issue.message} {issue.actionHint}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
                  <button type="button" onClick={() => setStep(11)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0b1526] cursor-pointer">
                    <ArrowLeft className="w-4 h-4" /> Back
                  </button>
                  <button
                    type="button"
                    onClick={handlePublishFinal}
                    disabled={saving || blockingErrors.length > 0}
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#006e51] text-white text-sm font-extrabold hover:opacity-95 disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? 'Publishing...' : 'Publish storefront & go live'}
                    <CheckCircle2 className="w-4 h-4" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Live Storefront Template Preview Modal */}
      {previewTpl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={`${previewTpl.name} preview`}>
          <div className="fixed inset-0 bg-[#0b1526]/65 backdrop-blur-xs" onClick={() => setPreviewTemplateId(null)} />
          <div
            className="relative z-10 w-full max-w-2xl rounded-2xl overflow-hidden shadow-2xl border max-h-[90vh] flex flex-col"
            style={{ backgroundColor: previewTpl.bgColor, borderColor: previewTpl.themeMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)' }}
          >
            <div className="px-5 py-3 border-b flex items-center justify-between" style={{ borderColor: previewTpl.themeMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)' }}>
              <div>
                <p className="text-xs font-bold" style={{ color: previewTpl.accentColor }}>{previewTpl.name}</p>
                <p className="text-[11px]" style={{ color: previewTpl.mutedTextColor }}>Live preview with your business info</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplateId(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                style={{ color: previewTpl.primaryColor }}
                aria-label="Close preview"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1">
              {coverImageUrl || previewTpl.previewImage ? (
                <div className="h-44 w-full overflow-hidden">
                  <img
                    src={coverImageUrl || previewTpl.previewImage}
                    alt={previewTpl.name}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
              ) : null}
              <div className="p-6 space-y-4">
                <div className="space-y-1">
                  <h4 className={`${getFontClass(previewTpl.fontPairing)} text-2xl font-extrabold`} style={{ color: previewTpl.primaryColor }}>
                    {name.trim() || existingBusiness?.name || 'Your Business Name'}
                  </h4>
                  <p className="text-sm" style={{ color: previewTpl.mutedTextColor }}>
                    {description.trim() || existingBusiness?.description || previewTpl.tagline}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <span
                    className={`px-4 py-2 text-xs font-bold ${getButtonRadiusClass(previewTpl.buttonStyle)}`}
                    style={{ backgroundColor: previewTpl.accentColor, color: previewTpl.accentTextColor }}
                  >
                    {offersServices ? 'Book appointment' : 'Order on WhatsApp'}
                  </span>
                  {offersProducts && (
                    <span
                      className={`px-4 py-2 text-xs font-bold border ${getButtonRadiusClass(previewTpl.buttonStyle)}`}
                      style={{ borderColor: previewTpl.accentColor, color: previewTpl.primaryColor }}
                    >
                      Browse Shop
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                  {(offersServices ? (services.length ? services.slice(0, 2) : starterServices.slice(0, 2)) : []).map((s) => (
                    <div
                      key={s.name}
                      className="p-3 rounded-xl border"
                      style={{ backgroundColor: previewTpl.surfaceColor, borderColor: previewTpl.themeMode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)' }}
                    >
                      <p className="text-xs font-bold truncate" style={{ color: previewTpl.primaryColor }}>{s.name}</p>
                      <p className="text-xs font-extrabold mt-1" style={{ color: previewTpl.accentColor }}>
                        {formatRwf(s.priceRwf)}
                      </p>
                    </div>
                  ))}
                  {offersProducts &&
                    (products.length ? products.slice(0, 2) : [{ name: 'Featured Product', priceRwf: 25000 }]).map((p) => (
                      <div
                        key={p.name}
                        className="p-3 rounded-xl border"
                        style={{ backgroundColor: previewTpl.surfaceColor, borderColor: previewTpl.themeMode === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(15,23,42,0.08)' }}
                      >
                        <p className="text-xs font-bold truncate" style={{ color: previewTpl.primaryColor }}>{p.name}</p>
                        <p className="text-xs font-extrabold mt-1" style={{ color: previewTpl.accentColor }}>
                          {formatRwf(p.priceRwf)}
                        </p>
                      </div>
                    ))}
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t flex justify-end gap-2" style={{ borderColor: previewTpl.themeMode === 'dark' ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)' }}>
              <button
                type="button"
                onClick={() => {
                  setWebsiteTemplateId(previewTpl.id);
                  setPreviewTemplateId(null);
                }}
                className="px-4 py-2 rounded-lg text-xs font-bold cursor-pointer"
                style={{ backgroundColor: previewTpl.accentColor, color: previewTpl.accentTextColor }}
              >
                Select {previewTpl.name}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
