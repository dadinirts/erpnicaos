import DefaultLayout from '../DefaultLayout';
import SidePanel from '@/components/SidePanel';
import { Layout } from 'antd';

const { Content } = Layout;

export default function CrudLayout({
  children,
  config,
  sidePanelTopContent,
  sidePanelBottomContent,
  fixHeaderPanel,
}: any) {
  return (
    <DefaultLayout>
      <SidePanel
        config={config}
        topContent={sidePanelTopContent}
        bottomContent={sidePanelBottomContent}
        fixHeaderPanel={fixHeaderPanel}
      />
      <Content
        className="whiteBox shadow layoutPadding"
        style={{
          margin: '0 auto',
          width: '100%',
          maxWidth: '100%',
          flex: 'none',
        }}
      >
        {children}
      </Content>
    </DefaultLayout>
  );
}
