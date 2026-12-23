import useLanguage from '@/locale/useLanguage';
import { Col, Divider, Typography } from 'antd';
import AuthLayout from '@/layout/AuthLayout';
import SideContent from './SideContent';
import BrandLogo from '@/components/BrandLogo';

const { Title, Text } = Typography;

const AuthModule = ({ authContent, AUTH_TITLE, isForRegistre = false }: any) => {
  const translate = useLanguage();
  return (
    <AuthLayout sideContent={<SideContent />}>
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          padding: isForRegistre ? '24px 16px' : '32px 24px',
        }}
      >
        <Col xs={{ span: 24 }} sm={{ span: 24 }} md={{ span: 0 }} span={0}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 28 }}>
            <BrandLogo size="md" showTagline />
          </div>
        </Col>
        <Title level={2} style={{ margin: 0, letterSpacing: '-0.02em' }}>
          {translate(AUTH_TITLE)}
        </Title>
        <Text type="secondary" style={{ display: 'block', marginTop: 6 }}>
          Ingresa tus credenciales para acceder al panel administrativo.
        </Text>

        <Divider style={{ margin: '20px 0 24px' }} />
        <div className="site-layout-content">{authContent}</div>
      </div>
    </AuthLayout>
  );
};

export default AuthModule;
