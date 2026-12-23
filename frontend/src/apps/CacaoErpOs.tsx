import { lazy, Suspense, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { Alert, Button } from 'antd';
import { selectAuth } from '@/redux/auth/selectors';
import { AppContextProvider } from '@/context/appContext';
import { useBrand, type BrandConfig } from '@/context/brandContext';
import PageLoader from '@/components/PageLoader';
import AuthRouter from '@/router/AuthRouter';
import Localization from '@/locale/Localization';
import { request } from '@/request';

const ErpApp = lazy(() => import('./ErpApp'));

const DefaultApp = () => (
  <Localization>
    <AppContextProvider>
      <Suspense fallback={<PageLoader />}>
        <ErpApp />
      </Suspense>
    </AppContextProvider>
  </Localization>
);

export default function CacaoErpOs() {
  const { isLoggedIn }: any = useSelector(selectAuth);
  const { setSetupBrand } = useBrand();
  const navigate = useNavigate();
  const [installChecked, setInstallChecked]: any = useState(false);
  const [setupError, setSetupError]: any = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await request.setupStatus();
        if (cancelled) return;

        if (!res || !res.success) {
          setInstallChecked(true);
          setSetupError({
            type: 'unreachable',
            message:
              res?.message ||
              'No se pudo conectar con la API del backend. Verifica que el servidor esté activo.',
          });
          return;
        }

        const result =
          (res.result as {
            installed?: boolean;
            configured?: boolean;
            connected?: boolean;
            connectionError?: string;
            branding?: Partial<BrandConfig>;
          } | undefined) ?? {};

        if (result.branding) {
          setSetupBrand(result.branding);
        }

        const installed = !!result.installed;
        const configured = result.configured;
        const connected = result.connected;

        setInstallChecked(true);

        if (installed) {
          return;
        }

        if (!configured) {
          setSetupError({
            type: 'not_configured',
            message: result.connectionError || 'La variable de entorno DATABASE_URL no está configurada.',
          });
          return;
        }

        if (!connected) {
          setSetupError({
            type: 'not_connected',
            message: result.connectionError || 'No se puede conectar a PostgreSQL.',
          });
          return;
        }

        navigate('/setup', { replace: true });
      } catch {
        if (cancelled) return;
        setInstallChecked(true);
        setSetupError({
          type: 'unreachable',
          message:
            'No se pudo conectar con la API del backend. Verifica que el servidor esté activo.',
        });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  if (!installChecked) {
    return <PageLoader />;
  }

  if (setupError) {
    return (
      <div style={{ padding: 40, maxWidth: 560, margin: '0 auto', textAlign: 'center' }}>
        <Alert
          type="error"
          message={setupError.type === 'unreachable' ? 'Backend no disponible' : 'Configuración pendiente'}
          description={setupError.message}
          showIcon
        />
        {(setupError.type === 'not_configured' || setupError.type === 'not_connected') && (
          <Button type="primary" onClick={() => window.location.reload()} style={{ marginTop: 16 }}>
            Reintentar
          </Button>
        )}
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <Localization>
        <AuthRouter />
      </Localization>
    );
  }

  return <DefaultApp />;
}
