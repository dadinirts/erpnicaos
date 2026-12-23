import { Layout, Typography } from 'antd';
import BrandLogo from '@/components/BrandLogo';
import { useBrand } from '@/context/brandContext';

const { Content } = Layout;
const { Title, Text } = Typography;

export default function SideContent() {
  const { brand } = useBrand();

  return (
    <Content
      style={{
        padding: '140px 30px 30px',
        width: '100%',
        maxWidth: '460px',
        margin: '0 auto',
      }}
      className="sideContent"
    >
      <div style={{ width: '100%' }}>
        <div style={{ marginBottom: 36 }}>
          <BrandLogo size="lg" showTagline />
        </div>

        <Title level={1} style={{ fontSize: 28, color: '#0F172A', marginBottom: 12 }}>
          Gestión empresarial centralizada
        </Title>
        <Text style={{ fontSize: 15, color: '#475569', display: 'block', lineHeight: 1.6 }}>
          Control de clientes, prospectos, facturación, cotizaciones, inventario y punto de venta en
          una sola plataforma — con identidad y configuración administrables desde {brand.name}.
        </Text>

        <div
          style={{
            marginTop: 28,
            display: 'flex',
            gap: 8,
            flexWrap: 'wrap',
          }}
        >
          <span
            style={{
              width: 44,
              height: 4,
              borderRadius: 99,
              background: brand.primaryColor,
            }}
          />
          <span
            style={{
              width: 22,
              height: 4,
              borderRadius: 99,
              background: '#8B4513',
            }}
          />
          <span
            style={{
              width: 14,
              height: 4,
              borderRadius: 99,
              background: '#CBD5E1',
            }}
          />
        </div>
      </div>
    </Content>
  );
}
