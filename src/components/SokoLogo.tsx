interface SokoLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  layout?: 'horizontal' | 'stacked';
  variant?: 'light' | 'dark';
}

export function SokoLogo({
  className = '',
  size = 'md',
  layout = 'horizontal',
  variant = 'light',
}: SokoLogoProps) {
  const iconHeight =
    size === 'lg' ? 'h-14' : size === 'sm' ? 'h-8' : 'h-10';
  const textSize =
    size === 'lg' ? 'text-[22px]' : size === 'sm' ? 'text-[19px]' : 'text-[22px]';
  const layoutClasses =
    layout === 'stacked' ? 'flex-col gap-2 items-center' : 'items-center gap-2';
  const primaryText = variant === 'dark' ? 'text-white' : 'text-[#0b1526]';

  return (
    <span className={`inline-flex ${layoutClasses} select-none whitespace-nowrap shrink-0 ${className}`}>
      <img
        src="/sokostyle-icon.png?v=2"
        alt=""
        className={`${iconHeight} w-auto object-contain shrink-0`}
        aria-hidden="true"
      />
      <span className={`font-display ${textSize} font-extrabold tracking-[-0.03em] leading-none`}>
        <span className={primaryText}>Soko</span>
        <span className="text-[#19c35b]">Style</span>
      </span>
    </span>
  );
}
