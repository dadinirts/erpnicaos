import { useCallback, useEffect, useState } from 'react';
import {
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  EllipsisOutlined,
  RedoOutlined,
  ArrowLeftOutlined,
  SearchOutlined,
  ColumnHeightOutlined,
  PlusOutlined,
} from '@ant-design/icons';
import { Dropdown, Table, Button, Input, Tooltip } from 'antd';
import type { TableProps } from 'antd';
import PageHeader from '@/components/PageHeader';
import { useSelector, useDispatch } from 'react-redux';
import { crud } from '@/redux/crud/actions';
import { selectListItems } from '@/redux/crud/selectors';
import useLanguage from '@/locale/useLanguage';
import { dataForTable } from '@/utils/dataStructure';
import { useMoney, useDate } from '@/settings';
import { useCrudContext } from '@/context/crud';
import useResponsive from '@/hooks/useResponsive';

function AddNewItem({ config }: any) {
  const { crudContextAction } = useCrudContext();
  const { collapsedBox, panel } = crudContextAction;
  const { ADD_NEW_ENTITY } = config;

  const handelClick = () => {
    panel.open();
    collapsedBox.close();
  };

  return (
    <Button onClick={handelClick} type="primary" icon={<PlusOutlined />}>
      {ADD_NEW_ENTITY}
    </Button>
  );
}

export default function DataTable({ config, extra = [] }: any) {
  let { entity, dataTableColumns, DATATABLE_TITLE, fields, searchConfig } = config;
  const { crudContextAction } = useCrudContext();
  const { panel, collapsedBox, modal, readBox, editBox, advancedBox } = crudContextAction;
  const translate = useLanguage();
  const { moneyFormatter } = useMoney();
  const { dateFormat } = useDate();
  const { isMobile }: any = useResponsive();
  const [tableSize, setTableSize] = useState<TableProps<any>['size']>(
    isMobile ? 'small' : 'middle'
  );

  const items = [
    { label: translate('Show'), key: 'read', icon: <EyeOutlined /> },
    { label: translate('Edit'), key: 'edit', icon: <EditOutlined /> },
    ...extra,
    { type: 'divider' as const },
    { label: translate('Delete'), key: 'delete', danger: true, icon: <DeleteOutlined /> },
  ];

  const handleRead = (record: any) => {
    dispatch(crud.currentItem({ data: record }));
    panel.open();
    collapsedBox.open();
    readBox.open();
  };
  function handleEdit(record: any) {
    dispatch(crud.currentItem({ data: record }));
    dispatch(crud.currentAction({ actionType: 'update', data: record }));
    editBox.open();
    panel.open();
    collapsedBox.open();
  }
  function handleDelete(record: any) {
    dispatch(crud.currentAction({ actionType: 'delete', data: record }));
    modal.open();
  }
  function handleUpdatePassword(record: any) {
    dispatch(crud.currentItem({ data: record }));
    dispatch(crud.currentAction({ actionType: 'update', data: record }));
    advancedBox.open();
    panel.open();
    collapsedBox.open();
  }

  let dispatchColumns: any[] = [];
  if (fields) {
    dispatchColumns = [...dataForTable({ fields, translate, moneyFormatter, dateFormat })];
  } else {
    dispatchColumns = [...dataTableColumns];
  }

  dataTableColumns = [
    ...dispatchColumns,
    {
      title: '',
      key: 'action',
      width: 56,
      fixed: 'right',
      render: (_: any, record: any) => (
        <Dropdown
          menu={{
            items,
            onClick: ({ key }: any) => {
              switch (key) {
                case 'read':
                  handleRead(record);
                  break;
                case 'edit':
                  handleEdit(record);
                  break;
                case 'delete':
                  handleDelete(record);
                  break;
                case 'updatePassword':
                  handleUpdatePassword(record);
                  break;
                default:
                  break;
              }
            },
          }}
          trigger={['click']}
        >
          <Button
            type="text"
            shape="circle"
            size="small"
            aria-label="Acciones"
            icon={<EllipsisOutlined style={{ fontSize: 18 }} />}
            onClick={(e: any) => e.preventDefault()}
          />
        </Dropdown>
      ),
    },
  ];

  const { result: listResult, isLoading: listIsLoading }: any = useSelector(selectListItems);
  const { pagination, items: dataSource } = listResult;
  const dispatch: any = useDispatch();

  const handelDataTableLoad = useCallback((pagination: any) => {
    const options = { page: pagination.current || 1, items: pagination.pageSize || 10 };
    dispatch(crud.list({ entity, options }));
  }, []);

  const filterTable = (e: any) => {
    const value = e.target.value;
    const options = { q: value, fields: searchConfig?.searchFields || '' };
    dispatch(crud.list({ entity, options }));
  };

  useEffect(() => {
    dispatch(crud.list({ entity }));
  }, []);

  const densityItems = [
    { key: 'large', label: 'Cómodo' },
    { key: 'middle', label: 'Normal' },
    { key: 'small', label: 'Compacto' },
  ];

  return (
    <>
      <PageHeader
        onBack={() => window.history.back()}
        backIcon={<ArrowLeftOutlined />}
        title={DATATABLE_TITLE}
        extra={[
          <Input
            key="searchFilterDataTable"
            onChange={filterTable}
            prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
            placeholder={translate('search')}
            allowClear
            style={{ width: isMobile ? '100%' : 220 }}
          />,
          <Dropdown
            key="density"
            menu={{
              items: densityItems,
              selectedKeys: [String(tableSize)],
              onClick: ({ key }) => setTableSize(key as TableProps<any>['size']),
            }}
            trigger={['click']}
          >
            <Tooltip title="Densidad de tabla">
              <Button icon={<ColumnHeightOutlined />} aria-label="Densidad de tabla" />
            </Tooltip>
          </Dropdown>,
          <Tooltip key="refresh" title={translate('Refresh')}>
            <Button
              onClick={() => handelDataTableLoad(pagination || {})}
              icon={<RedoOutlined />}
              aria-label={translate('Refresh')}
            />
          </Tooltip>,
          <AddNewItem key="add-new" config={config} />,
        ]}
        style={{ padding: '4px 0 20px' }}
      />

      <div role="region" aria-label={String(DATATABLE_TITLE || entity)} tabIndex={0}>
        <Table
          size={tableSize}
          columns={dataTableColumns}
          rowKey={(item: any) => item._id}
          dataSource={dataSource}
          pagination={{
            ...pagination,
            showSizeChanger: !isMobile,
            simple: isMobile,
            showTotal: isMobile ? undefined : (total: number) => `${total} registros`,
          }}
          loading={listIsLoading}
          onChange={handelDataTableLoad}
          scroll={{ x: 'max-content' }}
        />
      </div>
    </>
  );
}
