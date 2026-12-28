import { useRef, useState } from 'react';
import { ImagePlus, Link2, Loader2, Trash2, Upload } from 'lucide-react';
import {
  approxDataUrlBytes,
  compressImageFile,
  formatFileSize,
  isDataImageUrl,
  type ImagePreset,
} from '../lib/imageUpload';

interface ImagePickerFieldProps {
  label: string;
  value: string;
  onChange: (next: string) => void;
  preset: ImagePreset;
  hint?: string;
  aspect?: 'square' | 'wide' | 'logo';
  allowUrlFallback?: boolean;
  compact?: boolean;
}

export function ImagePickerField({
  label,
  value,
  onChange,
  preset,
  hint,
  aspect = 'square',
  allowUrlFallback = true,
  compact = false,
}: ImagePickerFieldProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [showUrl, setShowUrl] = useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setProcessing(true);
    setError(null);
    try {
      const dataUrl = await compressImageFile(file, preset);
      onChange(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    } finally {
      setProcessing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const previewSizeCls =
    aspect === 'wide'
      ? compact
        ? 'w-28 h-16'
        : 'w-full sm:w-44 h-24'
      : aspect === 'logo'
        ? compact
          ? 'w-14 h-14'
          : 'w-16 h-16'
        : compact
          ? 'w-14 h-14'
          : 'w-20 h-20';

  const hasImage = Boolean(value && value.trim());
  const sizeBadge = hasImage && isDataImageUrl(value) ? formatFileSize(approxDataUrlBytes(value)) : null;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700">{label}</span>
        {allowUrlFallback && (
          <button
            type="button"
            onClick={() => setShowUrl((s) => !s)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#006e51] cursor-pointer"
          >
            <Link2 className="w-3 h-3" />
            {showUrl ? 'Hide link' : 'Use link'}
          </button>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFile(e.dataTransfer.files?.[0]);
        }}
        className={`flex ${aspect === 'wide' && !compact ? 'flex-col sm:flex-row' : 'flex-row'} items-center gap-3 rounded-xl border border-dashed p-2.5 transition-colors ${
          dragOver
            ? 'border-[#006e51] bg-[#ecfdf5]/60'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
        }`}
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={processing}
          aria-label={`Upload ${label}`}
          className={`${previewSizeCls} ${
            aspect === 'logo' ? 'rounded-full' : 'rounded-lg'
          } overflow-hidden border border-slate-200 bg-white flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90`}
        >
          {processing ? (
            <Loader2 className="w-5 h-5 text-[#006e51] animate-spin" />
          ) : hasImage ? (
            <img
              src={value}
              alt={label}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          ) : (
            <ImagePlus className="w-5 h-5 text-slate-400" />
          )}
        </button>

        <div className="flex-1 min-w-0 w-full space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={processing}
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0b1526] text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
            >
              {processing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {processing ? 'Optimizing…' : hasImage ? 'Change photo' : 'Upload photo'}
            </button>
            {hasImage && !processing && (
              <button
                type="button"
                onClick={() => onChange('')}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500 leading-snug">
            {sizeBadge
              ? `Ready from device · ${sizeBadge} (auto-optimized)`
              : hint || 'Tap to pick from your phone or computer (JPG, PNG, WebP).'}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
      </div>

      {showUrl && (
        <input
          type="url"
          value={isDataImageUrl(value) ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Optional: paste https:// image link"
          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
        />
      )}

      {error && <p className="text-[11px] font-semibold text-rose-600">{error}</p>}
    </div>
  );
}
