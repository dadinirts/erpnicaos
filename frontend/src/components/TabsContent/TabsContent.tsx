import { Tabs, Typography } from 'antd';
import useResponsive from '@/hooks/useResponsive';

const { Title, Text } = Typography;

export default function TabsContent({ content, defaultActiveKey, pageTitle }: any) {
  const { isMobile }: any = useResponsive();

  const items = content.map((item: any, index: number) => ({
    key: item.key ? item.key : `${index}_${item.label.replace(/ /g, '_')}`,
    label: (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {item.icon}
        <span>{item.label}</span>
      </span>
    ),
    children: (
      <div style={{ padding: isMobile ? '12px 0' : '4px 8px 16px 20px', maxWidth: 720 }}>
        {item.children}
      </div>
    ),
  }));

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <Title level={3} style={{ margin: 0, letterSpacing: '-0.02em' }}>
          {pageTitle}
        </Title>
        <Text type="secondary">
          Personaliza la identidad de marca, parámetros regionales y configuración financiera.
        </Text>
      </div>
      <div className="whiteBox shadow layoutPadding settings-tabs">
        <Tabs
          tabPlacement={isMobile ? 'top' : 'start'}
          defaultActiveKey={defaultActiveKey}
          items={items}
        />
      </div>
    </div>
  );
}
