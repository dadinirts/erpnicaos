import { useLayoutEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Layout } from 'antd';

import Navigation from '@/apps/Navigation/NavigationContainer';
import HeaderContent from '@/apps/Header/HeaderContainer';
import PageLoader from '@/components/PageLoader';
import { settingsAction } from '@/redux/settings/actions';
import { selectSettings } from '@/redux/settings/selectors';
import AppRouter from '@/router/AppRouter';
import useResponsive from '@/hooks/useResponsive';

export default function ErpCrmApp() {
  const { Content } = Layout;
  const { isMobile }: any = useResponsive();
  const dispatch: any = useDispatch();

  useLayoutEffect(() => {
    dispatch(settingsAction.list({ entity: 'setting' }));
  }, []);

  const { isSuccess: settingIsloaded }: any = useSelector(selectSettings);

  if (!settingIsloaded) return <PageLoader />;

  return (
    <Layout hasSider style={{ minHeight: '100vh' }}>
      <Navigation />
      <Layout style={{ minWidth: 0 }}>
        <HeaderContent />
        <Content
          style={{
            margin: '0 auto',
            width: '100%',
            maxWidth: isMobile ? 'none' : 1440,
            padding: isMobile ? '16px' : '24px 28px',
          }}
        >
          <AppRouter />
        </Content>
      </Layout>
    </Layout>
  );
}
