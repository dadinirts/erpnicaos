import { useEffect, useMemo, useState } from 'react';
import { useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Avatar, Breadcrumb, Button, Dropdown, Layout, Tag, Tooltip } from 'antd';
import {
  LogoutOutlined,
  ToolOutlined,
  UserOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  MenuOutlined,
  SearchOutlined,
  PlusOutlined,
  MoonOutlined,
  SunOutlined,
  ContainerOutlined,
  FileOutlined,
  CustomerServiceOutlined,
  ProductOutlined,
  ShoppingOutlined,
  CoffeeOutlined,
} from '@ant-design/icons';

import { selectCurrentAdmin } from '@/redux/auth/selectors';
import { FILE_BASE_URL } from '@/config/serverApiConfig';
import { useAppContext } from '@/context/appContext';
import { useBrand } from '@/context/brandContext';
import useLanguage from '@/locale/useLanguage';
import useResponsive from '@/hooks/useResponsive';
import CommandPalette from '@/components/CommandPalette';
import { PWAInstallButton } from '@/components/PWAInstallPrompt';

const { Header } = Layout;

const ROUTE_LABELS: Record<string, string> = {
  dashboard: 'Dashboard',
  customer: 'Clientes',
  lead: 'Leads',
  salesorder: 'Órdenes de Venta',
  invoice: 'Facturas',
  payment: 'Pagos',
  mode: 'Modos de Pago',
  taxes: 'Impuestos',
  product: 'Productos',
  productcategory: 'Categorías',
  inventorystock: 'Inventario',
  pos: 'POS',
  quote: 'Cotizaciones',
  settings: 'Configuración',
  edit: 'Editar',
  profile: 'Perfil',
  about: 'Acerca de',
  create: 'Crear',
  read: 'Detalle',
  update: 'Actualizar',
  pay: 'Registrar pago',
  company_settings: 'Identidad y Empresa',
  general_settings: 'General',
  company_logo: 'Logo',
  currency_settings: 'Moneda',
  finance_settings: 'Finanzas',
};

