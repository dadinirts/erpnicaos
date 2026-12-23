import { useLayoutEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Layout } from 'antd';

import Navigation from '@/apps/Navigation/NavigationContainer';
import HeaderContent from '@/apps/Header/HeaderContainer';
import PageLoader from '@/components/PageLoader';
import OfflineBanner from '@/components/OfflineBanner';
import MobileBottomNav from '@/components/MobileBottomNav';
import { PWAMobileBanner } from '@/components/PWAInstallPrompt';
import { settingsAction } from '@/redux/settings/actions';
import { selectSettings } from '@/redux/settings/selectors';
import AppRouter from '@/router/AppRouter';
import useResponsive from '@/hooks/useResponsive';

export default function ErpCrmApp() {
  const { Content } = Layout;
  const { isMobile }: any = useResponsive();
  const dispatch: any = useDispatch();
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  useLayoutEffect(() => {
    dispatch(settingsAction.list({ entity: 'setting' }));
  }, []);

  const { isSuccess: settingIsloaded }: any = useSelector(selectSettings);

  if (!settingIsloaded) return <PageLoader />;

  return (
    <Layout hasSider style={{ minHeight: '100dvh' }}>
      <Navigation
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
      />
      <Layout style={{ minWidth: 0 }}>
        <OfflineBanner />
        <HeaderContent onOpenMobileMenu={() => setMobileDrawerOpen(true)} />
        <Content
          style={{
            margin: '0 auto',
            width: '100%',
            maxWidth: isMobile ? 'none' : 1440,
            padding: isMobile
              ? '16px 14px calc(88px + env(safe-area-inset-bottom, 0px))'
              : '24px 28px 28px',
          }}
        >
          <AppRouter />
        </Content>
      </Layout>
      <PWAMobileBanner />
      <MobileBottomNav onOpenMenu={() => setMobileDrawerOpen(true)} />
    </Layout>
  );
}
