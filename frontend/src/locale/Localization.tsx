import { ConfigProvider } from 'antd';
import { useBrand } from '@/context/brandContext';

export default function Localization({ children }: any) {
  const { brand } = useBrand();

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: brand.primaryColor,
          colorLink: brand.primaryColor,
          borderRadius: 6,
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
