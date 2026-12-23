import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSelector } from 'react-redux';
import { selectCompanySettings } from '@/redux/settings/selectors';
import { FILE_BASE_URL } from '@/config/serverApiConfig';

export type ThemeMode = 'light' | 'dark';

export interface BrandConfig {
  name: string;
  tagline: string;
  primaryColor: string;
  logoUrl: string;
}

export const DEFAULT_BRAND: BrandConfig = {
  name: 'CACAO ERP',
  tagline: 'Sistema Integral ERP & CRM',
  primaryColor: '#0052A5',
  logoUrl: '',
};

const THEME_STORAGE_KEY = 'cacao_theme_mode';
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function normalizeHexColor(value: unknown): string {
  if (typeof value === 'string' && HEX_COLOR_RE.test(value.trim())) {
    return value.trim();
  }
  return DEFAULT_BRAND.primaryColor;
}

export function resolveLogoUrl(rawLogo: unknown): string {
  if (typeof rawLogo !== 'string') return '';
  const trimmed = rawLogo.trim();
  if (!trimmed || trimmed === 'public/uploads/setting/company-logo.png') return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${FILE_BASE_URL || ''}${trimmed}`;
}

function getInitialThemeMode(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  return saved === 'dark' ? 'dark' : 'light';
}

interface BrandContextValue {
  brand: BrandConfig;
  setSetupBrand: (partial: Partial<BrandConfig>) => void;
  themeMode: ThemeMode;
  toggleThemeMode: () => void;
}

const BrandContext = createContext<BrandContextValue>({
  brand: DEFAULT_BRAND,
  setSetupBrand: () => {},
  themeMode: 'light',
  toggleThemeMode: () => {},
});

export function BrandProvider({ children }: { children: ReactNode }) {
  const [setupBrand, setSetupBrandState] = useState<Partial<BrandConfig>>({});
  const [themeMode, setThemeMode] = useState<ThemeMode>(getInitialThemeMode);
  const companySettings = useSelector(selectCompanySettings) as Record<string, unknown> | undefined;

  const setSetupBrand = (partial: Partial<BrandConfig>) => {
    setSetupBrandState((prev) => ({ ...prev, ...partial }));
  };

  const toggleThemeMode = () => {
    setThemeMode((prev) => {
      const next: ThemeMode = prev === 'light' ? 'dark' : 'light';
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      }
      return next;
    });
  };

  const brand = useMemo<BrandConfig>(() => {
    const rawName =
      typeof companySettings?.company_name === 'string' ? companySettings.company_name.trim() : '';
    const validSettingsName = rawName && rawName !== 'COMPANY Name' ? rawName : '';

    const name = validSettingsName || setupBrand.name?.trim() || DEFAULT_BRAND.name;
    const tagline =
      (typeof companySettings?.company_tagline === 'string' &&
        companySettings.company_tagline.trim()) ||
      setupBrand.tagline?.trim() ||
      DEFAULT_BRAND.tagline;
    const primaryColor = normalizeHexColor(
      companySettings?.company_primary_color || setupBrand.primaryColor
    );
    const logoUrl = resolveLogoUrl(companySettings?.company_logo || setupBrand.logoUrl);

    return { name, tagline, primaryColor, logoUrl };
  }, [companySettings, setupBrand]);

  useEffect(() => {
    document.title = `${brand.name} | ${brand.tagline}`;
    document.documentElement.style.setProperty('--brand-primary', brand.primaryColor);
  }, [brand]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        themeMode === 'dark' ? '#0F172A' : brand.primaryColor
      );
    }
  }, [themeMode, brand.primaryColor]);

  const value = useMemo(
    () => ({ brand, setSetupBrand, themeMode, toggleThemeMode }),
    [brand, themeMode]
  );

  return <BrandContext.Provider value={value}>{children}</BrandContext.Provider>;
}

export function useBrand() {
  return useContext(BrandContext);
}
