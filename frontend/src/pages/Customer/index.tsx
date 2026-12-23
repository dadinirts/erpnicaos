import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { request } from '@/request';
import { useMoney } from '@/settings';
import { exportToCsv } from '@/utils/exportCsv';
import Customer360Drawer from './Customer360Drawer';

const { Title, Text } = Typography;

const SEGMENT_META: Record<string, { label: string; color: string }> = {
  regular: { label: 'Regular', color: 'blue' },
  vip: { label: 'VIP', color: 'gold' },
  wholesale: { label: 'Mayorista', color: 'purple' },
  corporate: { label: 'Corporativo', color: 'cyan' },
};

export default function CustomerPage() {
  const { moneyFormatter } = useMoney();
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterSegment, setFilterSegment] = useState<string | undefined>();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm();

  const [drawerClientId, setDrawerClientId] = useState<string | null>(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.listAll({ entity: 'client' });
      if (res?.success && Array.isArray(res.result)) setClients(res.result);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients.filter((c) => {
      if (q) {
        const hay = `${c.name || ''} ${c.company || ''} ${c.taxId || ''} ${c.email || ''} ${c.phone || ''} ${c.city || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterSegment && (c.segment || 'regular') !== filterSegment) return false;
      return true;
    });
  }, [clients, search, filterSegment]);

  const stats = useMemo(() => {
    const vipCount = clients.filter((c) => ['vip', 'corporate'].includes(c.segment)).length;
    const creditCount = clients.filter((c) => Number(c.creditLimit) > 0).length;
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const newThisMonth = clients.filter((c) => new Date(c.created) >= monthStart).length;
    return { total: clients.length, vipCount, creditCount, newThisMonth };
  }, [clients]);

  const openModal = (client?: any) => {
    setEditing(client || null);
    if (client) {
      form.setFieldsValue({
        name: client.name,
        company: client.company || '',
        taxId: client.taxId || '',
        segment: client.segment || 'regular',
        creditLimit: Number(client.creditLimit) || 0,
        email: client.email || '',
        phone: client.phone || '',
        city: client.city || '',
        country: client.country || 'Nicaragua',
        address: client.address || '',
        tags: Array.isArray(client.tags) ? client.tags : [],
        notes: client.notes || '',
      });
    } else {
      form.resetFields();
      form.setFieldsValue({ segment: 'regular', creditLimit: 0, country: 'Nicaragua' });
    }
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const res = editing
        ? await request.update({ entity: 'client', id: editing._id, jsonData: values })
        : await request.create({ entity: 'client', jsonData: values });
      if (res?.success) {
        message.success(editing ? 'Cliente actualizado' : 'Cliente creado');
        setModalOpen(false);
        void loadClients();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await request.delete({ entity: 'client', id });
    if (res?.success) {
      message.success('Cliente eliminado');
      void loadClients();
    }
  };

  const handleExport = () => {
    exportToCsv(
      'clientes-cacao-erp',
      [
        { key: 'name', label: 'Nombre' },
        { key: 'company', label: 'Empresa' },
        { key: 'taxId', label: 'RUC / Tax ID' },
        { key: 'segment', label: 'Segmento' },
        { key: 'creditLimit', label: 'Limite Credito' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Telefono' },
        { key: 'city', label: 'Ciudad' },
        { key: 'country', label: 'Pais' },
      ],
      filtered
    );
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
            Cartera de Clientes 360°
          </Title>
          <Text type="secondary">Historial financiero, facturas, cotizaciones, crédito y notas por cliente.</Text>
        </div>
        <Space wrap>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>Exportar</Button>
          <Button icon={<ReloadOutlined />} onClick={() => void loadClients()} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>
            Nuevo cliente
          </Button>
        </Space>
      </div>

      <Row gutter={[12, 12]} style={{ marginBottom: 18 }}>
        {[
          { label: 'Total clientes', value: stats.total, color: 'var(--brand-primary)' },
          { label: 'VIP / Corporativos', value: stats.vipCount, color: '#F59E0B' },
          { label: 'Con línea de crédito', value: stats.creditCount, color: '#0EA5E9' },
          { label: 'Nuevos este mes', value: stats.newThisMonth, color: '#10B981' },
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
              placeholder="Buscar cliente, empresa, RUC, email o ciudad..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={24} md={6}>
            <Select
              allowClear
              placeholder="Segmento"
              style={{ width: '100%' }}
              value={filterSegment}
              onChange={setFilterSegment}
              options={Object.entries(SEGMENT_META).map(([k, v]) => ({ value: k, label: v.label }))}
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
              title: 'Cliente',
              render: (_: any, r: any) => (
                <div>
                  <a onClick={() => setDrawerClientId(r._id)} style={{ fontWeight: 600 }}>
                    {r.name}
                  </a>
                  {r.company && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.company}</div>
                  )}
                </div>
              ),
            },
            {
              title: 'Segmento',
              dataIndex: 'segment',
              render: (s: string) => {
                const meta = SEGMENT_META[s] || SEGMENT_META.regular;
                return <Tag color={meta.color}>{meta.label}</Tag>;
              },
            },
            { title: 'RUC / Tax ID', dataIndex: 'taxId', render: (v: string) => v || '-' },
            { title: 'Contacto', render: (_: any, r: any) => r.email || r.phone || '-' },
            {
              title: 'Límite crédito',
              dataIndex: 'creditLimit',
              render: (v: number) => (
                <span className="tabular-nums">{moneyFormatter({ amount: v || 0 })}</span>
              ),
            },
            {
              title: 'Acciones',
              fixed: 'right' as const,
              render: (_: any, r: any) => (
                <Space size={2}>
                  <Tooltip title="Perfil 360°">
                    <Button
                      type="text"
                      size="small"
                      icon={<EyeOutlined />}
                      onClick={() => setDrawerClientId(r._id)}
                    />
                  </Tooltip>
                  <Tooltip title="Editar">
                    <Button
                      type="text"
                      size="small"
                      icon={<EditOutlined />}
                      onClick={() => openModal(r)}
                    />
                  </Tooltip>
                  <Popconfirm title="¿Eliminar cliente?" onConfirm={() => void handleDelete(r._id)}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                </Space>
              ),
            },
          ]}
        />
      </div>

      <Customer360Drawer
        open={Boolean(drawerClientId)}
        clientId={drawerClientId}
        onClose={() => setDrawerClientId(null)}
      />

      <Modal
        open={modalOpen}
        title={editing ? `Editar cliente: ${editing.name}` : 'Nuevo cliente'}
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleSave()}
        confirmLoading={saving}
        okText={editing ? 'Guardar cambios' : 'Crear cliente'}
        width={620}
      >
        <Form form={form} layout="vertical">
          <Row gutter={[12, 0]}>
            <Col xs={24} sm={12}>
              <Form.Item name="name" label="Nombre / Razón social" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="company" label="Nombre comercial / Empresa">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8}>
              <Form.Item name="taxId" label="RUC / Cédula">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12} sm={8}>
              <Form.Item name="segment" label="Segmento">
                <Select
                  options={Object.entries(SEGMENT_META).map(([k, v]) => ({ value: k, label: v.label }))}
                />
              </Form.Item>
            </Col>
            <Col xs={24} sm={8}>
              <Form.Item name="creditLimit" label="Límite de crédito">
                <InputNumber min={0} style={{ width: '100%' }} prefix="$" />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="email" label="Email">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24} sm={12}>
              <Form.Item name="phone" label="Teléfono / WhatsApp">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12} sm={12}>
              <Form.Item name="city" label="Ciudad">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12} sm={12}>
              <Form.Item name="country" label="País">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="address" label="Dirección">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="tags" label="Etiquetas">
                <Select mode="tags" tokenSeparators={[',']} />
              </Form.Item>
            </Col>
            <Col xs={24}>
              <Form.Item name="notes" label="Notas">
                <Input.TextArea rows={2} />
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </Modal>
    </div>
  );
}
