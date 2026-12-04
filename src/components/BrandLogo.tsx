import React from 'react';

interface BrandLogoProps {
  variant?: 'dark' | 'light';
  showTagline?: boolean;
  className?: string;
  imgClassName?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  variant = 'dark',
  showTagline = true,
  className = '',
  imgClassName = 'h-[36px]',
}) => {
  const logoSrc =
    variant === 'light'
      ? '/assets/northbound-logo-white.png'
      : '/assets/northbound-logo.png';

  return (
    <div className={`flex items-center space-x-2.5 ${className}`}>
      <img
        src={logoSrc}
        alt="Northbound"
        className={`${imgClassName} w-auto object-contain transition-transform hover:scale-[1.02]`}
      />
      {showTagline && (
        <span
          className={`text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] uppercase transition-colors ${
            variant === 'light' ? 'text-slate-300' : 'text-[#475569]'
          }`}
        >
          by HBR
        </span>
      )}
    </div>
  );
};
