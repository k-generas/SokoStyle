import { useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Zap, type LucideIcon } from 'lucide-react';

export interface QuickActionItem {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  tone?: 'brand' | 'neutral' | 'dark';
  onClick: () => void;
}

interface QuickActionsSheetProps {
  title?: string;
  subtitle?: string;
  actions: QuickActionItem[];
  hasBottomNav?: boolean;
}

export function QuickActionsSheet({
  title = 'Quick Actions',
  subtitle = 'Jump directly to common tasks',
  actions,
  hasBottomNav = true,
}: QuickActionsSheetProps) {
  const [open, setOpen] = useState(false);

  if (actions.length === 0) return null;

  const fabBottomClass = hasBottomNav
    ? 'bottom-[calc(76px+env(safe-area-inset-bottom,0px))] md:bottom-6'
    : 'bottom-[calc(20px+env(safe-area-inset-bottom,0px))] md:bottom-6';

  if (typeof document === 'undefined') return null;

  return createPortal(
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={open}
        aria-label="Open quick actions"
        className={`fixed ${fabBottomClass} left-4 z-[44] transform-gpu will-change-transform h-11 px-4 rounded-full bg-[#006e51] hover:bg-[#005841] active:scale-[0.97] text-white font-display text-[13px] font-bold shadow-[0_8px_24px_rgba(0,110,81,0.32)] inline-flex items-center gap-1.5 transition-all cursor-pointer`}
      >
        <Zap className="w-4 h-4 fill-[#4ade80] text-[#4ade80] shrink-0" />
        <span className="whitespace-nowrap">Quick Actions</span>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-end justify-center md:justify-start"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <div
            className="fixed inset-0 bg-[#0b1526]/45 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          />
          <div className="relative z-10 w-full md:w-[360px] md:ml-4 md:mb-[76px] bg-white rounded-t-3xl md:rounded-2xl border border-slate-200 shadow-2xl overflow-hidden max-h-[80dvh] flex flex-col">
            <div className="md:hidden w-10 h-1.5 bg-slate-200 rounded-full mx-auto mt-3 shrink-0" />

            <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between gap-3 shrink-0">
              <div>
                <h2 className="font-display text-base font-extrabold text-[#0b1526] flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-[#006e51] fill-[#19c35b]/25" />
                  <span>{title}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close quick actions"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0b1526] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto grid grid-cols-2 gap-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {actions.map((action) => {
                const Icon = action.icon;
                const iconWrapClass =
                  action.tone === 'brand'
                    ? 'bg-[#006e51] text-white'
                    : action.tone === 'dark'
                      ? 'bg-[#0b1526] text-[#19c35b]'
                      : 'bg-[#ecfdf5] text-[#006e51]';
                return (
                  <button
                    key={action.id}
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      action.onClick();
                    }}
                    className="min-h-[84px] p-3.5 rounded-2xl border border-slate-200 bg-white hover:border-[#006e51]/50 hover:bg-[#f8fafc] active:scale-[0.98] text-left flex flex-col justify-between gap-2 transition-all cursor-pointer"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${iconWrapClass}`}
                    >
                      <Icon className="w-[18px] h-[18px]" />
                    </span>
                    <div>
                      <p className="text-[13px] font-bold text-[#0b1526] leading-snug">
                        {action.label}
                      </p>
                      <p className="text-[11px] text-slate-500 leading-tight mt-0.5 line-clamp-2">
                        {action.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>,
    document.body,
  );
}
