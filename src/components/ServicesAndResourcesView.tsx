import { useEffect, useState } from 'react';
import { Plus, Archive, Pencil, Check, X, ShoppingBag, Copy, ArrowUp, ArrowDown, MessageCircle } from 'lucide-react';
import type { User } from 'firebase/auth';
import { formatRwf } from '../data/templates';
import {
  DEFAULT_SERVICE_CATEGORIES,
  formatServicePrice,
  getPricingModelLabel,
} from '../data/websiteDefaults';
import {
  createProduct,
  createResource,
  createService,
  loadGalleryItems,
  loadProducts,
  updateBusinessIdentity,
  updateProduct,
  updateResourceStatus,
  updateService,
} from '../lib/firestoreService';
import { ImagePickerField } from './ImagePickerField';
import type {
  BranchRecord,
  BusinessRecord,
  GalleryItemRecord,
  ProductRecord,
  ResourceRecord,
  ResourceType,
  ServiceOption,
  ServicePricingModel,
  ServiceRecord,
  ServiceStatus,
} from '../types/sokostyle';

interface ServicesAndResourcesViewProps {
  user: User;
  business: BusinessRecord;
  branches: BranchRecord[];
  services: ServiceRecord[];
  resourcesByBranch: Record<string, ResourceRecord[]>;
  onRefresh: () => Promise<void>;
  initialTab?: 'services' | 'products' | 'resources';
}

