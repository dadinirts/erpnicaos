import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Checkbox,
  Col,
  DatePicker,
  Drawer,
  Empty,
  Form,
  Input,
  InputNumber,
  Popconfirm,
  Progress,
  Row,
  Select,
  Space,
  Tabs,
  Tag,
  Timeline,
  Typography,
  message,
} from 'antd';
import {
  CalendarOutlined,
  CheckCircleOutlined,
  DeleteOutlined,
  MailOutlined,
  MessageOutlined,
  PhoneOutlined,
  PlusOutlined,
  SaveOutlined,
  SwapOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { request } from '@/request';
import dayjs from 'dayjs';

const { Text, Title } = Typography;

export const LEAD_STAGES = [
  { key: 'new', label: 'Nuevo', color: '#3B82F6' },
  { key: 'contacted', label: 'Contactado', color: '#0EA5E9' },
  { key: 'qualified', label: 'Calificado', color: '#6366F1' },
  { key: 'proposal', label: 'Propuesta', color: '#F59E0B' },
  { key: 'negotiation', label: 'Negociación', color: '#8B4513' },
  { key: 'won', label: 'Ganado', color: '#10B981' },
  { key: 'lost', label: 'Perdido', color: '#EF4444' },
];

const ACTIVITY_META: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  note: { label: 'Nota', color: 'blue', icon: <MessageOutlined /> },
  call: { label: 'Llamada', color: 'green', icon: <PhoneOutlined /> },
  meeting: { label: 'Reunión', color: 'purple', icon: <CalendarOutlined /> },
  email: { label: 'Correo', color: 'cyan', icon: <MailOutlined /> },
  whatsapp: { label: 'WhatsApp', color: 'green', icon: <WhatsAppOutlined /> },
  task: { label: 'Tarea', color: 'orange', icon: <CheckCircleOutlined /> },
};

interface LeadDetailDrawerProps {
  open: boolean;
  lead: any | null;
  onClose: () => void;
  onUpdated: () => void;
}

