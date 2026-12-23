import './style/app.css';

import { Suspense, lazy } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import store from '@/redux/store';
import PageLoader from '@/components/PageLoader';
import { BrandProvider } from '@/context/brandContext';
import { PWAProvider } from '@/context/pwaContext';

const CacaoErpOs = lazy(() => import('./apps/CacaoErpOs'));

export default function RoutApp() {
  return (
    <BrowserRouter>
      <Provider store={store}>
        <BrandProvider>
          <PWAProvider>
            <Suspense fallback={<PageLoader />}>
              <CacaoErpOs />
            </Suspense>
          </PWAProvider>
        </BrandProvider>
      </Provider>
    </BrowserRouter>
  );
}
