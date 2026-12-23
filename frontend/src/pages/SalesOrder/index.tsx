import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DeleteOutlined,
  EyeOutlined,
  FileTextOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Input,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { useNavigate } from 'react-router-dom';
import { request } from '@/request';
import { useMoney } from '@/settings';
import SalesOrderModal from './SalesOrderModal';

const { Title, Text } = Typography;

const STATUS_META: Record<string, { label: string; color: string }> = {
  draft: { label: 'Borrador', color: 'default' },
  pending: { label: 'Pendiente', color: 'warning' },
  confirmed: { label: 'Confirmada', color: 'blue' },
  shipped: { label: 'Enviada', color: 'cyan' },
  delivered: { label: 'Entregada', color: 'green' },
  invoiced: { label: 'Facturada', color: 'purple' },
  cancelled: { label: 'Cancelada', color: 'error' },
};

export default function SalesOrderPage() {
  const navigate = useNavigate();
  const { moneyFormatter } = useMoney();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [createOpen, setCreateOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<any | null>(null);
  const [converting, setConverting] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.listAll({ entity: 'salesorder' });
      if (res?.success && Array.isArray(res.result)) setOrders(res.result);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter && o.status !== statusFilter) return false;
      if (q && !`${o.number || ''} ${o.client?.name || ''} ${o.notes || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [orders, search, statusFilter]);

  const stats = useMemo(() => {
    const totalAmount = orders.reduce((acc, o) => acc + (Number(o.total) || 0), 0);
    const pending = orders.filter((o) => ['draft', 'pending'].includes(o.status)).length;
    const invoiced = orders.filter((o) => o.status === 'invoiced').length;
    return { total: orders.length, pending, invoiced, totalAmount };
  }, [orders]);

  const handleConvert = async (order: any) => {
    setConverting(true);
    try {
      const res = await request.get({ entity: `/salesorder/convert/${order._id}` });
      if (res?.success && res.result) {
        message.success('Orden convertida a Factura');
        setSelectedOrder(null);
        void loadOrders();
        const inv = (res.result as any).invoice;
        if (inv?._id) navigate(`/invoice/read/${inv._id}`);
      }
    } finally {
      setConverting(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await request.delete({ entity: 'salesorder', id });
    if (res?.success) {
      message.success('Orden eliminada');
      void loadOrders();
    }
  };

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 18,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, letterSpacing: '-0.02em' }}>
            Órdenes de Venta
          </Title>
          <Text type="secondary">Reserva automática de stock y conversión en un clic a factura.</Text>
        </div>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => void loadOrders()} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateOpen(true)}>
            Nueva orden
          </Button>
        </Space>
      </div>

      <Row gutter={[12, 12]} style={{ marginBottom: 18 }}>
        {[
          { label: 'Total órdenes', value: stats.total, color: 'var(--brand-primary)' },
          { label: 'Borrador / Pendientes', value: stats.pending, color: '#F59E0B' },
          { label: 'Facturadas', value: stats.invoiced, color: '#10B981' },
          { label: 'Monto total', value: moneyFormatter({ amount: stats.totalAmount }), color: '#0EA5E9' },
        ].map((kpi) => (
          <Col key={kpi.label} xs={12} md={6}>
            <Card style={{ borderTop: `3px solid ${kpi.color}` }} styles={{ body: { padding: 14 } }}>
              <Text type="secondary" style={{ fontSize: 12 }}>{kpi.label}</Text>
              <div className="tabular-nums" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
                {kpi.value}
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 14 } }}>
        <Row gutter={[10, 10]}>
          <Col xs={24} md={12}>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              placeholder="Buscar por número o cliente..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              allowClear
              placeholder="Estado"
              style={{ width: '100%' }}
              value={statusFilter}
              onChange={setStatusFilter}
              options={Object.entries(STATUS_META).map(([k, v]) => ({ value: k, label: v.label }))}
            />
          </Col>
        </Row>
      </Card>

      <div className="whiteBox shadow" style={{ padding: 12 }}>
        <Table
          rowKey="_id"
          loading={loading}
          dataSource={filtered}
          scroll={{ x: 'max-content' }}
          columns={[
            {
              title: '#',
              render: (_: any, r: any) => (
                <a onClick={() => setSelectedOrder(r)} style={{ fontWeight: 700 }}>
                  #{r.number}/{r.year}
                </a>
              ),
            },
            { title: 'Cliente', dataIndex: ['client', 'name'], render: (v: string) => v || '-' },
            {
              title: 'Fecha',
              dataIndex: 'date',
              render: (d: string) => new Date(d).toLocaleDateString('es-NI'),
            },
            {
              title: 'Total',
              dataIndex: 'total',
              render: (v: number) => (
                <span className="tabular-nums" style={{ fontWeight: 700 }}>
                  {moneyFormatter({ amount: v })}
                </span>
              ),
            },
            {
              title: 'Estado',
              dataIndex: 'status',
              render: (s: string) => {
                const meta = STATUS_META[s] || STATUS_META.draft;
                return <Tag color={meta.color}>{meta.label}</Tag>;
              },
            },
            {
              title: 'Acciones',
              render: (_: any, r: any) => (
                <Space size={4}>
                  <Button type="text" size="small" icon={<EyeOutlined />} onClick={() => setSelectedOrder(r)} />
                  <Popconfirm title="¿Eliminar orden?" onConfirm={() => void handleDelete(r._id)}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </div>

      <SalesOrderModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onSaved={() => void loadOrders()}
      />

      <Drawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder ? `Orden #${selectedOrder.number}/${selectedOrder.year}` : ''}
        styles={{ wrapper: { width: 'min(620px, 100vw)' } }}
        extra={
          selectedOrder &&
          selectedOrder.status !== 'invoiced' &&
          selectedOrder.status !== 'cancelled' && (
            <Button
              type="primary"
              icon={<FileTextOutlined />}
              loading={converting}
              onClick={() => void handleConvert(selectedOrder)}
            >
              Convertir a Factura
            </Button>
          )
        }
      >
        {selectedOrder && (
          <div>
            <Descriptions size="small" bordered column={2} style={{ marginBottom: 16 }}>
              <Descriptions.Item label="Cliente">{selectedOrder.client?.name || '-'}</Descriptions.Item>
              <Descriptions.Item label="Estado">
                <Tag color={STATUS_META[selectedOrder.status]?.color}>
                  {STATUS_META[selectedOrder.status]?.label || selectedOrder.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="Subtotal">{moneyFormatter({ amount: selectedOrder.subTotal })}</Descriptions.Item>
              <Descriptions.Item label="Total">
                <strong>{moneyFormatter({ amount: selectedOrder.total })}</strong>
              </Descriptions.Item>
            </Descriptions>
            <Table
              rowKey="_id"
              size="small"
              pagination={false}
              dataSource={selectedOrder.items || []}
              columns={[
                { title: 'Ítem', dataIndex: 'itemName' },
                { title: 'Cant.', dataIndex: 'quantity' },
                { title: 'Precio', dataIndex: 'price', render: (v: number) => moneyFormatter({ amount: v }) },
                { title: 'Total', dataIndex: 'total', render: (v: number) => moneyFormatter({ amount: v }) },
              ]}
            />
          </div>
        )}
      </Drawer>
    </div>
  );
}
