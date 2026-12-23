import { ConfigProvider, theme } from 'antd';
import { useBrand } from '@/context/brandContext';

export default function Localization({ children }: any) {
  const { brand, themeMode } = useBrand();
  const isDark = themeMode === 'dark';

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: brand.primaryColor,
          colorLink: brand.primaryColor,
          fontFamily:
            "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
          borderRadius: 8,
          controlHeight: 36,
          colorBgLayout: isDark ? '#0B1120' : '#F4F6FA',
          colorBgContainer: isDark ? '#111827' : '#FFFFFF',
          colorBgElevated: isDark ? '#1E293B' : '#FFFFFF',
          colorBorderSecondary: isDark ? '#1F2937' : '#E2E8F0',
        },
        components: {
          Layout: {
            siderBg: isDark ? '#0F172A' : '#FFFFFF',
            headerBg: isDark ? '#111827' : '#FFFFFF',
            bodyBg: isDark ? '#0B1120' : '#F4F6FA',
          },
          Menu: {
            itemBorderRadius: 8,
            itemHeight: 38,
            itemMarginInline: 8,
            itemSelectedBg: isDark ? 'rgba(59, 130, 246, 0.18)' : 'rgba(0, 82, 165, 0.09)',
            itemSelectedColor: isDark ? '#93C5FD' : brand.primaryColor,
          },
          Card: {
            borderRadiusLG: 12,
          },
          Table: {
            borderRadius: 10,
            headerBg: isDark ? '#1E293B' : '#F8FAFC',
          },
          Button: {
            borderRadius: 8,
            fontWeight: 500,
          },
          Input: {
            borderRadius: 8,
          },
          Select: {
            borderRadius: 8,
          },
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
