import { Typography } from 'antd';
import {
  FileTextOutlined,
  ShoppingCartOutlined,
  BarChartOutlined,
} from '@ant-design/icons';
import BrandLogo from '@/components/BrandLogo';
import { useBrand } from '@/context/brandContext';

const { Title, Text } = Typography;

const FEATURES = [
  {
    icon: <FileTextOutlined />,
    title: 'Facturación y cotizaciones PDF',
    desc: 'Emisión directa, conversión a factura y control de cobros en tiempo real.',
  },
  {
    icon: <ShoppingCartOutlined />,
    title: 'Inventario y Punto de Venta',
    desc: 'Descuento automático de existencias, alertas de bajo stock y ventas rápidas.',
  },
  {
    icon: <BarChartOutlined />,
    title: 'CRM y analítica ejecutiva',
    desc: 'Seguimiento de clientes, leads e ingresos desde un panel unificado.',
  },
];

export default function SideContent() {
  const { brand } = useBrand();

  return (
    <div className="auth-brand-panel">
      <div style={{ maxWidth: 460, margin: '0 auto', width: '100%' }}>
        <div style={{ marginBottom: 40 }}>
          <BrandLogo size="lg" showTagline inverted />
        </div>

        <Title
          level={1}
          style={{
            fontSize: 32,
            lineHeight: 1.2,
            color: '#FFFFFF',
            letterSpacing: '-0.025em',
            marginBottom: 14,
          }}
        >
          Todo el control operativo de tu negocio en un solo lugar.
        </Title>
        <Text
          style={{
            fontSize: 15,
            color: 'rgba(255, 255, 255, 0.82)',
            display: 'block',
            marginBottom: 32,
          }}
        >
          Plataforma {brand.name} con identidad, moneda e impuestos configurables desde
          administración.
        </Text>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {FEATURES.map((item) => (
            <div key={item.title} className="auth-feature-item">
              <span
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  background: 'rgba(255, 255, 255, 0.14)',
                  color: '#FFFFFF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 16,
                  flexShrink: 0,
                }}
              >
                {item.icon}
              </span>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14, color: '#FFFFFF' }}>{item.title}</div>
                <div style={{ fontSize: 12.5, color: 'rgba(255, 255, 255, 0.76)', marginTop: 2 }}>
                  {item.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
