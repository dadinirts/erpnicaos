import { Layout, Row, Col } from 'antd';

export default function AuthLayout({ sideContent, children }: any) {
  return (
    <Layout style={{ minHeight: '100vh', background: 'var(--surface-card)' }}>
      <Row style={{ minHeight: '100vh' }}>
        <Col
          xs={{ span: 0 }}
          sm={{ span: 0 }}
          md={{ span: 11 }}
          lg={{ span: 12 }}
          style={{ minHeight: '100vh' }}
        >
          {sideContent}
        </Col>
        <Col
          xs={{ span: 24 }}
          sm={{ span: 24 }}
          md={{ span: 13 }}
          lg={{ span: 12 }}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--surface-card)',
            minHeight: '100vh',
            padding: '24px 16px',
          }}
        >
          {children}
        </Col>
      </Row>
    </Layout>
  );
}