export default function HeaderContent({
  onOpenMobileMenu,
}: {
  onOpenMobileMenu?: () => void;
}) {
  const currentAdmin: any = useSelector(selectCurrentAdmin);
  const translate = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const { isMobile }: any = useResponsive();
  const { state: stateApp, appContextAction } = useAppContext();
  const { isNavMenuClose } = stateApp;
  const { navMenu } = appContextAction;
  const { themeMode, toggleThemeMode } = useBrand();
  const [paletteOpen, setPaletteOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const breadcrumbItems = useMemo(() => {
    const segments = location.pathname.split('/').filter(Boolean);
    if (segments.length === 0 || (segments.length === 1 && segments[0] === 'dashboard')) {
      return [{ title: translate('dashboard') }];
    }
    const items: Array<{ title: React.ReactNode }> = [
      { title: <Link to="/dashboard">{translate('dashboard')}</Link> },
    ];
    segments.forEach((seg, idx) => {
      const label = ROUTE_LABELS[seg] || (seg.length > 16 ? 'Registro' : seg);
      const isLast = idx === segments.length - 1;
      items.push({ title: isLast ? label : label });
    });
    return items;
  }, [location.pathname, translate]);

  const avatarSrc = currentAdmin?.photo
    ? /^https?:\/\//i.test(currentAdmin.photo)
      ? currentAdmin.photo
      : FILE_BASE_URL + currentAdmin.photo
    : undefined;

  const quickCreateItems = [
    {
      key: 'invoice',
      icon: <ContainerOutlined />,
      label: 'Nueva Factura',
      onClick: () => navigate('/invoice/create'),
    },
    {
      key: 'quote',
      icon: <FileOutlined />,
      label: 'Nueva Cotización',
      onClick: () => navigate('/quote/create'),
    },
    { type: 'divider' as const },
    {
      key: 'customer',
      icon: <CustomerServiceOutlined />,
      label: 'Clientes',
      onClick: () => navigate('/customer'),
    },
    {
      key: 'product',
      icon: <ProductOutlined />,
      label: 'Productos',
      onClick: () => navigate('/product'),
    },
    {
      key: 'salesorder',
      icon: <ShoppingOutlined />,
      label: 'Órdenes de Venta',
      onClick: () => navigate('/salesorder'),
    },
    { type: 'divider' as const },
    {
      key: 'pos',
      icon: <CoffeeOutlined />,
      label: 'Abrir POS',
      onClick: () => navigate('/pos'),
    },
  ];

  const profileMenuItems = [
    {
      key: 'ProfileDropdown',
      label: (
        <div className="profileDropdown" onClick={() => navigate('/profile')}>
          <Avatar
            size={42}
            src={avatarSrc}
            style={{
              color: '#FFFFFF',
              backgroundColor: 'var(--brand-primary)',
              flexShrink: 0,
            }}
          >
            {currentAdmin?.name?.charAt(0)?.toUpperCase() || 'A'}
          </Avatar>
          <div className="profileDropdownInfo">
            <p>
              {currentAdmin?.name} {currentAdmin?.surname}
            </p>
            <p>{currentAdmin?.email}</p>
            {currentAdmin?.role && (
              <Tag color="blue" style={{ width: 'fit-content', marginTop: 4 }}>
                {currentAdmin.role}
              </Tag>
            )}
          </div>
        </div>
      ),
    },
    { type: 'divider' as const },
    {
      icon: <UserOutlined />,
      key: 'settingProfile',
      label: <Link to="/profile">{translate('profile_settings')}</Link>,
    },
    {
      icon: <ToolOutlined />,
      key: 'settingApp',
      label: <Link to="/settings">{translate('app_settings')}</Link>,
    },
    { type: 'divider' as const },
    {
      icon: <LogoutOutlined />,
      key: 'logout',
      danger: true,
      label: <Link to="/logout">{translate('logout')}</Link>,
    },
  ];

  return (
    <>
      <Header className="app-header">
        <div className="header-left">
          {isMobile ? (
            <Button
              type="text"
              aria-label="Abrir menú de navegación"
              icon={<MenuOutlined style={{ fontSize: 18 }} />}
              onClick={() => onOpenMobileMenu?.()}
            />
          ) : (
            <Tooltip title={isNavMenuClose ? 'Expandir menú' : 'Contraer menú'}>
              <Button
                type="text"
                aria-label={isNavMenuClose ? 'Expandir menú' : 'Contraer menú'}
                icon={isNavMenuClose ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={() => navMenu.collapse()}
              />
            </Tooltip>
          )}
          <Breadcrumb
            items={breadcrumbItems}
            style={{
              fontSize: 13,
              fontWeight: 500,
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              textOverflow: 'ellipsis',
            }}
          />
        </div>

        <div className="header-right">
          <PWAInstallButton />

          <button
            type="button"
            className="header-search-trigger"
            onClick={() => setPaletteOpen(true)}
            aria-label="Abrir búsqueda rápida"
          >
            <SearchOutlined />
            <span className="header-search-label">Buscar...</span>
            <span className="kbd-hint">Ctrl K</span>
          </button>

          <Dropdown menu={{ items: quickCreateItems }} trigger={['click']} placement="bottomRight">
            <Button type="primary" icon={<PlusOutlined />}>
              {!isMobile && 'Nuevo'}
            </Button>
          </Dropdown>

          <Tooltip title={themeMode === 'dark' ? 'Modo claro' : 'Modo oscuro'}>
            <Button
              type="text"
              aria-label={themeMode === 'dark' ? 'Activar modo claro' : 'Activar modo oscuro'}
              icon={themeMode === 'dark' ? <SunOutlined /> : <MoonOutlined />}
              onClick={toggleThemeMode}
            />
          </Tooltip>

          <Dropdown
            menu={{ items: profileMenuItems as any }}
            trigger={['click']}
            placement="bottomRight"
          >
            <Avatar
              src={avatarSrc}
              size={36}
              style={{
                color: '#FFFFFF',
                backgroundColor: 'var(--brand-primary)',
                cursor: 'pointer',
                fontWeight: 600,
              }}
            >
              {currentAdmin?.name?.charAt(0)?.toUpperCase() || 'A'}
            </Avatar>
          </Dropdown>
        </div>
      </Header>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}
