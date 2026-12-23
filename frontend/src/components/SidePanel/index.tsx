import { useCrudContext } from '@/context/crud';
import { Drawer } from 'antd';
import CollapseBox from '../CollapseBox';

export default function SidePanel({ config, topContent, bottomContent, fixHeaderPanel }: any) {
  const { ADD_NEW_ENTITY } = config;
  const { state, crudContextAction } = useCrudContext();
  const { isPanelClose, isBoxCollapsed } = state;
  const { panel, collapsedBox } = crudContextAction;

  return (
    <Drawer
      title={config.PANEL_TITLE}
      placement="right"
      onClose={() => panel.collapse()}
      open={!isPanelClose}
      size="default"
      styles={{
        wrapper: { width: 'min(480px, 100vw)' },
        body: { padding: 24 },
      }}
    >
      <div className="sidePanelContent">
        {fixHeaderPanel}
        <CollapseBox
          buttonTitle={ADD_NEW_ENTITY}
          isCollapsed={isBoxCollapsed}
          onCollapse={() => collapsedBox.collapse()}
          topContent={topContent}
          bottomContent={bottomContent}
        />
      </div>
    </Drawer>
  );
}
