import { useState, useEffect } from 'react';
import { useBrand } from '@/context/brandContext';

interface BrandLogoProps {
  compact?: boolean;
  showTagline?: boolean;
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

const SIZE_MAP = {
  sm: { icon: 34, fontSize: 16, taglineSize: 10 },
  md: { icon: 40, fontSize: 20, taglineSize: 11 },
  lg: { icon: 52, fontSize: 28, taglineSize: 13 },
};

export default function BrandLogo({
  compact = false,
  showTagline = false,
  size = 'sm',
  inverted = false,
}: BrandLogoProps) {
  const { brand } = useBrand();
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [brand.logoUrl]);

  const dims = SIZE_MAP[size];
  const hasCustomLogo = Boolean(brand.logoUrl) && !imgFailed;
  const iconBg = inverted ? '#FFFFFF' : brand.primaryColor;
  const iconBean = inverted ? brand.primaryColor : '#FFFFFF';
  const iconAccent = inverted ? '#8B4513' : '#8B4513';
  const iconRib = inverted ? '#FFFFFF' : brand.primaryColor;

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: compact ? 0 : size === 'lg' ? 14 : 10,
        minWidth: 0,
      }}
    >
      {hasCustomLogo ? (
        <img
          src={brand.logoUrl}
          alt={brand.name}
          onError={() => setImgFailed(true)}
          style={{
            height: dims.icon,
            width: compact ? dims.icon : 'auto',
            maxWidth: compact ? dims.icon : size === 'lg' ? 220 : 170,
            objectFit: 'contain',
            display: 'block',
            borderRadius: 6,
          }}
        />
      ) : (
        <svg
          width={dims.icon}
          height={dims.icon}
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          style={{ flexShrink: 0, display: 'block' }}
        >
          <rect width="36" height="36" rx="9" fill={iconBg} />
          <path
            d="M18 6.5C12.8 10.6 10.5 14.9 10.5 18.9C10.5 23.6 13.7 27.6 18 29.5C22.3 27.6 25.5 23.6 25.5 18.9C25.5 14.9 23.2 10.6 18 6.5Z"
            fill={iconBean}
          />
          <path
            d="M18 10.4V25.6"
            stroke={iconAccent}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M14.3 15.2C15.6 15.6 16.8 16.5 18 17.6C19.2 16.5 20.4 15.6 21.7 15.2"
            stroke={iconRib}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M13.9 20.5C15.4 20.8 16.8 21.5 18 22.6C19.2 21.5 20.6 20.8 22.1 20.5"
            stroke={iconRib}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}

      {!compact && !hasCustomLogo && (
        <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15, minWidth: 0 }}>
          <span
            style={{
              fontSize: dims.fontSize,
              fontWeight: 800,
              letterSpacing: '-0.025em',
              color: inverted ? '#FFFFFF' : 'var(--text-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {brand.name}
          </span>
          {showTagline && (
            <span
              style={{
                fontSize: dims.taglineSize,
                fontWeight: 500,
                color: inverted ? 'rgba(255,255,255,0.78)' : 'var(--text-muted)',
                marginTop: 2,
              }}
            >
              {brand.tagline}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
