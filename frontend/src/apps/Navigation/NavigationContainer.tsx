import { useState, useEffect, useMemo } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button, Drawer, Layout, Menu } from 'antd';
import {
  SettingOutlined,
  CustomerServiceOutlined,
  ContainerOutlined,
  DashboardOutlined,
  CreditCardOutlined,
  MenuOutlined,
  FileOutlined,
  ShopOutlined,
  WalletOutlined,
  ReconciliationOutlined,
  ProductOutlined,
  TeamOutlined,
  UserSwitchOutlined,
  DatabaseOutlined,
  ShoppingOutlined,
  CoffeeOutlined,
} from '@ant-design/icons';

import { useAppContext } from '@/context/appContext';
import { useBrand } from '@/context/brandContext';
import useLanguage from '@/locale/useLanguage';
import BrandLogo from '@/components/BrandLogo';
import useResponsive from '@/hooks/useResponsive';

const { Sider } = Layout;

function resolveSelectedKey(pathname: string): string {
  const clean = pathname.replace(/^\/+/, '');
  if (!clean || clean === 'dashboard') return 'dashboard';
  if (clean.startsWith('payment/mode')) return 'paymentMode';
  if (clean.startsWith('settings')) return 'generalSettings';
  if (clean.startsWith('pos')) return 'pos';
  return clean.split('/')[0];
}

export default function Navigation() {
  const { isMobile }: any = useResponsive();
  return isMobile ? <MobileSidebar /> : <Sidebar />;
}

function Sidebar({ isMobile = false, onNavigate }: { isMobile?: boolean; onNavigate?: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const translate = useLanguage();
  const { themeMode } = useBrand();
  const { state: stateApp, appContextAction } = useAppContext();
  const { isNavMenuClose } = stateApp;
  const { navMenu } = appContextAction;
  const [selectedKey, setSelectedKey] = useState(() => resolveSelectedKey(location.pathname));

  useEffect(() => {
    setSelectedKey(resolveSelectedKey(location.pathname));
  }, [location.pathname]);

  const collapsed = isMobile ? false : Boolean(isNavMenuClose);

  const items = useMemo(
    () => [
      {
        type: 'group' as const,
        label: collapsed ? '' : 'Principal',
        children: [
          {
            key: 'dashboard',
            icon: <DashboardOutlined />,
            label: <Link to="/dashboard">{translate('dashboard')}</Link>,
          },
        ],
      },
      {
        type: 'group' as const,
        label: collapsed ? '' : 'Comercial & CRM',
        children: [
          {
            key: 'customer',
            icon: <CustomerServiceOutlined />,
            label: <Link to="/customer">{translate('customers')}</Link>,
          },
          {
            key: 'lead',
            icon: <UserSwitchOutlined />,
            label: <Link to="/lead">{translate('leads')}</Link>,
          },
          {
            key: 'quote',
            icon: <FileOutlined />,
            label: <Link to="/quote">{translate('quotes')}</Link>,
          },
          {
            key: 'salesorder',
            icon: <ShoppingOutlined />,
            label: <Link to="/salesorder">{translate('sales_orders')}</Link>,
          },
        ],
      },
      {
        type: 'group' as const,
        label: collapsed ? '' : 'Finanzas',
        children: [
          {
            key: 'invoice',
            icon: <ContainerOutlined />,
            label: <Link to="/invoice">{translate('invoices')}</Link>,
          },
          {
            key: 'payment',
            icon: <CreditCardOutlined />,
            label: <Link to="/payment">{translate('payments')}</Link>,
          },
          {
            key: 'paymentMode',
            icon: <WalletOutlined />,
            label: <Link to="/payment/mode">{translate('payments_mode')}</Link>,
          },
          {
            key: 'taxes',
            icon: <ShopOutlined />,
            label: <Link to="/taxes">{translate('taxes')}</Link>,
          },
        ],
      },
      {
        type: 'group' as const,
        label: collapsed ? '' : 'Inventario & POS',
        children: [
          {
            key: 'product',
            icon: <ProductOutlined />,
            label: <Link to="/product">{translate('products')}</Link>,
          },
          {
            key: 'productcategory',
            icon: <TeamOutlined />,
            label: <Link to="/productcategory">{translate('products_category')}</Link>,
          },
          {
            key: 'inventorystock',
            icon: <DatabaseOutlined />,
            label: <Link to="/inventorystock">{translate('inventory_stock')}</Link>,
          },
          {
            key: 'pos',
            icon: <CoffeeOutlined />,
            label: <Link to="/pos">{translate('pos')}</Link>,
          },
        ],
      },
      {
        type: 'group' as const,
        label: collapsed ? '' : 'Sistema',
        children: [
          {
            key: 'generalSettings',
            icon: <SettingOutlined />,
            label: <Link to="/settings">{translate('settings')}</Link>,
          },
          {
            key: 'about',
            icon: <ReconciliationOutlined />,
            label: <Link to="/about">{translate('about')}</Link>,
          },
        ],
      },
    ],
    [collapsed, translate]
  );

  return (
    <Sider
      collapsible={!isMobile}
      collapsed={collapsed}
      collapsedWidth={72}
      trigger={null}
      onCollapse={() => navMenu.collapse()}
      className="navigation"
      width={248}
      theme={themeMode}
    >
      <div
        className={`navigation-logo ${collapsed ? 'navigation-logo--compact' : ''}`}
        onClick={() => {
          navigate('/');
          onNavigate?.();
        }}
      >
        <BrandLogo compact={collapsed} size="sm" />
      </div>
      <Menu
        items={items as any}
        mode="inline"
        theme={themeMode}
        selectedKeys={[selectedKey]}
        onClick={() => onNavigate?.()}
        style={{ paddingTop: 8, paddingBottom: 32 }}
      />
    </Sider>
  );
}

function MobileSidebar() {
  const [visible, setVisible] = useState(false);

  return (
    <>
      <Button
        type="text"
        size="middle"
        aria-label="Abrir menú de navegación"
        icon={<MenuOutlined style={{ fontSize: 18 }} />}
        onClick={() => setVisible(true)}
        style={{
          position: 'fixed',
          top: 14,
          left: 12,
          zIndex: 95,
          background: 'var(--surface-card)',
          border: '1px solid var(--border-subtle)',
        }}
      />
      <Drawer
        width={256}
        placement="left"
        closable={false}
        onClose={() => setVisible(false)}
        open={visible}
        styles={{ body: { padding: 0, background: 'var(--surface-sidebar)' } }}
      >
        <Sidebar isMobile onNavigate={() => setVisible(false)} />
      </Drawer>
    </>
  );
}