export default function LeadDetailDrawer({
  open,
  lead,
  onClose,
  onUpdated,
}: LeadDetailDrawerProps) {
  const navigate = useNavigate();
  const [form] = Form.useForm();
  const [actForm] = Form.useForm();
  const [activities, setActivities] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [converting, setConverting] = useState(false);
  const [addingAct, setAddingAct] = useState(false);

  const loadActivities = useCallback(async (leadId: string) => {
    const res = await request.get({
      entity: `/crm/activities?entityType=lead&entityId=${encodeURIComponent(leadId)}`,
    });
    if (res?.success && Array.isArray(res.result)) {
      setActivities(res.result);
    }
  }, []);

  useEffect(() => {
    if (!open || !lead) return;
    form.setFieldsValue({
      firstName: lead.firstName,
      lastName: lead.lastName,
      email: lead.email || '',
      phone: lead.phone || '',
      company: lead.company || '',
      jobTitle: lead.jobTitle || '',
      address: lead.address || '',
      country: lead.country || '',
      status: lead.status || 'new',
      source: lead.source || '',
      estimatedValue: Number(lead.estimatedValue) || 0,
      score: Number(lead.score) || 50,
      tags: Array.isArray(lead.tags) ? lead.tags : [],
      nextFollowUp: lead.nextFollowUp ? dayjs(lead.nextFollowUp) : undefined,
      notes: lead.notes || '',
    });
    actForm.resetFields();
    actForm.setFieldsValue({ type: 'note' });
    void loadActivities(lead._id);
  }, [open, lead, form, actForm, loadActivities]);

  const handleSave = async () => {
    if (!lead) return;
    try {
      const values = await form.validateFields();
      setSaving(true);
      const res = await request.update({
        entity: 'lead',
        id: lead._id,
        jsonData: {
          ...values,
          nextFollowUp: values.nextFollowUp ? values.nextFollowUp.toISOString() : null,
        },
      });
      if (res?.success) {
        message.success('Lead actualizado');
        onUpdated();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleConvert = async () => {
    if (!lead) return;
    setConverting(true);
    try {
      const res = await request.post({
        entity: `/lead/${lead._id}/convert`,
        jsonData: {},
      });
      if (res?.success) {
        message.success('Lead convertido a Cliente en CRM');
        onUpdated();
        void loadActivities(lead._id);
      }
    } finally {
      setConverting(false);
    }
  };

  const handleAddActivity = async () => {
    if (!lead) return;
    try {
      const values = await actForm.validateFields();
      setAddingAct(true);
      const res = await request.post({
        entity: '/crm/activities',
        jsonData: {
          entityType: 'lead',
          entityId: lead._id,
          type: values.type,
          title: values.title,
          content: values.content || '',
          dueDate: values.dueDate ? values.dueDate.toISOString() : null,
        },
      });
      if (res?.success) {
        message.success('Actividad registrada');
        actForm.resetFields();
        actForm.setFieldsValue({ type: 'note' });
        void loadActivities(lead._id);
      }
    } finally {
      setAddingAct(false);
    }
  };

  const toggleTask = async (act: any) => {
    const res = await request.patch({
      entity: `/crm/activities/${act._id}`,
      jsonData: { completed: !act.completed },
    });
    if (res?.success && lead) void loadActivities(lead._id);
  };

  const removeActivity = async (act: any) => {
    const res = await request.delete({ entity: '/crm/activities', id: act._id });
    if (res?.success && lead) void loadActivities(lead._id);
  };

  if (!lead) return null;

  const cleanPhone = String(lead.phone || '').replace(/[^\d]/g, '');
  const fullName = `${lead.firstName || ''} ${lead.lastName || ''}`.trim();
  const stageMeta = LEAD_STAGES.find((s) => s.key === lead.status) || LEAD_STAGES[0];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      destroyOnHidden
      styles={{ wrapper: { width: 'min(720px, 100vw)' }, body: { paddingTop: 12 } }}
      title={
        <div>
          <Title level={4} style={{ margin: 0 }}>{fullName}</Title>
          <Text type="secondary" style={{ fontSize: 12.5 }}>
            {lead.company || 'Sin empresa'} {lead.jobTitle ? `· ${lead.jobTitle}` : ''}
          </Text>
        </div>
      }
      extra={
        <Space wrap>
          {!lead.convertedClientId ? (
            <Popconfirm
              title="¿Convertir este lead en cliente?"
              description="Se creará un registro en Clientes y la oportunidad pasará a Ganado."
              onConfirm={() => void handleConvert()}
            >
              <Button type="primary" icon={<SwapOutlined />} loading={converting}>
                Convertir a Cliente
              </Button>
            </Popconfirm>
          ) : (
            <Button onClick={() => navigate('/customer')}>Ver en Clientes</Button>
          )}
        </Space>
      }
    >
      {/* Quick communication bar */}
      <div
        style={{
          padding: 14,
          borderRadius: 12,
          background: 'var(--surface-subtle)',
          border: '1px solid var(--border-subtle)',
          marginBottom: 16,
        }}
      >
        <Row gutter={[12, 12]} align="middle">
          <Col xs={12} sm={8}>
            <Text type="secondary" style={{ fontSize: 11 }}>Valor estimado</Text>
            <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: 'var(--brand-primary)' }}>
              ${(Number(lead.estimatedValue) || 0).toLocaleString('es-NI', { minimumFractionDigits: 2 })}
            </div>
          </Col>
          <Col xs={12} sm={8}>
            <Text type="secondary" style={{ fontSize: 11 }}>Score de oportunidad</Text>
            <Progress
              percent={Number(lead.score) || 0}
              size="small"
              strokeColor={stageMeta.color}
            />
          </Col>
          <Col xs={24} sm={8}>
            <Space wrap>
              {cleanPhone && (
                <Button
                  size="small"
                  icon={<WhatsAppOutlined />}
                  style={{ color: '#10B981', borderColor: '#10B981' }}
                  onClick={() => window.open(`https://wa.me/${cleanPhone}`, '_blank')}
                >
                  WhatsApp
                </Button>
              )}
              {lead.phone && (
                <Button size="small" icon={<PhoneOutlined />} href={`tel:${lead.phone}`} />
              )}
              {lead.email && (
                <Button size="small" icon={<MailOutlined />} href={`mailto:${lead.email}`} />
              )}
            </Space>
          </Col>
        </Row>
      </div>

      <Tabs
        items={[
          {
            key: 'timeline',
            label: `Actividades (${activities.length})`,
            children: (
              <div>
                <Form
                  form={actForm}
                  layout="vertical"
                  style={{
                    padding: 14,
                    borderRadius: 10,
                    border: '1px solid var(--border-subtle)',
                    marginBottom: 18,
                  }}
                >
                  <Row gutter={[10, 0]}>
                    <Col xs={24} sm={8}>
                      <Form.Item name="type" label="Tipo" rules={[{ required: true }]}>
                        <Select
                          options={Object.entries(ACTIVITY_META).map(([k, v]) => ({
                            value: k,
                            label: v.label,
                          }))}
                        />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={16}>
                      <Form.Item
                        name="title"
                        label="Resumen"
                        rules={[{ required: true, message: 'Escribe un título.' }]}
                      >
                        <Input placeholder="Ej. Llamada de seguimiento / Enviar propuesta" />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={14}>
                      <Form.Item name="content" label="Detalle">
                        <Input.TextArea rows={2} placeholder="Notas o acuerdos..." />
                      </Form.Item>
                    </Col>
                    <Col xs={24} sm={10}>
                      <Form.Item name="dueDate" label="Fecha seguimiento (opcional)">
                        <DatePicker style={{ width: '100%' }} showTime />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    loading={addingAct}
                    onClick={() => void handleAddActivity()}
                  >
                    Registrar actividad
                  </Button>
                </Form>

                {activities.length === 0 ? (
                  <Empty description="Aún no hay actividades registradas." />
                ) : (
                  <Timeline
                    items={activities.map((act) => {
                      const meta = ACTIVITY_META[act.type] || ACTIVITY_META.note;
                      return {
                        color: act.completed ? 'gray' : meta.color,
                        content: (
                          <div style={{ paddingBottom: 8 }}>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: 8,
                              }}
                            >
                              <Space size={6}>
                                <Tag color={meta.color} icon={meta.icon}>
                                  {meta.label}
                                </Tag>
                                <span
                                  style={{
                                    fontWeight: 600,
                                    textDecoration: act.completed ? 'line-through' : 'none',
                                  }}
                                >
                                  {act.title}
                                </span>
                              </Space>
                              <Space size={2}>
                                {act.type === 'task' && (
                                  <Checkbox
                                    checked={act.completed}
                                    onChange={() => void toggleTask(act)}
                                  />
                                )}
                                <Button
                                  type="text"
                                  size="small"
                                  danger
                                  icon={<DeleteOutlined />}
                                  onClick={() => void removeActivity(act)}
                                />
                              </Space>
                            </div>
                            {act.content && (
                              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 4 }}>
                                {act.content}
                              </div>
                            )}
                            <Text type="secondary" style={{ fontSize: 11 }}>
                              {new Date(act.created).toLocaleString('es-NI')}
                              {act.dueDate ? ` · Seguimiento: ${new Date(act.dueDate).toLocaleString('es-NI')}` : ''}
                            </Text>
                          </div>
                        ),
                      };
                    })}
                  />
                )}
              </div>
            ),
          },
          {
            key: 'details',
            label: 'Datos del Lead',
            children: (
              <Form form={form} layout="vertical">
                <Row gutter={[12, 0]}>
                  <Col xs={24} sm={12}>
                    <Form.Item name="firstName" label="Nombre" rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item name="lastName" label="Apellido" rules={[{ required: true }]}>
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item name="company" label="Empresa">
                      <Input />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item name="jobTitle" label="Cargo">
                      <Input />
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
                  <Col xs={12} sm={8}>
                    <Form.Item name="status" label="Etapa">
                      <Select options={LEAD_STAGES.map((s) => ({ value: s.key, label: s.label }))} />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={8}>
                    <Form.Item name="estimatedValue" label="Valor ($)">
                      <InputNumber min={0} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={8}>
                    <Form.Item name="score" label="Score (0-100)">
                      <InputNumber min={0} max={100} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={12} sm={12}>
                    <Form.Item name="source" label="Fuente">
                      <Select
                        allowClear
                        options={[
                          { value: 'whatsapp', label: 'WhatsApp' },
                          { value: 'website', label: 'Sitio Web' },
                          { value: 'instagram', label: 'Instagram' },
                          { value: 'facebook', label: 'Facebook' },
                          { value: 'referral', label: 'Referido' },
                          { value: 'cold_call', label: 'Prospección' },
                        ]}
                      />
                    </Form.Item>
                  </Col>
                  <Col xs={24} sm={12}>
                    <Form.Item name="nextFollowUp" label="Próximo seguimiento">
                      <DatePicker style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col xs={24}>
                    <Form.Item name="tags" label="Etiquetas">
                      <Select mode="tags" tokenSeparators={[',']} />
                    </Form.Item>
                  </Col>
                  <Col xs={24}>
                    <Form.Item name="notes" label="Notas generales">
                      <Input.TextArea rows={3} />
                    </Form.Item>
                  </Col>
                </Row>
                <Button
                  type="primary"
                  icon={<SaveOutlined />}
                  loading={saving}
                  onClick={() => void handleSave()}
                >
                  Guardar cambios
                </Button>
              </Form>
            ),
          },
        ]}
      />
    </Drawer>
  );
}
