import { Button, Descriptions, Result, Tag } from 'antd';
import { useNavigate } from 'react-router-dom';
import { SettingOutlined } from '@ant-design/icons';
import { useBrand } from '@/context/brandContext';

const About = () => {
  const { brand } = useBrand();
  const navigate = useNavigate();

  return (
    <Result
      status="info"
      title={brand.name}
      subTitle={brand.tagline}
      extra={
        <div style={{ maxWidth: 460, margin: '0 auto', textAlign: 'left' }}>
          <Descriptions bordered column={1} size="small" style={{ marginBottom: 24 }}>
            <Descriptions.Item label="Sistema">{brand.name}</Descriptions.Item>
            <Descriptions.Item label="Versión">
              <Tag color="blue">1.0.0</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Base de datos">PostgreSQL + Prisma ORM</Descriptions.Item>
            <Descriptions.Item label="Licencia de uso">
              Sin bloqueos comerciales (todas las funciones habilitadas)
            </Descriptions.Item>
          </Descriptions>
          <div style={{ textAlign: 'center' }}>
            <Button
              type="primary"
              icon={<SettingOutlined />}
              onClick={() => navigate('/settings/edit/company_settings')}
            >
              Configurar identidad de marca
            </Button>
          </div>
        </div>
      }
    />
  );
};

export default About;