export function ServicesAndResourcesView({
  user,
  business,
  branches,
  services,
  resourcesByBranch,
  onRefresh,
  initialTab,
}: ServicesAndResourcesViewProps) {
  const [tab, setTab] = useState<'services' | 'products' | 'resources'>(initialTab ?? 'services');
  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const serviceCategories =
    business.serviceCategories && business.serviceCategories.length > 0
      ? business.serviceCategories
      : DEFAULT_SERVICE_CATEGORIES[business.category] ?? ['General', 'Styling', 'Packages'];
  const [newSvcCat, setNewSvcCat] = useState('');

  // Add service form
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState(serviceCategories[0] ?? 'Styling');
  const [svcDescription, setSvcDescription] = useState('');
  const [svcImageUrl, setSvcImageUrl] = useState('');
  const [svcDuration, setSvcDuration] = useState(30);
  const [svcBuffer, setSvcBuffer] = useState(5);
  const [svcPrice, setSvcPrice] = useState(5000);
  const [svcPriceMax, setSvcPriceMax] = useState(0);
  const [svcPricingModel, setSvcPricingModel] = useState<ServicePricingModel>('fixed');
  const [svcStatus, setSvcStatus] = useState<ServiceStatus>('active');
  const [svcReqResource, setSvcReqResource] = useState(true);
  const [svcResType, setSvcResType] = useState<ResourceType>('chair');

  // Inline service editor
  const [editingService, setEditingService] = useState<ServiceRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editDuration, setEditDuration] = useState(30);
  const [editBuffer, setEditBuffer] = useState(5);
  const [editPrice, setEditPrice] = useState(0);
  const [editPriceMax, setEditPriceMax] = useState(0);
  const [editPricingModel, setEditPricingModel] = useState<ServicePricingModel>('fixed');
  const [editStatus, setEditStatus] = useState<ServiceStatus>('active');
  const [editPrepNote, setEditPrepNote] = useState('');
  const [editIsPackage, setEditIsPackage] = useState(false);
  const [editOptions, setEditOptions] = useState<ServiceOption[]>([]);
  const [editBranchIds, setEditBranchIds] = useState<string[]>([]);
  const [optGroup, setOptGroup] = useState('Add-on');
  const [optLabel, setOptLabel] = useState('');
  const [optPriceDelta, setOptPriceDelta] = useState(0);
  const [optDurDelta, setOptDurDelta] = useState(0);
  const [editReqResource, setEditReqResource] = useState(true);
  const [editResType, setEditResType] = useState<ResourceType>('chair');

  // Retail products shop state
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
  const [editingProduct, setEditingProduct] = useState<ProductRecord | null>(null);

  const resetProductForm = () => {
    setEditingProduct(null);
    setProdName('');
    setProdDesc('');
    setProdImageUrl('');
    setProdComparePrice('');
    setProdAskWhatsApp(false);
    setProdVariantLabel('');
    setProdVariantsInput('');
  };

  const [galleryPhotos, setGalleryPhotos] = useState<GalleryItemRecord[]>([]);

  useEffect(() => {
    let active = true;
    setProductsLoading(true);
    void loadProducts(business.id)
      .then((list) => {
        if (active) setProducts(list);
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setProductsLoading(false);
      });
    void loadGalleryItems(business.id)
      .then((list) => {
        if (active) {
          setGalleryPhotos(list.filter((g) => g.mediaType !== 'video' && Boolean(g.imageUrl)));
        }
      })
      .catch(() => {
        if (active) setGalleryPhotos([]);
      });
    return () => {
      active = false;
    };
  }, [business.id]);

  // Add resource form
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id ?? '');
  const [resName, setResName] = useState('');
  const [resType, setResType] = useState<Exclude<ResourceType, 'none'>>('chair');
  const [resServiceIds, setResServiceIds] = useState<string[]>([]);

  const showToast = (msg: string) => {
    setNotice(msg);
    setError(null);
    window.setTimeout(() => setNotice(null), 3500);
  };

  const handleAddService = async () => {
    if (svcName.trim().length < 2) {
      setError('Enter a service name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createService(user, business.id, {
        name: svcName,
        category: svcCategory,
        ...(svcDescription.trim() ? { description: svcDescription.trim().slice(0, 300) } : {}),
        ...(svcImageUrl.trim() ? { imageUrl: svcImageUrl.trim().slice(0, 180000) } : {}),
        durationMinutes: svcDuration,
        bufferMinutes: svcBuffer,
        priceRwf: svcPrice,
        ...(svcPricingModel === 'range' && svcPriceMax > svcPrice ? { priceMaxRwf: svcPriceMax } : {}),
        pricingModel: svcPricingModel,
        status: svcStatus,
        sortOrder: services.length,
        requiresResource: svcReqResource,
        resourceType: svcReqResource ? svcResType : 'none',
      });
      setSvcName('');
      setSvcDescription('');
      setSvcImageUrl('');
      setSvcPriceMax(0);
      await onRefresh();
      showToast('Service added to shared business catalogue.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add service.');
    } finally {
      setSaving(false);
    }
  };

  const startEditService = (svc: ServiceRecord) => {
    setEditingService(svc);
    setEditName(svc.name);
    setEditCategory(svc.category);
    setEditDescription(svc.description ?? '');
    setEditImageUrl(svc.imageUrl ?? '');
    setEditDuration(svc.durationMinutes);
    setEditBuffer(svc.bufferMinutes);
    setEditPrice(svc.priceRwf);
    setEditPriceMax(svc.priceMaxRwf ?? 0);
    setEditPricingModel(svc.pricingModel ?? 'fixed');
    setEditStatus(svc.status);
    setEditPrepNote(svc.preparationNote ?? '');
    setEditIsPackage(Boolean(svc.isPackage));
    setEditOptions(svc.options ?? []);
    setEditBranchIds(svc.availableBranchIds ?? []);
    setEditReqResource(svc.requiresResource);
    setEditResType(svc.resourceType === 'none' ? 'chair' : svc.resourceType);
    setError(null);
  };

  const handleSaveEditService = async () => {
    if (!editingService) return;
    if (editName.trim().length < 2) {
      setError('Service name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateService(user, business.id, editingService, {
        name: editName.trim().slice(0, 100),
        category: (editCategory.trim() || 'Styling').slice(0, 60),
        description: editDescription.trim().slice(0, 400),
        imageUrl: editImageUrl.trim().slice(0, 180000),
        durationMinutes: Math.max(5, Math.min(600, Math.round(editDuration))),
        bufferMinutes: Math.max(0, Math.min(120, Math.round(editBuffer))),
        priceRwf: Math.max(0, Math.round(editPrice)),
        priceMaxRwf: editPricingModel === 'range' ? Math.max(editPrice, Math.round(editPriceMax)) : 0,
        pricingModel: editPricingModel,
        status: editStatus,
        preparationNote: editPrepNote.trim().slice(0, 300),
        isPackage: editIsPackage,
        options: editOptions.slice(0, 30),
        availableBranchIds: editBranchIds,
        requiresResource: editReqResource,
        resourceType: editReqResource ? editResType : 'none',
      });
      setEditingService(null);
      await onRefresh();
      showToast(`Saved changes to "${editName.trim()}". Historical bookings keep their original price.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save service.');
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicateService = async (svc: ServiceRecord) => {
    setSaving(true);
    try {
      await createService(user, business.id, {
        name: `${svc.name} (Copy)`.slice(0, 100),
        category: svc.category,
        description: svc.description,
        imageUrl: svc.imageUrl,
        durationMinutes: svc.durationMinutes,
        bufferMinutes: svc.bufferMinutes,
        priceRwf: svc.priceRwf,
        priceMaxRwf: svc.priceMaxRwf,
        pricingModel: svc.pricingModel,
        options: svc.options,
        preparationNote: svc.preparationNote,
        availableBranchIds: svc.availableBranchIds,
        isPackage: svc.isPackage,
        requiresResource: svc.requiresResource,
        resourceType: svc.resourceType,
        status: 'draft',
        sortOrder: services.length,
      });
      await onRefresh();
      showToast(`Duplicated "${svc.name}" as Draft.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to duplicate service.');
    } finally {
      setSaving(false);
    }
  };

  const handleMoveService = async (idx: number, dir: -1 | 1) => {
    const ordered = [...services].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= ordered.length) return;
    setSaving(true);
    try {
      await Promise.all([
        updateService(user, business.id, ordered[idx], { sortOrder: targetIdx }),
        updateService(user, business.id, ordered[targetIdx], { sortOrder: idx }),
      ]);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reorder services.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddServiceCategory = async () => {
    const clean = newSvcCat.trim().slice(0, 60);
    if (!clean || serviceCategories.includes(clean)) return;
    setSaving(true);
    try {
      await updateBusinessIdentity(
        user,
        business,
        { serviceCategories: [...serviceCategories, clean].slice(0, 30) },
        `Added service category "${clean}".`,
      );
      setNewSvcCat('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add category.');
    } finally {
      setSaving(false);
    }
  };

  const handleArchiveService = async (svc: ServiceRecord) => {
    setSaving(true);
    try {
      await updateService(user, business.id, svc, {
        status: svc.status === 'active' ? 'archived' : 'active',
      });
      await onRefresh();
      showToast(svc.status === 'active' ? `Archived "${svc.name}".` : `Restored "${svc.name}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update service.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddResource = async () => {
    if (!selectedBranchId || resName.trim().length < 2) {
      setError('Choose a branch and enter a resource name.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await createResource(user, business.id, selectedBranchId, {
        name: resName,
        resourceType: resType,
        compatibleServiceIds: resServiceIds,
      });
      setResName('');
      setResServiceIds([]);
      await onRefresh();
      showToast('Operational resource added.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add resource.');
    } finally {
      setSaving(false);
    }
  };

  const activeBranchId = selectedBranchId || branches[0]?.id || '';
  const branchResources = resourcesByBranch[activeBranchId] ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-neutral-500">Catalogue &amp; physical capacity</p>
          <h2 className="font-display text-2xl font-bold text-neutral-950 mt-0.5">
            Services &amp; Resources
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-200/70 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('services')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'services' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
            }`}
          >
            Services ({services.filter((s) => s.status === 'active').length})
          </button>
          <button
            type="button"
            onClick={() => setTab('products')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
              tab === 'products' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Products Shop ({products.filter((p) => p.status === 'active').length})
          </button>
          <button
            type="button"
            onClick={() => setTab('resources')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
              tab === 'resources' ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-600'
            }`}
          >
            Chairs &amp; Rooms
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-lg bg-teal-50 border border-teal-200 text-sm text-teal-900">
          {notice}
        </div>
      )}

      {tab === 'services' && (
        <div className="space-y-6">
          <div className="bg-white border border-neutral-200 rounded-xl p-6">
            <h3 className="font-display text-base font-semibold text-neutral-950 mb-4">
              Add shared service
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
              <label className="md:col-span-2 block">
                <span className="text-xs font-medium text-neutral-700">Service name *</span>
                <input
                  type="text"
                  value={svcName}
                  onChange={(e) => setSvcName(e.target.value)}
                  placeholder="e.g. Executive Fade"
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Category</span>
                <input
                  type="text"
                  value={svcCategory}
                  onChange={(e) => setSvcCategory(e.target.value)}
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Duration (m)</span>
                <input
                  type="number"
                  min={5}
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(Number(e.target.value) || 30)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Price (RWF)</span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(Number(e.target.value) || 0)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                />
              </label>
              <button
                type="button"
                onClick={handleAddService}
                disabled={saving}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add service
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-5 text-xs text-neutral-600">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={svcReqResource}
                  onChange={(e) => setSvcReqResource(e.target.checked)}
                />
                Requires workstation / room
              </label>
              {svcReqResource && (
                <select
                  value={svcResType}
                  onChange={(e) => setSvcResType(e.target.value as ResourceType)}
                  className="px-2.5 py-1 border border-neutral-300 rounded bg-white text-xs"
                >
                  <option value="chair">Chair</option>
                  <option value="station">Nail / Beauty station</option>
                  <option value="room">Treatment room</option>
                  <option value="equipment">Equipment</option>
                </select>
              )}
              <label className="inline-flex items-center gap-2">
                <span>Buffer (min):</span>
                <input
                  type="number"
                  min={0}
                  max={120}
                  value={svcBuffer}
                  onChange={(e) => setSvcBuffer(Number(e.target.value) || 0)}
                  className="w-16 px-2 py-1 font-mono tabular-nums border border-neutral-300 rounded"
                />
              </label>
              <span className="text-[11px] text-neutral-500">
                Calendar block: <strong className="font-mono text-neutral-800">{svcDuration + svcBuffer} min</strong>
              </span>
            </div>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Pricing model</span>
                <select
                  value={svcPricingModel}
                  onChange={(e) => setSvcPricingModel(e.target.value as ServicePricingModel)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="fixed">Fixed price</option>
                  <option value="starting_from">Starting from</option>
                  <option value="range">Price range (min–max)</option>
                  <option value="variable">Variable by options</option>
                  <option value="consultation">Consultation required</option>
                  <option value="custom_quote">Custom quotation</option>
                </select>
              </label>
              {svcPricingModel === 'range' && (
                <label className="block">
                  <span className="text-xs font-medium text-neutral-700">Max price (RWF)</span>
                  <input
                    type="number"
                    min={svcPrice}
                    step={500}
                    value={svcPriceMax}
                    onChange={(e) => setSvcPriceMax(Number(e.target.value) || 0)}
                    className="mt-1 w-full px-3 py-2 text-xs font-mono border border-neutral-300 rounded-lg"
                  />
                </label>
              )}
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Publication status</span>
                <select
                  value={svcStatus}
                  onChange={(e) => setSvcStatus(e.target.value as ServiceStatus)}
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="active">Active (Bookable &amp; Public)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="inactive">Inactive (Hidden)</option>
                  <option value="unavailable">Temporarily unavailable</option>
                </select>
              </label>
            </div>
            <div className="mt-3 space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Simple description (shown to customers)</span>
                <input
                  type="text"
                  maxLength={300}
                  value={svcDescription}
                  onChange={(e) => setSvcDescription(e.target.value)}
                  placeholder="e.g. Clean skin fade with hot towel & beard line-up"
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg bg-white"
                />
              </label>
              <ImagePickerField
                label="Service photo (optional)"
                value={svcImageUrl}
                onChange={setSvcImageUrl}
                preset="service"
                aspect="wide"
                compact
                hint="Upload a new photo or pick one from your salon gallery below."
              />
              {galleryPhotos.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-neutral-600 block">
                    Or reuse a photo from your Gallery
                  </span>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {galleryPhotos.slice(0, 16).map((g) => {
                      const selected = svcImageUrl === g.imageUrl;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setSvcImageUrl(g.imageUrl);
                            if (!svcDescription.trim() && g.caption?.trim()) {
                              setSvcDescription(g.caption.trim().slice(0, 300));
                            }
                          }}
                          title={g.title || g.category || 'Use gallery photo'}
                          className={`relative w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition-all cursor-pointer ${
                            selected
                              ? 'border-[#006e51] ring-2 ring-[#006e51]/25'
                              : 'border-neutral-200 hover:border-neutral-400'
                          }`}
                        >
                          <img src={g.imageUrl} alt={g.title || 'Gallery photo'} className="w-full h-full object-cover" />
                          {selected && (
                            <span className="absolute inset-0 bg-[#006e51]/35 flex items-center justify-center text-white">
                              <Check className="w-4 h-4" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-neutral-400 mr-1">Categories:</span>
              {serviceCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSvcCategory(cat)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                    svcCategory === cat
                      ? 'bg-[#ecfdf5] border-[#a7f3d0] text-[#006e51]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
              <div className="inline-flex items-center gap-1 ml-1">
                <input
                  type="text"
                  value={newSvcCat}
                  onChange={(e) => setNewSvcCat(e.target.value)}
                  placeholder="New category..."
                  className="w-28 px-2 py-0.5 text-[11px] border border-slate-200 rounded-md"
                />
                <button
                  type="button"
                  disabled={!newSvcCat.trim() || saving}
                  onClick={() => void handleAddServiceCategory()}
                  className="px-2 py-0.5 rounded-md bg-slate-900 text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                >
                  + Add
                </button>
              </div>
            </div>
          </div>

          {editingService && (
            <div className="bg-[#ecfdf5]/60 border border-[#a7f3d0] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0b1526]">
                    Edit Service — {editingService.name}
                  </h3>
                  <p className="text-[11px] text-slate-600">
                    Total slot block time: <strong className="font-mono">{editDuration + editBuffer} min</strong> ({editDuration}m service + {editBuffer}m cleanup buffer)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-white cursor-pointer"
                  aria-label="Close editor"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
                <label className="md:col-span-2 block">
                  <span className="text-xs font-medium text-slate-700">Service name *</span>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Category</span>
                  <input
                    type="text"
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Duration (m)</span>
                  <input
                    type="number"
                    min={5}
                    max={600}
                    value={editDuration}
                    onChange={(e) => setEditDuration(Number(e.target.value) || 30)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Price (RWF)</span>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value) || 0)}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg bg-white"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
                <label className="md:col-span-2 block">
                  <span className="text-xs font-medium text-slate-700">Optional description</span>
                  <input
                    type="text"
                    maxLength={300}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    placeholder="What's included in this service?"
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </label>
                <div className="md:col-span-2 space-y-2">
                  <ImagePickerField
                    label="Service photo"
                    value={editImageUrl}
                    onChange={setEditImageUrl}
                    preset="service"
                    aspect="wide"
                    compact
                    hint="Upload directly or reuse a photo from your salon gallery below."
                  />
                  {galleryPhotos.length > 0 && (
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-slate-600 block">
                        Pick from your Gallery
                      </span>
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {galleryPhotos.slice(0, 16).map((g) => {
                          const selected = editImageUrl === g.imageUrl;
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => setEditImageUrl(g.imageUrl)}
                              title={g.title || g.category || 'Use gallery photo'}
                              className={`relative w-12 h-12 rounded-lg overflow-hidden shrink-0 border-2 cursor-pointer ${
                                selected
                                  ? 'border-[#006e51] ring-2 ring-[#006e51]/25'
                                  : 'border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              <img src={g.imageUrl} alt={g.title || 'Gallery photo'} className="w-full h-full object-cover" />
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
                <div className="flex flex-wrap items-center gap-3 pt-4">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700">
                    <span>Buffer:</span>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={editBuffer}
                      onChange={(e) => setEditBuffer(Number(e.target.value) || 0)}
                      className="w-16 px-2 py-1 font-mono border border-slate-300 rounded bg-white"
                    />
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editReqResource}
                      onChange={(e) => setEditReqResource(e.target.checked)}
                    />
                    Resource
                  </label>
                  {editReqResource && (
                    <select
                      value={editResType}
                      onChange={(e) => setEditResType(e.target.value as ResourceType)}
                      className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                    >
                      <option value="chair">Chair</option>
                      <option value="station">Station</option>
                      <option value="room">Room</option>
                      <option value="equipment">Equipment</option>
                    </select>
                  )}
                </div>
              </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Pricing model</span>
                    <select
                      value={editPricingModel}
                      onChange={(e) => setEditPricingModel(e.target.value as ServicePricingModel)}
                      className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="fixed">Fixed price</option>
                      <option value="starting_from">Starting from</option>
                      <option value="range">Price range</option>
                      <option value="variable">Variable by options</option>
                      <option value="consultation">Consultation required</option>
                      <option value="custom_quote">Custom quotation</option>
                    </select>
                  </label>
                  {editPricingModel === 'range' && (
                    <label className="block">
                      <span className="text-xs font-medium text-slate-700">Max price (RWF)</span>
                      <input
                        type="number"
                        min={editPrice}
                        step={500}
                        value={editPriceMax}
                        onChange={(e) => setEditPriceMax(Number(e.target.value) || 0)}
                        className="mt-1 w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                    </label>
                  )}
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700">Availability status</span>
                    <select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ServiceStatus)}
                      className="mt-1 w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="active">Active (Bookable &amp; Public)</option>
                      <option value="draft">Draft (Hidden)</option>
                      <option value="inactive">Inactive (Hidden)</option>
                      <option value="unavailable">Temporarily unavailable</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700">Preparation instructions (shown before booking)</span>
                  <input
                    type="text"
                    maxLength={300}
                    value={editPrepNote}
                    onChange={(e) => setEditPrepNote(e.target.value)}
                    placeholder="e.g. Please arrive with clean, detangled hair."
                    className="mt-1 w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsPackage}
                    onChange={(e) => setEditIsPackage(e.target.checked)}
                    className="accent-[#006e51]"
                  />
                  Mark as service package / combo
                </label>

                {branches.length > 1 && (
                  <div className="space-y-1.5">
                    <span className="text-xs font-medium text-slate-700 block">Available branches (leave all unchecked for every branch)</span>
                    <div className="flex flex-wrap gap-2">
                      {branches.filter((b) => b.status !== 'archived').map((br) => {
                        const checked = editBranchIds.includes(br.id);
                        return (
                          <label key={br.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setEditBranchIds((prev) =>
                                  checked ? prev.filter((id) => id !== br.id) : [...prev, br.id],
                                )
                              }
                            />
                            {br.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Add-ons & Variable Options Builder */}
                <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5">
                  <p className="text-xs font-bold text-slate-800">Options &amp; Add-ons (length, style, extensions, extras)</p>
                  {editOptions.length > 0 && (
                    <div className="space-y-1.5">
                      {editOptions.map((opt) => (
                        <div key={opt.id} className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-2.5 py-1.5">
                          <span>
                            <strong>{opt.group}:</strong> {opt.label}{' '}
                            <span className="font-mono text-[#006e51]">+{formatRwf(opt.priceDeltaRwf)}</span>
                            {opt.durationDeltaMinutes > 0 && (
                              <span className="text-slate-500"> · +{opt.durationDeltaMinutes}m</span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => setEditOptions((prev) => prev.filter((o) => o.id !== opt.id))}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      placeholder="Group (e.g. Length)"
                      value={optGroup}
                      onChange={(e) => setOptGroup(e.target.value)}
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Option (e.g. Waist)"
                      value={optLabel}
                      onChange={(e) => setOptLabel(e.target.value)}
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      placeholder="+RWF"
                      step={500}
                      min={0}
                      value={optPriceDelta}
                      onChange={(e) => setOptPriceDelta(Number(e.target.value) || 0)}
                      className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                    <input
                      type="number"
                      placeholder="+min"
                      min={0}
                      value={optDurDelta}
                      onChange={(e) => setOptDurDelta(Number(e.target.value) || 0)}
                      className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                    <button
                      type="button"
                      disabled={!optLabel.trim()}
                      onClick={() => {
                        setEditOptions((prev) => [
                          ...prev,
                          {
                            id: `opt_${Date.now().toString(36)}`,
                            group: optGroup.trim() || 'Option',
                            label: optLabel.trim(),
                            priceDeltaRwf: Math.max(0, Math.round(optPriceDelta)),
                            durationDeltaMinutes: Math.max(0, Math.round(optDurDelta)),
                          },
                        ]);
                        setOptLabel('');
                        setOptPriceDelta(0);
                        setOptDurDelta(0);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0b1526] text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                    >
                      + Option
                    </button>
                  </div>
                </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveEditService()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#006e51] hover:bg-[#005941] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </div>
          )}

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            {services.length === 0 ? (
              <p className="p-8 text-sm text-neutral-500 text-center">No services added yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="py-3 px-4 font-medium">Service</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium">Resource</th>
                      <th className="py-3 px-4 font-medium text-right">Duration</th>
                      <th className="py-3 px-4 font-medium text-right">Buffer</th>
                      <th className="py-3 px-4 font-medium text-right">Default Price</th>
                      <th className="py-3 px-4 font-medium text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...services]
                      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
                      .map((svc, idx, arr) => (
                      <tr key={svc.id} className="border-b border-neutral-100 hover:bg-neutral-50/70">
                        <td className="py-3 px-4 font-medium text-neutral-950">
                          <div className="flex items-center gap-2.5">
                            {svc.imageUrl && (
                              <img
                                src={svc.imageUrl}
                                alt={svc.name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-lg object-cover border border-neutral-200 shrink-0"
                              />
                            )}
                            <div>
                              <span className="inline-flex items-center gap-1.5">
                                {svc.name}
                                {svc.isPackage && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 text-[10px] font-bold">Package</span>
                                )}
                              </span>
                              <span className="block text-[10px] text-neutral-400">
                                {getPricingModelLabel(svc.pricingModel)}
                                {svc.options && svc.options.length > 0 ? ` · ${svc.options.length} option(s)` : ''}
                                {svc.status !== 'active' ? ` · ${svc.status}` : ''}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-neutral-600">{svc.category}</td>
                        <td className="py-3 px-4 text-neutral-600 capitalize">
                          {svc.requiresResource ? svc.resourceType : 'None'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-neutral-700">
                          {svc.durationMinutes} min
                          <span className="block text-[10px] text-neutral-400">
                            {svc.durationMinutes + svc.bufferMinutes}m block
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-neutral-500">
                          {svc.bufferMinutes} min
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-medium text-neutral-950">
                          {formatServicePrice(svc, business.currency)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                          <button
                            type="button"
                            disabled={idx === 0 || saving}
                            onClick={() => void handleMoveService(idx, -1)}
                            className="p-1 text-neutral-400 hover:text-neutral-900 disabled:opacity-30 cursor-pointer"
                            title="Move up"
                          >
                            <ArrowUp className="w-3.5 h-3.5 inline" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === arr.length - 1 || saving}
                            onClick={() => void handleMoveService(idx, 1)}
                            className="p-1 text-neutral-400 hover:text-neutral-900 disabled:opacity-30 cursor-pointer"
                            title="Move down"
                          >
                            <ArrowDown className="w-3.5 h-3.5 inline" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDuplicateService(svc)}
                            className="inline-flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-950 cursor-pointer"
                            title="Duplicate as draft"
                          >
                            <Copy className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditService(svc)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#006e51] hover:underline cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleArchiveService(svc)}
                            className="inline-flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-950 cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            {svc.status === 'active' ? 'Archive' : 'Restore'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'products' && (
        <div className="space-y-6">
          <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-semibold text-neutral-950">
                  {editingProduct ? `Edit product — ${editingProduct.name}` : 'Add retail product'}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Published automatically on your salon website at <span className="font-mono">/products</span> with WhatsApp price inquiry, size/option selection, and cart checkout.
                </p>
              </div>
              {editingProduct && (
                <button
                  type="button"
                  onClick={resetProductForm}
                  className="p-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
                  aria-label="Cancel edit"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end">
              <label className="md:col-span-2 block">
                <span className="text-xs font-medium text-neutral-700">Product name *</span>
                <input
                  type="text"
                  maxLength={100}
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  placeholder="e.g. Argan Oil Serum"
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Category</span>
                <input
                  type="text"
                  maxLength={60}
                  value={prodCategory}
                  onChange={(e) => setProdCategory(e.target.value)}
                  placeholder="Extensions, Wigs..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </label>
              <label className={`block ${prodAskWhatsApp ? 'opacity-60' : ''}`}>
                <span className="text-xs font-medium text-neutral-700">
                  {prodAskWhatsApp ? 'Price (hidden)' : 'Price (RWF)'}
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={prodPrice}
                  onChange={(e) => setProdPrice(Number(e.target.value) || 0)}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Stock qty</span>
                <input
                  type="number"
                  min={0}
                  value={prodStock}
                  onChange={(e) => setProdStock(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                  className="mt-1 w-full px-3 py-2 text-sm font-mono tabular-nums border border-neutral-300 rounded-lg"
                />
              </label>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (prodName.trim().length < 2) {
                    setError('Enter a product name.');
                    return;
                  }
                  const parsedCompare = prodComparePrice.trim()
                    ? Math.max(0, Math.round(Number(prodComparePrice) || 0))
                    : null;
                  const parsedVariants = prodVariantsInput
                    .split(',')
                    .map((v) => v.trim().slice(0, 32))
                    .filter(Boolean)
                    .slice(0, 20);
                  const cleanVariantLabel = prodVariantLabel.trim().slice(0, 40);
                  setSaving(true);
                  setError(null);
                  try {
                    if (editingProduct) {
                      await updateProduct(user, business.id, editingProduct, {
                        name: prodName.trim().slice(0, 100),
                        category: (prodCategory.trim() || 'Hair care').slice(0, 60),
                        description: prodDesc.trim().slice(0, 300),
                        imageUrl: prodImageUrl.trim().slice(0, 180000),
                        priceRwf: Math.max(0, Math.round(prodPrice)),
                        compareAtPriceRwf: parsedCompare && parsedCompare > 0 ? parsedCompare : null,
                        askPriceOnWhatsApp: prodAskWhatsApp,
                        variantLabel: cleanVariantLabel,
                        variants: parsedVariants,
                        stockQty: Math.max(0, Math.round(prodStock)),
                      });
                      showToast(`Updated "${prodName.trim()}" and synced shop.`);
                    } else {
                      await createProduct(user, business.id, {
                        name: prodName,
                        category: prodCategory,
                        description: prodDesc,
                        imageUrl: prodImageUrl,
                        priceRwf: prodPrice,
                        ...(parsedCompare && parsedCompare > 0 ? { compareAtPriceRwf: parsedCompare } : {}),
                        askPriceOnWhatsApp: prodAskWhatsApp,
                        ...(cleanVariantLabel ? { variantLabel: cleanVariantLabel } : {}),
                        ...(parsedVariants.length > 0 ? { variants: parsedVariants } : {}),
                        stockQty: prodStock,
                      });
                      showToast(`Added "${prodName.trim()}" to your retail shop.`);
                    }
                    resetProductForm();
                    setProducts(await loadProducts(business.id));
                    await onRefresh();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Unable to save product.');
                  } finally {
                    setSaving(false);
                  }
                }}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {editingProduct ? <Check className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {editingProduct ? 'Save' : 'Add product'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end pt-1">
              <label className={`block ${prodAskWhatsApp ? 'opacity-60' : ''}`}>
                <span className="text-xs font-medium text-neutral-700">
                  Original / Sale price (RWF, optional)
                </span>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={prodComparePrice}
                  onChange={(e) => setProdComparePrice(e.target.value)}
                  placeholder="e.g. 32000 (shows SALE badge)"
                  className="mt-1 w-full px-3 py-2 text-xs font-mono tabular-nums border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Option label (optional)</span>
                <input
                  type="text"
                  maxLength={40}
                  value={prodVariantLabel}
                  onChange={(e) => setProdVariantLabel(e.target.value)}
                  placeholder="e.g. Select Size, Length, Shade"
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-neutral-700">Options / Sizes (comma-separated)</span>
                <input
                  type="text"
                  value={prodVariantsInput}
                  onChange={(e) => setProdVariantsInput(e.target.value)}
                  placeholder='e.g. 38, 39, 40, 41 or 14", 16", 18"'
                  className="mt-1 w-full px-3 py-2 text-xs border border-neutral-300 rounded-lg"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50/70 text-xs font-semibold text-[#006e51] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={prodAskWhatsApp}
                onChange={(e) => setProdAskWhatsApp(e.target.checked)}
                className="w-4 h-4 rounded border-emerald-400 accent-[#006e51]"
              />
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Ask price on WhatsApp (hide fixed price on the storefront)</span>
            </label>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Product description</span>
                <input
                  type="text"
                  maxLength={300}
                  value={prodDesc}
                  onChange={(e) => setProdDesc(e.target.value)}
                  placeholder="Short description (size, texture, care tip...)"
                  className="mt-1.5 w-full px-3 py-2.5 text-xs border border-neutral-300 rounded-xl"
                />
              </label>
              <ImagePickerField
                label="Product photo"
                value={prodImageUrl}
                onChange={setProdImageUrl}
                preset="product"
                aspect="square"
                compact
                hint="Pick a clear product photo from your phone or computer."
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-neutral-400 mr-1">Quick categories:</span>
              {['Extensions', 'Wigs', 'Hair care', 'Styling', 'Beard care', 'Nails', 'Skincare'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setProdCategory(cat)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                    prodCategory === cat
                      ? 'bg-[#ecfdf5] border-[#a7f3d0] text-[#006e51]'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
            {productsLoading ? (
              <p className="p-8 text-sm text-neutral-500 text-center">Loading products...</p>
            ) : products.length === 0 ? (
              <p className="p-8 text-sm text-neutral-500 text-center">
                No retail products added yet. Add wigs, oils, extensions, or grooming products above to activate your online shop.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="py-3 px-4 font-medium">Product</th>
                      <th className="py-3 px-4 font-medium">Category</th>
                      <th className="py-3 px-4 font-medium text-right">Stock</th>
                      <th className="py-3 px-4 font-medium text-right">Price</th>
                      <th className="py-3 px-4 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((prod) => (
                      <tr key={prod.id} className="border-b border-neutral-100 hover:bg-neutral-50/70">
                        <td className="py-3 px-4 font-medium text-neutral-950">
                          <div className="flex items-center gap-2.5">
                            {prod.imageUrl ? (
                              <img
                                src={prod.imageUrl}
                                alt={prod.name}
                                referrerPolicy="no-referrer"
                                className="w-9 h-9 rounded-lg object-cover border border-neutral-200 shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
                                <ShoppingBag className="w-4 h-4" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate">{prod.name}</p>
                              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                {prod.status === 'archived' && (
                                  <span className="text-[10px] text-amber-700 font-semibold">Archived</span>
                                )}
                                {prod.askPriceOnWhatsApp && (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 text-[#006e51] border border-emerald-200 text-[10px] font-bold">
                                    <MessageCircle className="w-2.5 h-2.5" />
                                    Ask on WhatsApp
                                  </span>
                                )}
                                {!prod.askPriceOnWhatsApp && prod.compareAtPriceRwf && prod.compareAtPriceRwf > prod.priceRwf && (
                                  <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold tracking-wide">
                                    SALE
                                  </span>
                                )}
                                {prod.variants && prod.variants.length > 0 && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">
                                    {prod.variants.length} {prod.variants.length === 1 ? 'option' : 'options'}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-neutral-600">{prod.category}</td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-neutral-700">
                          {prod.stockQty}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-xs tabular-nums font-medium text-neutral-950 whitespace-nowrap">
                          {prod.askPriceOnWhatsApp ? (
                            <span className="text-[#006e51] font-sans font-semibold">WhatsApp</span>
                          ) : (
                            <div className="flex items-center justify-end gap-1.5">
                              <span>{formatRwf(prod.priceRwf)}</span>
                              {prod.compareAtPriceRwf && prod.compareAtPriceRwf > prod.priceRwf && (
                                <span className="text-[11px] text-neutral-400 line-through font-normal">
                                  {formatRwf(prod.compareAtPriceRwf)}
                                </span>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-3">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(prod);
                              setProdName(prod.name);
                              setProdCategory(prod.category);
                              setProdDesc(prod.description ?? '');
                              setProdPrice(prod.priceRwf);
                              setProdComparePrice(
                                prod.compareAtPriceRwf && prod.compareAtPriceRwf > 0
                                  ? String(prod.compareAtPriceRwf)
                                  : '',
                              );
                              setProdAskWhatsApp(Boolean(prod.askPriceOnWhatsApp));
                              setProdVariantLabel(prod.variantLabel ?? '');
                              setProdVariantsInput((prod.variants ?? []).join(', '));
                              setProdStock(prod.stockQty);
                              setProdImageUrl(prod.imageUrl ?? '');
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#006e51] hover:underline cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setSaving(true);
                              try {
                                await updateProduct(user, business.id, prod, {
                                  status: prod.status === 'active' ? 'archived' : 'active',
                                });
                                setProducts(await loadProducts(business.id));
                                await onRefresh();
                                showToast(
                                  prod.status === 'active'
                                    ? `Archived "${prod.name}".`
                                    : `Restored "${prod.name}".`,
                                );
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Unable to update product.');
                              } finally {
                                setSaving(false);
                              }
                            }}
                            className="inline-flex items-center gap-1 text-xs text-neutral-600 hover:text-neutral-950 cursor-pointer"
                          >
                            <Archive className="w-3.5 h-3.5" />
                            {prod.status === 'active' ? 'Archive' : 'Restore'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'resources' && (
        <div className="space-y-6">
          {branches.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-xl p-8 text-center text-sm text-neutral-500">
              Create a branch first before adding chairs, stations, or treatment rooms.
            </div>
          ) : (
            <>
              <div className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Branch</span>
                    <select
                      value={activeBranchId}
                      onChange={(e) => setSelectedBranchId(e.target.value)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                    >
                      {branches.map((b) => (
                        <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Resource name</span>
                    <input
                      type="text"
                      value={resName}
                      onChange={(e) => setResName(e.target.value)}
                      placeholder="e.g. Treatment Room 1"
                      className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-neutral-700">Type</span>
                    <select
                      value={resType}
                      onChange={(e) => setResType(e.target.value as Exclude<ResourceType, 'none'>)}
                      className="mt-1 w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                    >
                      <option value="chair">Chair</option>
                      <option value="station">Station</option>
                      <option value="room">Room</option>
                      <option value="equipment">Equipment</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddResource}
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-neutral-950 rounded-lg hover:bg-neutral-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add resource
                  </button>
                </div>

                {services.filter((s) => s.status === 'active').length > 0 && (
                  <div className="pt-2">
                    <span className="text-xs text-neutral-500 block mb-2">Compatible services (leave empty to allow all matching types)</span>
                    <div className="flex flex-wrap gap-2">
                      {services.filter((s) => s.status === 'active').map((svc) => {
                        const checked = resServiceIds.includes(svc.id);
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() =>
                              setResServiceIds((p) =>
                                p.includes(svc.id) ? p.filter((x) => x !== svc.id) : [...p, svc.id],
                              )
                            }
                            className={`px-2.5 py-1 text-xs rounded-md border cursor-pointer ${
                              checked ? 'border-[#0f766e] bg-teal-50 text-teal-900' : 'border-neutral-200 text-neutral-600'
                            }`}
                          >
                            {svc.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
                {branchResources.length === 0 ? (
                  <p className="p-8 text-sm text-neutral-500 text-center">
                    No operational resources configured for this branch yet.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-left">
                      <thead className="bg-[#f6f7f8] border-b border-neutral-200 text-xs text-neutral-500">
                        <tr>
                          <th className="py-3 px-4 font-medium">Name</th>
                          <th className="py-3 px-4 font-medium">Type</th>
                          <th className="py-3 px-4 font-medium">Compatible services</th>
                          <th className="py-3 px-4 font-medium text-right">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {branchResources.map((res) => (
                          <tr key={res.id} className="border-b border-neutral-100">
                            <td className="py-3 px-4 font-medium text-neutral-950">{res.name}</td>
                            <td className="py-3 px-4 text-neutral-600 capitalize">{res.resourceType}</td>
                            <td className="py-3 px-4 text-xs text-neutral-600">
                              {res.compatibleServiceIds.length === 0
                                ? 'All matching services'
                                : res.compatibleServiceIds
                                    .map((id) => services.find((s) => s.id === id)?.name ?? id)
                                    .join(', ')}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <select
                                value={res.status}
                                onChange={async (e) => {
                                  await updateResourceStatus(
                                    user,
                                    business.id,
                                    activeBranchId,
                                    res,
                                    e.target.value as ResourceRecord['status'],
                                  );
                                  await onRefresh();
                                }}
                                className="px-2 py-1 text-xs border border-neutral-300 rounded bg-white"
                              >
                                <option value="active">Active</option>
                                <option value="maintenance">Maintenance</option>
                                <option value="archived">Archived</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
