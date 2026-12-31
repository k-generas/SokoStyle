import { WEBSITE_TEMPLATES, type WebsiteTemplateDefinition } from '../data/websiteDefaults';

const VISUAL_TEMPLATES: WebsiteTemplateDefinition[] = WEBSITE_TEMPLATES.filter((t) =>
  Boolean(t.previewImage),
);

interface TemplateShowcaseRailProps {
  /** 'left' shows the first 6 templates; 'right' shows the remaining 6; 'all' shows all 12. */
  side: 'left' | 'right' | 'all';
  /** Direction of slow vertical drift. */
  direction: 'up' | 'down';
  /** Fade mask color matching the surrounding surface. */
  fadeColor?: string;
  /** Compact mode for tighter spaces (e.g., beside the landing phone mockup). */
  compact?: boolean;
  /** Optional custom duration in seconds (default 46s up / 52s down). */
  durationSeconds?: number;
  className?: string;
}

export function TemplateShowcaseRail({
  side,
  direction,
  fadeColor = '#f8fafc',
  compact = false,
  durationSeconds,
  className = '',
}: TemplateShowcaseRailProps) {
  const half = Math.ceil(VISUAL_TEMPLATES.length / 2);
  const subset =
    side === 'left'
      ? VISUAL_TEMPLATES.slice(0, half)
      : side === 'right'
        ? VISUAL_TEMPLATES.slice(half)
        : VISUAL_TEMPLATES;

  // Duplicate list once for seamless -50% infinite vertical looping.
  const loopItems = [...subset, ...subset];
  const animClass = direction === 'up' ? 'soko-marquee-up' : 'soko-marquee-down';

  const useAlphaMask = fadeColor === 'mask';

  return (
    <div
      aria-hidden="true"
      className={`soko-marquee-group relative overflow-hidden select-none ${className}`}
      style={
        useAlphaMask
          ? {
              maskImage:
                'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, black 12%, black 88%, transparent 100%)',
            }
          : undefined
      }
    >
      {/* Top & bottom gradient fade masks when matching a solid surface */}
      {!useAlphaMask && (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-20 z-10"
            style={{ background: `linear-gradient(to bottom, ${fadeColor}, transparent)` }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 z-10"
            style={{ background: `linear-gradient(to top, ${fadeColor}, transparent)` }}
          />
        </>
      )}

      <div
        className={`flex flex-col ${compact ? 'gap-3' : 'gap-4'} ${animClass}`}
        style={durationSeconds ? { animationDuration: `${durationSeconds}s` } : undefined}
      >
        {loopItems.map((tpl, idx) => (
          <div
            key={`${side}-${tpl.id}-${idx}`}
            className={`shrink-0 overflow-hidden border transition-transform duration-300 hover:scale-[1.02] ${
              compact ? 'rounded-xl shadow-md' : 'rounded-2xl shadow-lg shadow-slate-900/[0.06]'
            } ${
              tpl.themeMode === 'dark'
                ? 'bg-[#121215] border-slate-800/80'
                : 'bg-white border-slate-200/90'
            }`}
          >
            <div className={`relative w-full overflow-hidden ${compact ? 'aspect-[4/3]' : 'aspect-[4/3.1]'}`}>
              <img
                src={tpl.previewImage}
                alt=""
                loading="lazy"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div
              className={`flex items-center justify-between gap-2 ${
                compact ? 'px-2.5 py-1.5' : 'px-3 py-2'
              }`}
            >
              <span
                className={`font-display font-bold truncate ${
                  compact ? 'text-[10px]' : 'text-[11px]'
                } ${tpl.themeMode === 'dark' ? 'text-white' : 'text-[#0b1526]'}`}
              >
                {tpl.name}
              </span>
              <span className="flex items-center gap-1 shrink-0">
                <span
                  className={`${compact ? 'w-2 h-2' : 'w-2.5 h-2.5'} rounded-full border border-black/10`}
                  style={{ backgroundColor: tpl.accentColor }}
                />
                {!compact && (
                  <span
                    className={`text-[10px] font-semibold capitalize ${
                      tpl.themeMode === 'dark' ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    {tpl.themeMode}
                  </span>
                )}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
