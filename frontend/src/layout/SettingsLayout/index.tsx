import { Layout, Row, Col, Typography } from 'antd';

const { Content } = Layout;
const { Title } = Typography;

export default function SettingsLayout({
  children,
  topCardTitle,
  bottomCardContent,
}: any) {
  return (
    <Layout>
      <Content style={{ width: '100%', maxWidth: '1280px', margin: '0 auto' }}>
        <Row gutter={[20, 20]}>
          <Col xs={{ span: 24 }} md={{ span: 17 }} lg={{ span: 18 }}>
            <div className="whiteBox shadow layoutPadding" style={{ minHeight: '420px' }}>
              {children}
            </div>
          </Col>
          <Col xs={{ span: 24 }} md={{ span: 7 }} lg={{ span: 6 }}>
            <div className="whiteBox shadow pad20" style={{ minHeight: 'auto', marginBottom: 16 }}>
              <Title level={4} style={{ margin: 0 }}>
                {topCardTitle}
              </Title>
            </div>
            <div className="whiteBox shadow pad20" style={{ minHeight: '220px' }}>
              {bottomCardContent}
            </div>
          </Col>
        </Row>
      </Content>
    </Layout>
  );
}
