interface SokoLogoProps {
  className?: string;
  size?: 'sm' | 'md';
}

export function SokoLogo({ className = '', size = 'md' }: SokoLogoProps) {
  const iconSize = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-[17px]' : 'text-[19px]';

  return (
    <span className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}>
      <svg
        viewBox="0 0 36 36"
        className={`${iconSize} shrink-0`}
        aria-hidden="true"
      >
        <rect x="2" y="2" width="32" height="32" rx="10" fill="#006e51" />
        <path
          d="M11 13.5C11 11.567 12.567 10 14.5 10H22.5C23.8807 10 25 11.1193 25 12.5C25 13.8807 23.8807 15 22.5 15H15.5C13.567 15 12 16.567 12 18.5C12 20.433 13.567 22 15.5 22H21.5C23.433 22 25 23.567 25 25.5"
          fill="none"
          stroke="#19c35b"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <circle cx="24" cy="25" r="2.6" fill="#ffffff" />
      </svg>
      <span className={`font-display ${textSize} font-extrabold tracking-[-0.03em] leading-none`}>
        <span className="text-[#0b1526]">Soko</span>
        <span className="text-[#19c35b]">Style</span>
      </span>
    </span>
  );
}
