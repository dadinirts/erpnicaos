import { Button, Space, Typography } from 'antd';
import { ArrowLeftOutlined } from '@ant-design/icons';

const { Title } = Typography;

export interface PageHeaderProps {
  onBack?: () => void;
  backIcon?: React.ReactNode;
  title?: React.ReactNode | string;
  ghost?: boolean;
  tags?: React.ReactNode;
  extra?: React.ReactNode[];
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

export default function PageHeader({
  onBack,
  backIcon,
  title,
  tags,
  extra = [],
  style,
  children,
}: PageHeaderProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 14,
        ...style,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
          {onBack && (
            <Button
              type="text"
              onClick={onBack}
              icon={backIcon || <ArrowLeftOutlined />}
              size="small"
              aria-label="Volver"
            />
          )}
          {title && (
            <Title level={4} style={{ margin: 0, letterSpacing: '-0.015em' }}>
              {title}
            </Title>
          )}
          {tags && <div style={{ whiteSpace: 'nowrap' }}>{tags}</div>}
        </div>
        <Space wrap size={8}>
          {extra}
        </Space>
      </div>
      {children && <div>{children}</div>}
    </div>
  );
}
