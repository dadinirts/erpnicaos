import { useEffect, useState } from 'react';
import {
  EyeOutlined,
  EditOutlined,
  DeleteOutlined,
  FilePdfOutlined,
  RedoOutlined,
  PlusOutlined,
  EllipsisOutlined,
  ArrowLeftOutlined,
  ColumnHeightOutlined,
} from '@ant-design/icons';
import { Dropdown, Table, Button, Tooltip } from 'antd';
import type { TableProps } from 'antd';
import PageHeader from '@/components/PageHeader';
import AutoCompleteAsync from '@/components/AutoCompleteAsync';
import { useSelector, useDispatch } from 'react-redux';
import useLanguage from '@/locale/useLanguage';
import { erp } from '@/redux/erp/actions';
import { selectListItems } from '@/redux/erp/selectors';
import { useErpContext } from '@/context/erp';
import { useNavigate } from 'react-router-dom';
import useResponsive from '@/hooks/useResponsive';
import { DOWNLOAD_BASE_URL } from '@/config/serverApiConfig';

function AddNewItem({ config }: any) {
  const navigate = useNavigate();
  const { ADD_NEW_ENTITY, entity } = config;

  return (
    <Button
      onClick={() => navigate(`/${entity.toLowerCase()}/create`)}
      type="primary"
      icon={<PlusOutlined />}
    >
      {ADD_NEW_ENTITY}
    </Button>
  );
}

export default function DataTable({ config, extra = [] }: any) {
  const translate = useLanguage();
  let { entity, dataTableColumns, disableAdd = false, searchConfig, DATATABLE_TITLE } = config;
  const { result: listResult, isLoading: listIsLoading }: any = useSelector(selectListItems);
  const { pagination, items: dataSource } = listResult;
  const { erpContextAction } = useErpContext();
  const { modal } = erpContextAction;
  const { isMobile }: any = useResponsive();
  const [tableSize, setTableSize] = useState<TableProps<any>['size']>(
    isMobile ? 'small' : 'middle'
  );

  const navigate = useNavigate();
  const dispatch: any = useDispatch();

  const items = [
    { label: translate('Show'), key: 'read', icon: <EyeOutlined /> },
    { label: translate('Edit'), key: 'edit', icon: <EditOutlined /> },
    { label: translate('Download'), key: 'download', icon: <FilePdfOutlined /> },
    ...extra,
    { type: 'divider' as const },
    { label: translate('Delete'), key: 'delete', danger: true, icon: <DeleteOutlined /> },
  ];

  const handleRead = (record: any) => {
    dispatch(erp.currentItem({ data: record }));
    navigate(`/${entity}/read/${record._id}`);
  };
  const handleEdit = (record: any) => {
    dispatch(erp.currentAction({ actionType: 'update', data: { ...record } }));
    navigate(`/${entity}/update/${record._id}`);
  };
  const handleDownload = (record: any) => {
    window.open(`${DOWNLOAD_BASE_URL}${entity}/${entity}-${record._id}.pdf`, '_blank');
  };
  const handleDelete = (record: any) => {
    dispatch(erp.currentAction({ actionType: 'delete', data: record }));
    modal.open();
  };
  const handleRecordPayment = (record: any) => {
    dispatch(erp.currentItem({ data: record }));
    navigate(`/invoice/pay/${record._id}`);
  };

  dataTableColumns = [
    ...dataTableColumns,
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
                case 'download':
                  handleDownload(record);
                  break;
                case 'delete':
                  handleDelete(record);
                  break;
                case 'recordPayment':
                  handleRecordPayment(record);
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

  const handelDataTableLoad = (pagination: any) => {
    const options = { page: pagination.current || 1, items: pagination.pageSize || 10 };
    dispatch(erp.list({ entity, options }));
  };

  useEffect(() => {
    dispatch(erp.list({ entity }));
  }, []);

  const filterTable = (value: any) => {
    const options = { equal: value, filter: searchConfig?.entity };
    dispatch(erp.list({ entity, options }));
  };

  const densityItems = [
    { key: 'large', label: 'Cómodo' },
    { key: 'middle', label: 'Normal' },
    { key: 'small', label: 'Compacto' },
  ];

  return (
    <>
      <PageHeader
        title={DATATABLE_TITLE}
        onBack={() => window.history.back()}
        backIcon={<ArrowLeftOutlined />}
        extra={[
          <AutoCompleteAsync
            key="search-auto-complete"
            entity={searchConfig?.entity}
            displayLabels={['name']}
            searchFields="name"
            onChange={filterTable}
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
          <Tooltip key="refresh-button" title={translate('Refresh')}>
            <Button
              onClick={() => handelDataTableLoad(pagination || {})}
              icon={<RedoOutlined />}
              aria-label={translate('Refresh')}
            />
          </Tooltip>,
          !disableAdd && <AddNewItem config={config} key="add-new-item" />,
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
