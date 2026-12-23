import { ErpContextProvider } from '@/context/erp';
import { Layout } from 'antd';

const { Content } = Layout;

export default function ErpLayout({ children }: any) {
  return (
    <ErpContextProvider>
      <Content
        className="whiteBox shadow layoutPadding"
        style={{
          margin: '0 auto',
          width: '100%',
          maxWidth: '1280px',
          minHeight: '540px',
        }}
      >
        {children}
      </Content>
    </ErpContextProvider>
  );
}
