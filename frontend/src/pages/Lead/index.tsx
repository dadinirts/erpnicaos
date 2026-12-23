import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  BarsOutlined,
  DeleteOutlined,
  DownloadOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from 'antd';
import { request } from '@/request';
import { exportToCsv } from '@/utils/exportCsv';
import LeadDetailDrawer, { LEAD_STAGES } from './LeadDetailDrawer';

const { Title, Text } = Typography;

const normalizeStage = (raw: string): string => {
  if (raw === 'reached') return 'contacted';
  if (raw === 'interested') return 'qualified';
  if (raw === 'not interested') return 'lost';
  return LEAD_STAGES.some((s) => s.key === raw) ? raw : 'new';
};

export default function LeadPipelinePage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [filterSource, setFilterSource] = useState<string | undefined>();

  const [createOpen, setCreateOpen] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [form] = Form.useForm();

  const [selectedLead, setSelectedLead] = useState<any | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await request.listAll({ entity: 'lead' });
      if (res?.success && Array.isArray(res.result)) {
        setLeads(res.result);
        if (selectedLead) {
          const fresh = res.result.find((l: any) => l._id === selectedLead._id);
          if (fresh) setSelectedLead(fresh);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [selectedLead]);

  useEffect(() => {
    void loadLeads();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((l) => {
      if (q) {
        const hay = `${l.firstName || ''} ${l.lastName || ''} ${l.company || ''} ${l.email || ''} ${l.phone || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterSource && l.source !== filterSource) return false;
      return true;
    });
  }, [leads, search, filterSource]);

  const stats = useMemo(() => {
    const total = leads.length;
    const pipelineValue = leads
      .filter((l) => normalizeStage(l.status) !== 'lost')
      .reduce((sum, l) => sum + (Number(l.estimatedValue) || 0), 0);
    const qualified = leads.filter((l) =>
      ['qualified', 'proposal', 'negotiation'].includes(normalizeStage(l.status))
    ).length;
    const won = leads.filter((l) => normalizeStage(l.status) === 'won').length;
    const convRate = total > 0 ? Math.round((won / total) * 100) : 0;
    return { total, pipelineValue, qualified, won, convRate };
  }, [leads]);

  const handleStageChange = async (leadId: string, nextStage: string) => {
    const res = await request.patch({
      entity: `/lead/${leadId}/stage`,
      jsonData: { status: nextStage },
    });
    if (res?.success) {
      message.success('Etapa actualizada');
      void loadLeads();
    }
  };

  const handleCreate = async () => {
    try {
      const values = await form.validateFields();
      setCreateSaving(true);
      const res = await request.create({ entity: 'lead', jsonData: values });
      if (res?.success) {
        message.success('Lead creado');
        form.resetFields();
        setCreateOpen(false);
        void loadLeads();
      }
    } finally {
      setCreateSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    const res = await request.delete({ entity: 'lead', id });
    if (res?.success) {
      message.success('Lead eliminado');
      void loadLeads();
    }
  };

  const handleExport = () => {
    exportToCsv(
      'crm-leads-cacao-erp',
      [
        { key: 'firstName', label: 'Nombre' },
        { key: 'lastName', label: 'Apellido' },
        { key: 'company', label: 'Empresa' },
        { key: 'email', label: 'Email' },
        { key: 'phone', label: 'Telefono' },
        { key: 'status', label: 'Etapa' },
        { key: 'estimatedValue', label: 'Valor Estimado' },
        { key: 'score', label: 'Score' },
        { key: 'source', label: 'Fuente' },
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
            Pipeline CRM &amp; Leads
          </Title>
          <Text type="secondary">Embudo de oportunidades, actividades y conversión directa a clientes.</Text>
        </div>
        <Space wrap>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>Exportar</Button>
          <Button icon={<ReloadOutlined />} onClick={() => void loadLeads()} />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              form.resetFields();
              form.setFieldsValue({ status: 'new', score: 50, estimatedValue: 0 });
              setCreateOpen(true);
            }}
          >
            Nuevo lead
          </Button>
        </Space>
      </div>

      {/* KPIs */}
      <Row gutter={[12, 12]} style={{ marginBottom: 18 }}>
        {[
          { label: 'Total leads', value: stats.total, color: 'var(--brand-primary)' },
          {
            label: 'Valor del pipeline',
            value: `$${stats.pipelineValue.toLocaleString('es-NI', { minimumFractionDigits: 2 })}`,
            color: '#0EA5E9',
          },
          { label: 'Calificados / Propuesta', value: stats.qualified, color: '#F59E0B' },
          { label: `Ganados (${stats.convRate}%)`, value: stats.won, color: '#10B981' },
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

      {/* Toolbar */}
      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 14 } }}>
        <Row gutter={[10, 10]} align="middle">
          <Col xs={24} md={10}>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              placeholder="Buscar lead por nombre, empresa, correo o teléfono..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={12} md={6}>
            <Select
              allowClear
              placeholder="Fuente"
              style={{ width: '100%' }}
              value={filterSource}
              onChange={setFilterSource}
              options={[
                { value: 'whatsapp', label: 'WhatsApp' },
                { value: 'website', label: 'Sitio Web' },
                { value: 'instagram', label: 'Instagram' },
                { value: 'facebook', label: 'Facebook' },
                { value: 'referral', label: 'Referido' },
                { value: 'cold_call', label: 'Prospección' },
              ]}
            />
          </Col>
          <Col xs={12} md={8} style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Segmented
              value={viewMode}
              onChange={(v) => setViewMode(v as 'kanban' | 'table')}
              options={[
                { value: 'kanban', label: 'Kanban', icon: <AppstoreOutlined /> },
                { value: 'table', label: 'Tabla', icon: <BarsOutlined /> },
              ]}
            />
          </Col>
        </Row>
      </Card>

      {/* Kanban or Table */}
      {viewMode === 'kanban' ? (
        <div
          style={{
            display: 'flex',
            gap: 14,
            overflowX: 'auto',
            paddingBottom: 12,
          }}
        >
          {LEAD_STAGES.map((stage) => {
            const stageLeads = filtered.filter((l) => normalizeStage(l.status) === stage.key);
            const stageTotal = stageLeads.reduce((acc, l) => acc + (Number(l.estimatedValue) || 0), 0);
            return (
              <div
                key={stage.key}
                style={{
                  minWidth: 268,
                  width: 268,
                  flexShrink: 0,
                  borderRadius: 12,
                  padding: 10,
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderTop: `3px solid ${stage.color}`,
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 10,
                    paddingInline: 4,
                  }}
                >
                  <Space size={6}>
                    <span style={{ fontWeight: 700, fontSize: 13.5 }}>{stage.label}</span>
                    <Tag>{stageLeads.length}</Tag>
                  </Space>
                  <Text type="secondary" className="tabular-nums" style={{ fontSize: 12 }}>
                    ${stageTotal.toLocaleString('es-NI')}
                  </Text>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 80 }}>
                  {stageLeads.length === 0 ? (
                    <div
                      style={{
                        textAlign: 'center',
                        padding: 16,
                        color: 'var(--text-muted)',
                        fontSize: 12,
                      }}
                    >
                      Sin oportunidades
                    </div>
                  ) : (
                    stageLeads.map((lead) => (
                      <Card
                        key={lead._id}
                        hoverable
                        size="small"
                        onClick={() => {
                          setSelectedLead(lead);
                          setDrawerOpen(true);
                        }}
                        styles={{ body: { padding: 12 } }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                          {lead.firstName} {lead.lastName}
                        </div>
                        {lead.company && (
                          <Text type="secondary" style={{ fontSize: 12, display: 'block' }}>
                            {lead.company}
                          </Text>
                        )}
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginTop: 8,
                          }}
                        >
                          <span
                            className="tabular-nums"
                            style={{ fontWeight: 700, color: 'var(--brand-primary)', fontSize: 13 }}
                          >
                            ${(Number(lead.estimatedValue) || 0).toLocaleString('es-NI')}
                          </span>
                          <Tag color={lead.score >= 70 ? 'success' : lead.score >= 40 ? 'warning' : 'default'}>
                            Score {lead.score ?? 50}
                          </Tag>
                        </div>
                        <div
                          style={{ marginTop: 8 }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Select
                            size="small"
                            style={{ width: '100%' }}
                            value={normalizeStage(lead.status)}
                            onChange={(val) => void handleStageChange(lead._id, val)}
                            options={LEAD_STAGES.map((s) => ({ value: s.key, label: `Mover: ${s.label}` }))}
                          />
                        </div>
                      </Card>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : filtered.length === 0 ? (
        <Card><Empty description="No se encontraron leads." /></Card>
      ) : (
        <div className="whiteBox shadow" style={{ padding: 12 }}>
          <Table
            rowKey="_id"
            loading={loading}
            dataSource={filtered}
            scroll={{ x: 'max-content' }}
            columns={[
              {
                title: 'Lead',
                render: (_: any, r: any) => (
                  <a
                    onClick={() => {
                      setSelectedLead(r);
                      setDrawerOpen(true);
                    }}
                    style={{ fontWeight: 600 }}
                  >
                    {r.firstName} {r.lastName}
                  </a>
                ),
              },
              { title: 'Empresa', dataIndex: 'company' },
              { title: 'Email', dataIndex: 'email' },
              { title: 'Teléfono', dataIndex: 'phone' },
              {
                title: 'Valor',
                dataIndex: 'estimatedValue',
                render: (v: number) => (
                  <span className="tabular-nums" style={{ fontWeight: 600 }}>
                    ${(Number(v) || 0).toLocaleString('es-NI')}
                  </span>
                ),
              },
              {
                title: 'Etapa',
                dataIndex: 'status',
                render: (st: string) => {
                  const meta = LEAD_STAGES.find((s) => s.key === normalizeStage(st)) || LEAD_STAGES[0];
                  return <Tag color={meta.color}>{meta.label}</Tag>;
                },
              },
              {
                title: 'Acciones',
                render: (_: any, r: any) => (
                  <Popconfirm title="¿Eliminar lead?" onConfirm={() => void handleDelete(r._id)}>
                    <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                  </Popconfirm>
                ),
              },
            ]}
          />
        </div>
      )}

      {/* Detail & Activities Drawer */}
      <LeadDetailDrawer
        open={drawerOpen}
        lead={selectedLead}
        onClose={() => setDrawerOpen(false)}
        onUpdated={() => void loadLeads()}
      />

      {/* Quick Create Modal */}
      <Modal
        open={createOpen}
        title="Nueva oportunidad / Lead"
        onCancel={() => setCreateOpen(false)}
        onOk={() => void handleCreate()}
        confirmLoading={createSaving}
        okText="Crear lead"
      >
        <Form form={form} layout="vertical">
          <Row gutter={[12, 0]}>
            <Col xs={12}>
              <Form.Item name="firstName" label="Nombre" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="lastName" label="Apellido" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="company" label="Empresa">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="source" label="Fuente">
                <Select
                  allowClear
                  options={[
                    { value: 'whatsapp', label: 'WhatsApp' },
                    { value: 'website', label: 'Sitio Web' },
                    { value: 'instagram', label: 'Instagram' },
                    { value: 'referral', label: 'Referido' },
                  ]}
                />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="email" label="Email">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="phone" label="Teléfono / WhatsApp">
                <Input />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="estimatedValue" label="Valor estimado ($)">
                <InputNumber min={0} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={12}>
              <Form.Item name="status" label="Etapa inicial">
                <Select options={LEAD_STAGES.map((s) => ({ value: s.key, label: s.label }))} />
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
