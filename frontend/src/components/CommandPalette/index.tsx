import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { Input, Modal, Tag, Typography } from 'antd';
import {
  SearchOutlined,
  DashboardOutlined,
  CustomerServiceOutlined,
  UserSwitchOutlined,
  ShoppingOutlined,
  ContainerOutlined,
  CreditCardOutlined,
  WalletOutlined,
  ShopOutlined,
  ProductOutlined,
  TeamOutlined,
  DatabaseOutlined,
  CoffeeOutlined,
  FileOutlined,
  SettingOutlined,
  ReconciliationOutlined,
  UserOutlined,
  PlusOutlined,
  MoonOutlined,
  SunOutlined,
} from '@ant-design/icons';
import { useBrand } from '@/context/brandContext';
import useLanguage from '@/locale/useLanguage';

const { Text } = Typography;

interface PaletteItem {
  id: string;
  label: string;
  group: 'Acciones rápidas' | 'Módulos';
  icon: ReactNode;
  keywords: string;
  action: () => void;
}

export default function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const translate = useLanguage();
  const { themeMode, toggleThemeMode } = useBrand();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<PaletteItem[]>(() => {
    const go = (path: string) => () => {
      navigate(path);
      onClose();
    };
    return [
      {
        id: 'new-invoice',
        label: 'Nueva factura',
        group: 'Acciones rápidas',
        icon: <PlusOutlined />,
        keywords: 'crear invoice factura billing nueva',
        action: go('/invoice/create'),
      },
      {
        id: 'new-quote',
        label: 'Nueva cotización',
        group: 'Acciones rápidas',
        icon: <PlusOutlined />,
        keywords: 'crear quote cotizacion presupuesto nueva',
        action: go('/quote/create'),
      },
      {
        id: 'open-pos',
        label: 'Abrir Punto de Venta (POS)',
        group: 'Acciones rápidas',
        icon: <CoffeeOutlined />,
        keywords: 'pos caja venta rapida tienda',
        action: go('/pos'),
      },
      {
        id: 'brand-settings',
        label: 'Configurar identidad de marca',
        group: 'Acciones rápidas',
        icon: <SettingOutlined />,
        keywords: 'marca logo color empresa branding settings',
        action: go('/settings/edit/company_settings'),
      },
      {
        id: 'toggle-theme',
        label: themeMode === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro',
        group: 'Acciones rápidas',
        icon: themeMode === 'dark' ? <SunOutlined /> : <MoonOutlined />,
        keywords: 'tema oscuro claro dark light mode apariencia',
        action: () => {
          toggleThemeMode();
          onClose();
        },
      },
      {
        id: 'dashboard',
        label: translate('dashboard'),
        group: 'Módulos',
        icon: <DashboardOutlined />,
        keywords: 'dashboard inicio resumen analytics kpi',
        action: go('/dashboard'),
      },
      {
        id: 'customer',
        label: translate('customers'),
        group: 'Módulos',
        icon: <CustomerServiceOutlined />,
        keywords: 'clientes customers crm',
        action: go('/customer'),
      },
      {
        id: 'lead',
        label: translate('leads'),
        group: 'Módulos',
        icon: <UserSwitchOutlined />,
        keywords: 'leads prospectos crm ventas',
        action: go('/lead'),
      },
      {
        id: 'salesorder',
        label: translate('sales_orders'),
        group: 'Módulos',
        icon: <ShoppingOutlined />,
        keywords: 'ordenes venta sales orders pedidos',
        action: go('/salesorder'),
      },
      {
        id: 'invoice',
        label: translate('invoices'),
        group: 'Módulos',
        icon: <ContainerOutlined />,
        keywords: 'facturas invoices cobros pdf',
        action: go('/invoice'),
      },
      {
        id: 'quote',
        label: translate('quotes'),
        group: 'Módulos',
        icon: <FileOutlined />,
        keywords: 'cotizaciones quotes',
        action: go('/quote'),
      },
      {
        id: 'payment',
        label: translate('payments'),
        group: 'Módulos',
        icon: <CreditCardOutlined />,
        keywords: 'pagos payments recibos',
        action: go('/payment'),
      },
      {
        id: 'paymentMode',
        label: translate('payments_mode'),
        group: 'Módulos',
        icon: <WalletOutlined />,
        keywords: 'modos pago metodos payment mode',
        action: go('/payment/mode'),
      },
      {
        id: 'taxes',
        label: translate('taxes'),
        group: 'Módulos',
        icon: <ShopOutlined />,
        keywords: 'impuestos iva taxes',
        action: go('/taxes'),
      },
      {
        id: 'product',
        label: translate('products'),
        group: 'Módulos',
        icon: <ProductOutlined />,
        keywords: 'productos catalogo items products',
        action: go('/product'),
      },
      {
        id: 'productcategory',
        label: translate('products_category'),
        group: 'Módulos',
        icon: <TeamOutlined />,
        keywords: 'categorias productos category',
        action: go('/productcategory'),
      },
      {
        id: 'inventorystock',
        label: translate('inventory_stock'),
        group: 'Módulos',
        icon: <DatabaseOutlined />,
        keywords: 'inventario stock existencias bodega',
        action: go('/inventorystock'),
      },
      {
        id: 'settings',
        label: translate('settings'),
        group: 'Módulos',
        icon: <SettingOutlined />,
        keywords: 'configuracion settings ajustes',
        action: go('/settings'),
      },
      {
        id: 'profile',
        label: translate('profile_settings'),
        group: 'Módulos',
        icon: <UserOutlined />,
        keywords: 'perfil usuario cuenta profile',
        action: go('/profile'),
      },
      {
        id: 'about',
        label: translate('about'),
        group: 'Módulos',
        icon: <ReconciliationOutlined />,
        keywords: 'acerca sistema version about',
        action: go('/about'),
      },
    ];
  }, [navigate, onClose, themeMode, toggleThemeMode, translate]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (filtered.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filtered.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      filtered[activeIndex]?.action();
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      closable={false}
      width={560}
      destroyOnHidden
      styles={{ body: { padding: 14 } }}
    >
      <Input
        autoFocus
        size="large"
        variant="borderless"
        prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
        suffix={<span className="kbd-hint">ESC</span>}
        placeholder="Buscar módulo o acción rápida..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        style={{
          borderBottom: '1px solid var(--border-subtle)',
          borderRadius: 0,
          paddingBottom: 12,
          marginBottom: 8,
        }}
      />

      <div style={{ maxHeight: 380, overflowY: 'auto' }}>
        {filtered.length === 0 ? (
          <div style={{ padding: '28px 12px', textAlign: 'center' }}>
            <Text type="secondary">Sin resultados para “{query}”</Text>
          </div>
        ) : (
          filtered.map((item, index) => {
            const showHeader = index === 0 || filtered[index - 1].group !== item.group;
            return (
              <div key={item.id}>
                {showHeader && (
                  <div
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      letterSpacing: '0.04em',
                      color: 'var(--text-muted)',
                      padding: '10px 12px 4px',
                    }}
                  >
                    {item.group}
                  </div>
                )}
                <button
                  type="button"
                  className="cmd-item"
                  data-active={index === activeIndex}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={item.action}
                >
                  <span className="cmd-item-left">
                    <span className="cmd-item-icon">{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {item.group === 'Acciones rápidas' && <Tag color="blue">Acción</Tag>}
                </button>
              </div>
            );
          })
        )}
      </div>
    </Modal>
  );
}
