import './style/app.css';

import { Suspense, lazy } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import store from '@/redux/store';
import PageLoader from '@/components/PageLoader';
import { BrandProvider } from '@/context/brandContext';

const CacaoErpOs = lazy(() => import('./apps/CacaoErpOs'));

export default function RoutApp() {
  return (
    <BrowserRouter>
      <Provider store={store}>
        <BrandProvider>
          <Suspense fallback={<PageLoader />}>
            <CacaoErpOs />
          </Suspense>
        </BrandProvider>
      </Provider>
    </BrowserRouter>
  );
}
