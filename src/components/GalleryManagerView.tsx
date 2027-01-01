import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Crown,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  Play,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { DEFAULT_GALLERY_CATEGORIES } from '../data/websiteDefaults';
import {
  createGalleryItem,
  deleteGalleryItem,
  loadGalleryItems,
  updateBusinessIdentity,
  updateGalleryItem,
} from '../lib/firestoreService';
import { isVerifiedPlatformAdmin, toBusinessSlug } from '../lib/platformService';
import { canAddShortVideoForPlan } from '../lib/planLimits';
import { compressImageFiles } from '../lib/imageUpload';
import { ImagePickerField } from './ImagePickerField';
import type {
  BranchRecord,
  BusinessRecord,
  BusinessRole,
  GalleryItemRecord,
  GalleryStatus,
  MemberRecord,
  ServiceRecord,
} from '../types/sokostyle';

interface GalleryManagerViewProps {
  user: User;
  business: BusinessRecord;
  activeRole: BusinessRole;
  branches: BranchRecord[];
  services: ServiceRecord[];
  members: MemberRecord[];
  onRefresh: () => Promise<void>;
}

const STATUS_BADGE: Record<GalleryStatus, { label: string; cls: string }> = {
  published: { label: 'Published', cls: 'bg-[#ecfdf5] text-[#006e51] border-[#a7f3d0]' },
  pending_review: { label: 'Pending review', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  draft: { label: 'Draft', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  private: { label: 'Private', cls: 'bg-rose-50 text-rose-800 border-rose-200' },
};

export function GalleryManagerView({
  user,
  business,
  activeRole,
  branches,
  services,
  members,
  onRefresh,
}: GalleryManagerViewProps) {
  const [items, setItems] = useState<GalleryItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | GalleryStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const categories =
    business.galleryCategories && business.galleryCategories.length > 0
      ? business.galleryCategories
      : DEFAULT_GALLERY_CATEGORIES[business.category] ?? ['Featured Work'];
  const [newCategory, setNewCategory] = useState('');

  const [showAdd, setShowAdd] = useState(false);
  const [mediaTab, setMediaTab] = useState<'photo' | 'video'>('photo');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoPosterUrl, setVideoPosterUrl] = useState('');
  const [videoDurationSec, setVideoDurationSec] = useState(15);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadedImages, setUploadedImages] = useState<string[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [showUrlPaste, setShowUrlPaste] = useState(false);
  const [imageUrlsText, setImageUrlsText] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState(categories[0] ?? 'Featured Work');
  const [serviceId, setServiceId] = useState('');
  const [staffId, setStaffId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [featured, setFeatured] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [desiredStatus, setDesiredStatus] = useState<GalleryStatus>('private');

  const [editing, setEditing] = useState<GalleryItemRecord | null>(null);

  const activeVideosCount = items.filter((i) => i.mediaType === 'video').length;
  const videoPlanCheck = canAddShortVideoForPlan(
    business,
    activeVideosCount,
    isVerifiedPlatformAdmin(user),
  );

  const canPublish =
    activeRole === 'owner' ||
    activeRole === 'business_manager' ||
    activeRole === 'branch_manager' ||
    activeRole === 'receptionist';

  const canDelete =
    activeRole === 'owner' ||
    activeRole === 'business_manager' ||
    activeRole === 'branch_manager';

  const publicSlug = toBusinessSlug(business.name, business.id);
  const activeServices = services.filter((s) => s.status !== 'archived');
  const activeMembers = members.filter((m) => m.status === 'active');
  const activeBranches = branches.filter((b) => b.status !== 'archived');

  const refreshItems = async () => {
    setLoading(true);
    try {
      const list = await loadGalleryItems(business.id);
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load gallery.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshItems();
  }, [business.id]);

  const handleAddCategory = async () => {
    const clean = newCategory.trim().slice(0, 60);
    if (!clean || categories.includes(clean)) return;
    setSaving(true);
    setError(null);
    try {
      const next = [...categories, clean].slice(0, 30);
      await updateBusinessIdentity(
        user,
        business,
        { galleryCategories: next },
        `Added gallery category "${clean}".`,
      );
      setNewCategory('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add category.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveCategory = async (cat: string) => {
    if (categories.length <= 1) return;
    setSaving(true);
    try {
      const next = categories.filter((c) => c !== cat);
      await updateBusinessIdentity(
        user,
        business,
        { galleryCategories: next },
        `Removed gallery category "${cat}".`,
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove category.');
    } finally {
      setSaving(false);
    }
  };

  const handleFilesSelected = async (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const remaining = Math.max(0, 12 - uploadedImages.length);
    if (remaining === 0) {
      setError('You can upload up to 12 photos in one batch.');
      return;
    }
    setUploadingFiles(true);
    setError(null);
    try {
      const { images, errors } = await compressImageFiles(files, 'gallery', remaining);
      if (images.length > 0) {
        setUploadedImages((prev) => [...prev, ...images].slice(0, 12));
      }
      if (errors.length > 0) {
        setError(errors[0]);
      }
    } finally {
      setUploadingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const svc = activeServices.find((s) => s.id === serviceId);
    const stf = activeMembers.find((m) => m.id === staffId);
    const br = activeBranches.find((b) => b.id === branchId);
    const resolvedStatus: GalleryStatus = !canPublish
      ? 'pending_review'
      : desiredStatus === 'published' && !consentConfirmed
        ? 'private'
        : desiredStatus;

    if (mediaTab === 'video') {
      if (!videoPlanCheck.allowed) {
        setError(videoPlanCheck.reason || 'Upgrade to a Premium plan to add short gallery videos.');
        return;
      }
      const cleanVideo = videoUrl.trim();
      if (!cleanVideo.startsWith('https://') && !cleanVideo.startsWith('http://')) {
        setError('Paste a valid Cloudinary or direct MP4/WebM https:// video link.');
        return;
      }
      const poster = videoPosterUrl.trim() || business.coverImageUrl?.trim() || business.logoUrl?.trim() || '';
      if (!poster) {
        setError('Upload a cover thumbnail photo so your video looks crisp in the gallery.');
        return;
      }
      setSaving(true);
      setError(null);
      setNotice(null);
      try {
        await createGalleryItem(user, business.id, {
          imageUrl: poster,
          mediaType: 'video',
          videoUrl: cleanVideo,
          videoDurationSec: Math.max(0, Math.min(120, Math.round(videoDurationSec || 0))),
          title,
          caption,
          category: category || categories[0] || 'Featured Work',
          serviceId: svc?.id,
          serviceName: svc?.name,
          staffId: stf?.id,
          staffName: stf?.name,
          branchId: br?.id,
          branchName: br?.name,
          status: resolvedStatus,
          featured,
          customerConsentConfirmed: consentConfirmed,
          sortOrder: items.length,
        });
        setVideoUrl('');
        setVideoPosterUrl('');
        setVideoDurationSec(15);
        setTitle('');
        setCaption('');
        setServiceId('');
        setStaffId('');
        setBranchId('');
        setFeatured(false);
        setConsentConfirmed(false);
        setDesiredStatus('private');
        setShowAdd(false);
        setNotice(`Short video added as "${STATUS_BADGE[resolvedStatus].label}".`);
        await refreshItems();
        await onRefresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to save short video.');
      } finally {
        setSaving(false);
      }
      return;
    }

    const pastedUrls = imageUrlsText
      .split(/[\n,]+/)
      .map((u) => u.trim())
      .filter((u) => u.startsWith('https://') || u.startsWith('http://'));
    const allImages = [...uploadedImages, ...pastedUrls].slice(0, 12);
    if (allImages.length === 0) {
      setError('Upload at least one photo from your phone or computer (or paste a link).');
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await Promise.all(
        allImages.map((url, idx) =>
          createGalleryItem(user, business.id, {
            imageUrl: url,
            mediaType: 'image',
            title: allImages.length === 1 ? title : undefined,
            caption,
            category: category || categories[0] || 'Featured Work',
            serviceId: svc?.id,
            serviceName: svc?.name,
            staffId: stf?.id,
            staffName: stf?.name,
            branchId: br?.id,
            branchName: br?.name,
            status: resolvedStatus,
            featured,
            customerConsentConfirmed: consentConfirmed,
            sortOrder: items.length + idx,
          }),
        ),
      );
      setUploadedImages([]);
      setImageUrlsText('');
      setShowUrlPaste(false);
      setTitle('');
      setCaption('');
      setServiceId('');
      setStaffId('');
      setBranchId('');
      setFeatured(false);
      setConsentConfirmed(false);
      setDesiredStatus('private');
      setShowAdd(false);
      setNotice(
        `Added ${allImages.length} photo(s) as "${STATUS_BADGE[resolvedStatus].label}".`,
      );
      await refreshItems();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save gallery photos.');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickUpdate = async (
    item: GalleryItemRecord,
    updates: Parameters<typeof updateGalleryItem>[2],
    message?: string,
  ) => {
    setSaving(true);
    setError(null);
    try {
      await updateGalleryItem(business.id, item, updates);
      if (message) setNotice(message);
      await refreshItems();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update photo.');
    } finally {
      setSaving(false);
    }
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= filteredItems.length) return;
    const a = filteredItems[index];
    const b = filteredItems[targetIdx];
    setSaving(true);
    try {
      await Promise.all([
        updateGalleryItem(business.id, a, { sortOrder: targetIdx }),
        updateGalleryItem(business.id, b, { sortOrder: index }),
      ]);
      await refreshItems();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reorder photos.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: GalleryItemRecord) => {
    setSaving(true);
    setError(null);
    try {
      await deleteGalleryItem(business.id, item.id);
      setNotice('Photo removed from gallery.');
      await refreshItems();
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete photo.');
    } finally {
      setSaving(false);
    }
  };

  const filteredItems = items.filter((it) => {
    if (statusFilter !== 'all' && it.status !== statusFilter) return false;
    if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
    return true;
  });

  const publishedCount = items.filter((i) => i.status === 'published' && i.customerConsentConfirmed).length;
  const pendingCount = items.filter((i) => i.status === 'pending_review').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#006e51]">
            Storefront → Transformation Gallery
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0b1526] mt-0.5">
            Real Customer Work Gallery
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Showcase real transformations linked directly to your services, professionals, and branches. Identifiable customer photos stay private until consent is confirmed.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={`/shops/${publicSlug}/gallery`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0b1526] hover:bg-slate-50"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Preview /gallery
          </a>
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#006e51] hover:bg-[#005a42] text-white text-xs font-extrabold cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            Add photos
          </button>
        </div>
      </div>

      {/* Privacy & Review Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Total photos</p>
          <p className="font-display text-2xl font-extrabold text-[#0b1526] mt-1 tabular-nums">{items.length}</p>
        </div>
        <div className="bg-[#ecfdf5] border border-[#a7f3d0] rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-[#006e51]">Published (consented)</p>
          <p className="font-display text-2xl font-extrabold text-[#006e51] mt-1 tabular-nums">{publishedCount}</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-amber-800">Pending approval</p>
          <p className="font-display text-2xl font-extrabold text-amber-900 mt-1 tabular-nums">{pendingCount}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Private / draft</p>
          <p className="font-display text-2xl font-extrabold text-slate-700 mt-1 tabular-nums">
            {items.filter((i) => i.status === 'private' || i.status === 'draft').length}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900">
          {error}
        </div>
      )}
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

      {/* Batch / Single Add Form */}
      {showAdd && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-extrabold text-[#0b1526]">
                Add Gallery Media
              </h2>
              <p className="text-xs text-slate-500">
                Real salon photos and short clips build trust so customers know you&apos;re real.
              </p>
            </div>
            <button type="button" onClick={() => setShowAdd(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setMediaTab('photo')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mediaTab === 'photo'
                  ? 'bg-white text-[#0b1526] shadow-xs'
                  : 'text-slate-600 hover:text-[#0b1526]'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Photos
            </button>
            <button
              type="button"
              onClick={() => setMediaTab('video')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mediaTab === 'video'
                  ? 'bg-white text-[#0b1526] shadow-xs'
                  : 'text-slate-600 hover:text-[#0b1526]'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              Short Video
              <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded">
                <Crown className="w-2.5 h-2.5" /> PRO
              </span>
            </button>
          </div>

          {mediaTab === 'video' ? (
            <div className="space-y-4">
              {!videoPlanCheck.allowed ? (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-2">
                  <p className="text-sm font-extrabold text-amber-950 inline-flex items-center gap-2">
                    <Crown className="w-4 h-4 text-amber-600" />
                    Short Showcase Videos — Premium Feature
                  </p>
                  <p className="text-xs text-amber-900 leading-relaxed">
                    {videoPlanCheck.reason}
                  </p>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0b1526]">
                      Short video clip ({activeVideosCount}/{videoPlanCheck.limit} used)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Paste a Cloudinary or direct MP4/WebM link (10–60s recommended)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <label className="sm:col-span-3 block">
                      <span className="text-xs font-semibold text-slate-700">Video URL (Cloudinary / MP4 / WebM) *</span>
                      <input
                        type="url"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://res.cloudinary.com/your-cloud/video/upload/..."
                        className="mt-1 w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl bg-white"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-slate-700">Length (sec)</span>
                      <input
                        type="number"
                        min={1}
                        max={120}
                        value={videoDurationSec}
                        onChange={(e) => setVideoDurationSec(Number(e.target.value) || 0)}
                        className="mt-1 w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-xl bg-white"
                      />
                    </label>
                  </div>
                  <ImagePickerField
                    label="Video cover / poster photo *"
                    value={videoPosterUrl}
                    onChange={setVideoPosterUrl}
                    preset="gallery"
                    aspect="wide"
                    compact
                    hint="Shown in the gallery grid before customers press play."
                  />
                  {videoUrl.trim().startsWith('http') && (
                    <div className="rounded-xl overflow-hidden border border-slate-200 bg-black max-w-sm">
                      <video
                        src={videoUrl.trim()}
                        poster={videoPosterUrl || undefined}
                        controls
                        playsInline
                        muted
                        className="w-full max-h-56 object-contain"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">
                  Upload photos from your phone or computer ({uploadedImages.length}/12)
                </span>
                <button
                  type="button"
                  onClick={() => setShowUrlPaste((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#006e51] cursor-pointer"
                >
                  <Link2 className="w-3 h-3" />
                  {showUrlPaste ? 'Hide link paste' : 'Or paste link'}
                </button>
              </div>

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleFilesSelected(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-slate-300 hover:border-[#006e51] rounded-2xl p-6 text-center bg-slate-50/70 hover:bg-[#ecfdf5]/30 transition-colors cursor-pointer"
              >
                {uploadingFiles ? (
                  <div className="flex flex-col items-center gap-2">
                    <Loader2 className="w-7 h-7 text-[#006e51] animate-spin" />
                    <p className="text-xs font-bold text-[#0b1526]">Optimizing photos for fast loading…</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-11 h-11 rounded-2xl bg-[#ecfdf5] text-[#006e51] flex items-center justify-center">
                      <Upload className="w-5 h-5" />
                    </div>
                    <p className="text-sm font-extrabold text-[#0b1526]">
                      Tap to choose photos from gallery or computer
                    </p>
                    <p className="text-xs text-slate-500">
                      Select up to 12 JPG, PNG, or WebP photos — reuse them for your services too.
                    </p>
                  </div>
                )}
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => void handleFilesSelected(e.target.files)}
                />
              </div>

              {uploadedImages.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                  {uploadedImages.map((src, idx) => (
                    <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
                      <img src={src} alt={`Upload ${idx + 1}`} className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setUploadedImages((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        aria-label="Remove photo"
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {showUrlPaste && (
                <textarea
                  rows={2}
                  value={imageUrlsText}
                  onChange={(e) => setImageUrlsText(e.target.value)}
                  placeholder={'Optional: paste https:// photo links, one per line'}
                  className="w-full px-3.5 py-2.5 text-xs font-mono border border-slate-300 rounded-xl"
                />
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Category *</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Related service (optional)</span>
              <select
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="">None linked</option>
                {activeServices.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Performed by (optional)</span>
              <select
                value={staffId}
                onChange={(e) => setStaffId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="">Not specified</option>
                {activeMembers.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Branch (optional)</span>
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
              >
                <option value="">All branches</option>
                {activeBranches.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Title (single photo)</span>
              <input
                type="text"
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Medium Knotless Braids"
                className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
            </label>
            {canPublish && (
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Visibility status</span>
                <select
                  value={desiredStatus}
                  onChange={(e) => setDesiredStatus(e.target.value as GalleryStatus)}
                  className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="private">Private (internal only)</option>
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending manager review</option>
                  <option value="published" disabled={!consentConfirmed}>
                    Published (requires consent)
                  </option>
                </select>
              </label>
            )}
          </div>

          <label className="block">
            <span className="text-xs font-bold text-slate-700">Caption (optional)</span>
            <input
              type="text"
              maxLength={300}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Short description of the look or technique..."
              className="mt-1 w-full px-3 py-2.5 text-sm border border-slate-300 rounded-xl"
            />
          </label>

          <div className="rounded-xl bg-amber-50/80 border border-amber-200 p-4 space-y-2.5">
            <label className="flex items-start gap-2.5 text-xs text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setConsentConfirmed(checked);
                  if (!checked && desiredStatus === 'published') setDesiredStatus('private');
                }}
                className="mt-0.5 accent-[#006e51]"
              />
              <span>
                <strong className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Customer permission confirmed:
                </strong>{' '}
                The customer agreed that this photo may appear publicly on {business.name}&apos;s website gallery. Leave unchecked to keep the photo private.
              </span>
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-[#006e51]"
              />
              <span>Feature at the top of the gallery</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 text-xs font-extrabold text-white bg-[#006e51] hover:bg-[#005a42] rounded-xl disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save to gallery'}
            </button>
          </div>
        </form>
      )}

      {/* Custom Gallery Categories */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
          Gallery Categories
        </h2>
        <div className="flex flex-wrap gap-2">
          {categories.map((cat) => (
            <span
              key={cat}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-xs font-semibold text-slate-800"
            >
              {cat}
              {categories.length > 1 && canPublish && (
                <button
                  type="button"
                  onClick={() => void handleRemoveCategory(cat)}
                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                  aria-label={`Remove ${cat}`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
        {canPublish && (
          <div className="flex items-center gap-2 max-w-sm">
            <input
              type="text"
              value={newCategory}
              maxLength={60}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="Add custom category (e.g. Locs Retwist)"
              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl"
            />
            <button
              type="button"
              disabled={saving || !newCategory.trim()}
              onClick={() => void handleAddCategory()}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-bold bg-[#0b1526] text-white rounded-xl disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(['all', 'published', 'pending_review', 'draft', 'private'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border cursor-pointer ${
                statusFilter === s
                  ? 'bg-[#0b1526] text-white border-[#0b1526]'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
              }`}
            >
              {s === 'all' ? 'All statuses' : STATUS_BADGE[s].label}
            </button>
          ))}
        </div>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-xl bg-white"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {/* Grid */}
      {loading ? (
        <p className="text-sm text-slate-500 py-10 text-center">Loading gallery...</p>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-2">
          <ImagePlus className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-bold text-slate-800">No gallery photos in this view yet</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Add real customer work you have permission to share. Visitors will be able to browse by category and click straight to Book This Service.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item, idx) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <div
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
                  <img
                    src={item.imageUrl}
                    alt={item.title || item.caption || item.category}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {item.mediaType === 'video' && item.videoUrl && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
                      <span className="w-11 h-11 rounded-full bg-white/90 text-[#0b1526] flex items-center justify-center shadow-lg">
                        <Play className="w-5 h-5 fill-[#0b1526] ml-0.5" />
                      </span>
                    </div>
                  )}
                  <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1.5">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}>
                      {badge.label}
                    </span>
                    {item.mediaType === 'video' && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0b1526]/90 text-white inline-flex items-center gap-1">
                        <Film className="w-3 h-3" />
                        Video{item.videoDurationSec ? ` · ${item.videoDurationSec}s` : ''}
                      </span>
                    )}
                    {item.featured && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#0b1526] text-[#fbbf24]">
                        Featured
                      </span>
                    )}
                  </div>
                  {!item.customerConsentConfirmed && (
                    <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-semibold">
                      <Lock className="w-3 h-3" /> Consent required
                    </span>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold text-[#006e51]">{item.category}</p>
                      <p className="text-sm font-extrabold text-[#0b1526] truncate">
                        {item.title || item.serviceName || 'Untitled transformation'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleQuickUpdate(item, { featured: !item.featured })
                      }
                      className={`p-1.5 rounded-lg border cursor-pointer ${
                        item.featured
                          ? 'bg-amber-50 border-amber-200 text-amber-600'
                          : 'bg-white border-slate-200 text-slate-400 hover:text-amber-500'
                      }`}
                      title="Toggle featured"
                    >
                      <Star className={`w-3.5 h-3.5 ${item.featured ? 'fill-amber-500' : ''}`} />
                    </button>
                  </div>

                  {item.caption && (
                    <p className="text-xs text-slate-600 line-clamp-2">{item.caption}</p>
                  )}

                  <div className="text-[11px] text-slate-500 space-y-0.5 mt-auto pt-1">
                    {item.serviceName && <p>Service: <strong className="text-slate-700">{item.serviceName}</strong></p>}
                    {item.staffName && <p>By: <strong className="text-slate-700">{item.staffName}</strong></p>}
                    {item.branchName && <p>Branch: <strong className="text-slate-700">{item.branchName}</strong></p>}
                  </div>

                  <div className="pt-3 mt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0 || saving}
                        onClick={() => void handleMove(idx, -1)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                        title="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === filteredItems.length - 1 || saving}
                        onClick={() => void handleMove(idx, 1)}
                        className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-30 cursor-pointer"
                        title="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(item)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      {canPublish && item.status !== 'published' && (
                        <button
                          type="button"
                          disabled={!item.customerConsentConfirmed || saving}
                          onClick={() =>
                            void handleQuickUpdate(item, { status: 'published' }, 'Photo published to /gallery.')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#006e51] text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                          title={
                            item.customerConsentConfirmed
                              ? 'Publish to public gallery'
                              : 'Confirm customer permission in Edit before publishing'
                          }
                        >
                          <Eye className="w-3 h-3" /> Publish
                        </button>
                      )}
                      {canPublish && item.status === 'published' && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() =>
                            void handleQuickUpdate(item, { status: 'private' }, 'Photo set to private.')
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                        >
                          <EyeOff className="w-3 h-3" /> Hide
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void handleDelete(item)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Delete photo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#0b1526]">Edit Gallery Photo</h3>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={editing.imageUrl} alt="" className="w-full h-44 object-cover rounded-xl bg-slate-100" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Title</span>
                <input
                  type="text"
                  value={editing.title ?? ''}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Category</span>
                <select
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Linked service</span>
                <select
                  value={editing.serviceId ?? ''}
                  onChange={(e) => {
                    const svc = activeServices.find((s) => s.id === e.target.value);
                    setEditing({
                      ...editing,
                      serviceId: svc?.id ?? '',
                      serviceName: svc?.name ?? '',
                    });
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">None</option>
                  {activeServices.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Professional</span>
                <select
                  value={editing.staffId ?? ''}
                  onChange={(e) => {
                    const stf = activeMembers.find((m) => m.id === e.target.value);
                    setEditing({
                      ...editing,
                      staffId: stf?.id ?? '',
                      staffName: stf?.name ?? '',
                    });
                  }}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">Not specified</option>
                  {activeMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-bold text-slate-700">Caption</span>
              <textarea
                rows={2}
                value={editing.caption ?? ''}
                onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
                className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl"
              />
            </label>
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950 cursor-pointer">
              <input
                type="checkbox"
                checked={editing.customerConsentConfirmed}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    customerConsentConfirmed: e.target.checked,
                    status: !e.target.checked && editing.status === 'published' ? 'private' : editing.status,
                  })
                }
                className="mt-0.5 accent-[#006e51]"
              />
              <span>Customer permission confirmed for public display on website gallery.</span>
            </label>
            {canPublish && (
              <label className="block">
                <span className="text-xs font-bold text-slate-700">Status</span>
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value as GalleryStatus })}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
                >
                  <option value="private">Private</option>
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending review</option>
                  <option value="published" disabled={!editing.customerConsentConfirmed}>
                    Published (requires consent)
                  </option>
                </select>
              </label>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  await handleQuickUpdate(
                    editing,
                    {
                      title: editing.title ?? '',
                      caption: editing.caption ?? '',
                      category: editing.category,
                      serviceId: editing.serviceId ?? '',
                      serviceName: editing.serviceName ?? '',
                      staffId: editing.staffId ?? '',
                      staffName: editing.staffName ?? '',
                      customerConsentConfirmed: editing.customerConsentConfirmed,
                      status: editing.status,
                    },
                    'Gallery photo updated.',
                  );
                  setEditing(null);
                }}
                className="px-5 py-2 text-xs font-extrabold text-white bg-[#006e51] rounded-xl cursor-pointer"
              >
                Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
