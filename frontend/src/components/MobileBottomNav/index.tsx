import { useLocation, useNavigate } from 'react-router-dom';
import {
  HomeOutlined,
  ContainerOutlined,
  CoffeeOutlined,
  CustomerServiceOutlined,
  MenuOutlined,
} from '@ant-design/icons';
import useResponsive from '@/hooks/useResponsive';

interface MobileBottomNavProps {
  onOpenMenu: () => void;
}

export default function MobileBottomNav({ onOpenMenu }: MobileBottomNavProps) {
  const { isMobile }: any = useResponsive();
  const location = useLocation();
  const navigate = useNavigate();

  if (!isMobile) return null;

  const path = location.pathname;
  const isHome = path === '/' || path.startsWith('/dashboard');
  const isInvoice = path.startsWith('/invoice');
  const isPos = path.startsWith('/pos');
  const isCustomer = path.startsWith('/customer');

  return (
    <nav className="mobile-bottom-nav" aria-label="Navegación principal móvil">
      <button
        type="button"
        className={`mobile-nav-btn ${isHome ? 'is-active' : ''}`}
        onClick={() => navigate('/dashboard')}
        aria-current={isHome ? 'page' : undefined}
      >
        <HomeOutlined />
        <span>Inicio</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-btn ${isInvoice ? 'is-active' : ''}`}
        onClick={() => navigate('/invoice')}
        aria-current={isInvoice ? 'page' : undefined}
      >
        <ContainerOutlined />
        <span>Facturas</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-btn mobile-nav-btn--pos ${isPos ? 'is-active' : ''}`}
        onClick={() => navigate('/pos')}
        aria-current={isPos ? 'page' : undefined}
      >
        <span className="mobile-nav-pos-pill">
          <CoffeeOutlined />
        </span>
        <span>POS</span>
      </button>

      <button
        type="button"
        className={`mobile-nav-btn ${isCustomer ? 'is-active' : ''}`}
        onClick={() => navigate('/customer')}
        aria-current={isCustomer ? 'page' : undefined}
      >
        <CustomerServiceOutlined />
        <span>Clientes</span>
      </button>

      <button
        type="button"
        className="mobile-nav-btn"
        onClick={onOpenMenu}
        aria-label="Abrir menú completo"
      >
        <MenuOutlined />
        <span>Menú</span>
      </button>
    </nav>
  );
}
