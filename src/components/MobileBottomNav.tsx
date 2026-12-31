import { createPortal } from 'react-dom';
import type { LucideIcon } from 'lucide-react';

export interface MobileNavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  active?: boolean;
  onClick: () => void;
}

interface MobileBottomNavProps {
  items: MobileNavItem[];
  ariaLabel?: string;
  accentColor?: string;
  accentTextColor?: string;
  dark?: boolean;
  floatingDock?: boolean;
}

export function MobileBottomNav({
  items,
  ariaLabel = 'Primary mobile navigation',
  accentColor,
  accentTextColor = '#ffffff',
  dark = false,
  floatingDock = false,
}: MobileBottomNavProps) {
  const customAccent =
    accentColor && /^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : undefined;
  const gridColsClass =
    items.length >= 5 ? 'grid-cols-5' : items.length === 3 ? 'grid-cols-3' : 'grid-cols-4';
  const isDarkSurface = dark || floatingDock;

  const navContent = (
    <nav
      aria-label={ariaLabel}
      className={
        floatingDock
          ? `md:hidden fixed bottom-3 inset-x-3 z-[45] transform-gpu will-change-transform rounded-full bg-[#111827]/95 backdrop-blur-md border border-white/10 px-2 py-1.5 grid ${gridColsClass} gap-0.5 shadow-[0_12px_32px_rgba(11,21,38,0.35)]`
          : `md:hidden fixed bottom-0 inset-x-0 z-[45] transform-gpu will-change-transform backdrop-blur-md border-t px-1.5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] grid ${gridColsClass} gap-0.5 ${
              isDarkSurface
                ? 'bg-[#0d0d0f]/95 border-white/10 shadow-[0_-4px_24px_rgba(0,0,0,0.45)]'
                : 'bg-white/95 border-slate-200 shadow-[0_-4px_20px_rgba(11,21,38,0.06)]'
            }`
      }
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = Boolean(item.active);
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`relative min-h-[48px] flex flex-col items-center justify-center gap-0.5 ${
              floatingDock ? 'rounded-full' : 'rounded-2xl'
            } px-1 py-1.5 transition-colors cursor-pointer active:scale-[0.97] ${
              isActive
                ? customAccent
                  ? 'font-bold'
                  : isDarkSurface
                    ? 'bg-white/10 text-white font-bold'
                    : 'bg-[#ecfdf5] text-[#006e51] font-bold'
                : isDarkSurface
                  ? 'text-slate-400 font-semibold hover:bg-white/5 hover:text-white'
                  : 'text-slate-500 font-semibold hover:bg-slate-50 hover:text-[#0b1526]'
            }`}
            style={
              isActive && customAccent
                ? {
                    backgroundColor: isDarkSurface ? `${customAccent}28` : `${customAccent}18`,
                    color: customAccent,
                  }
                : undefined
            }
          >
            <span className="relative inline-flex items-center justify-center">
              <Icon className="w-[20px] h-[20px] stroke-[2]" />
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full font-mono text-[9px] font-bold leading-none flex items-center justify-center tabular-nums ${
                    customAccent ? '' : 'bg-[#006e51] text-white'
                  }`}
                  style={
                    customAccent
                      ? { backgroundColor: customAccent, color: accentTextColor }
                      : undefined
                  }
                >
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </span>
            <span className="text-[10.5px] leading-tight tracking-tight truncate max-w-full">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );

  if (typeof document === 'undefined') return null;
  return createPortal(navContent, document.body);
}
