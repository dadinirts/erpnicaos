import { useCallback, useEffect, useState } from 'react';
import {
  Button,
  Card,
  Col,
  Descriptions,
  Drawer,
  Empty,
  Form,
  Input,
  Row,
  Select,
  Skeleton,
  Space,
  Table,
  Tabs,
  Tag,
  Timeline,
  Typography,
  message,
} from 'antd';
import {
  FileTextOutlined,
  PlusOutlined,
  WhatsAppOutlined,
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { request } from '@/request';
import { useMoney } from '@/settings';

const { Title, Text } = Typography;

export default function Customer360Drawer({
  open,
  clientId,
  onClose,
}: {
  open: boolean;
  clientId: string | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { moneyFormatter } = useMoney();
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<any | null>(null);
  const [actForm] = Form.useForm();
  const [addingAct, setAddingAct] = useState(false);

  const loadProfile = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const res = await request.get({ entity: `/client/${id}/profile360` });
      if (res?.success) setProfile(res.result);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && clientId) {
      actForm.resetFields();
      actForm.setFieldsValue({ type: 'note' });
      void loadProfile(clientId);
    }
  }, [open, clientId, loadProfile, actForm]);

  const handleAddActivity = async () => {
    if (!clientId) return;
    const values = await actForm.validateFields();
    setAddingAct(true);
    try {
      const res = await request.post({
        entity: '/crm/activities',
        jsonData: {
          entityType: 'client',
          entityId: clientId,
          type: values.type,
          title: values.title,
          content: values.content || '',
        },
      });
      if (res?.success) {
        message.success('Actividad registrada');
        actForm.resetFields();
        actForm.setFieldsValue({ type: 'note' });
        void loadProfile(clientId);
      }
    } finally {
      setAddingAct(false);
    }
  };

  const client = profile?.client;
  const stats = profile?.stats;
  const cleanPhone = String(client?.phone || '').replace(/[^\d]/g, '');

  return (
    <Drawer
      open={open}
      onClose={onClose}
      destroyOnHidden
      styles={{ wrapper: { width: 'min(780px, 100vw)' }, body: { paddingTop: 12 } }}
      title={
        client ? (
          <div>
            <Title level={4} style={{ margin: 0 }}>{client.name}</Title>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {client.company || 'Cliente'} {client.taxId ? `· RUC: ${client.taxId}` : ''}
            </Text>
          </div>
        ) : (
          'Perfil 360° del Cliente'
        )
      }
      extra={
        client && (
          <Space wrap>
            {cleanPhone && (
              <Button
                icon={<WhatsAppOutlined />}
                style={{ color: '#10B981', borderColor: '#10B981' }}
                onClick={() => window.open(`https://wa.me/${cleanPhone}`, '_blank')}
              >
                WhatsApp
              </Button>
            )}
            <Button
              type="primary"
              icon={<FileTextOutlined />}
              onClick={() => navigate('/invoice/create')}
            >
              Facturar
            </Button>
          </Space>
        )
      }
    >
      {loading || !profile ? (
        <Skeleton active paragraph={{ rows: 10 }} />
      ) : (
        <div>
          <Row gutter={[12, 12]} style={{ marginBottom: 16 }}>
            <Col xs={8}>
              <Card size="small" style={{ borderTop: '3px solid var(--brand-primary)' }}>
                <Text type="secondary" style={{ fontSize: 11.5 }}>Total Facturado</Text>
                <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700 }}>
                  {moneyFormatter({ amount: stats.totalInvoiced })}
                </div>
              </Card>
            </Col>
            <Col xs={8}>
              <Card size="small" style={{ borderTop: '3px solid #10B981' }}>
                <Text type="secondary" style={{ fontSize: 11.5 }}>Cobrado</Text>
                <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: '#10B981' }}>
                  {moneyFormatter({ amount: stats.totalPaid })}
                </div>
              </Card>
            </Col>
            <Col xs={8}>
              <Card size="small" style={{ borderTop: '3px solid #F59E0B' }}>
                <Text type="secondary" style={{ fontSize: 11.5 }}>Saldo Pendiente</Text>
                <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, color: '#F59E0B' }}>
                  {moneyFormatter({ amount: stats.totalPending })}
                </div>
              </Card>
            </Col>
          </Row>

          <Descriptions size="small" bordered column={{ xs: 1, sm: 2 }} style={{ marginBottom: 16 }}>
            <Descriptions.Item label="Segmento">
              <Tag color={client.segment === 'vip' ? 'gold' : 'blue'}>
                {String(client.segment || 'regular').toUpperCase()}
              </Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Límite crédito">
              {moneyFormatter({ amount: client.creditLimit || 0 })}
            </Descriptions.Item>
            <Descriptions.Item label="Email">{client.email || '-'}</Descriptions.Item>
            <Descriptions.Item label="Teléfono">{client.phone || '-'}</Descriptions.Item>
            <Descriptions.Item label="Ciudad / País">
              {[client.city, client.country].filter(Boolean).join(', ') || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="Dirección">{client.address || '-'}</Descriptions.Item>
          </Descriptions>

          <Tabs
            items={[
              {
                key: 'invoices',
                label: `Facturas (${profile.invoices.length})`,
                children: (
                  <Table
                    rowKey="_id"
                    size="small"
                    pagination={{ pageSize: 6 }}
                    dataSource={profile.invoices}
                    columns={[
                      {
                        title: '#',
                        render: (_: any, r: any) => (
                          <a onClick={() => navigate(`/invoice/read/${r._id}`)}>
                            #{r.number}/{r.year}
                          </a>
                        ),
                      },
                      {
                        title: 'Total',
                        dataIndex: 'total',
                        render: (v: number) => moneyFormatter({ amount: v }),
                      },
                      {
                        title: 'Pago',
                        dataIndex: 'paymentStatus',
                        render: (st: string) => (
                          <Tag color={st === 'paid' ? 'success' : st === 'partially' ? 'warning' : 'error'}>
                            {st}
                          </Tag>
                        ),
                      },
                    ]}
                  />
                ),
              },
              {
                key: 'quotes',
                label: `Cotizaciones (${profile.quotes.length})`,
                children: (
                  <Table
                    rowKey="_id"
                    size="small"
                    pagination={{ pageSize: 6 }}
                    dataSource={profile.quotes}
                    columns={[
                      {
                        title: '#',
                        render: (_: any, r: any) => (
                          <a onClick={() => navigate(`/quote/read/${r._id}`)}>
                            #{r.number}/{r.year}
                          </a>
                        ),
                      },
                      {
                        title: 'Total',
                        dataIndex: 'total',
                        render: (v: number) => moneyFormatter({ amount: v }),
                      },
                      { title: 'Estado', dataIndex: 'status', render: (s: string) => <Tag>{s}</Tag> },
                    ]}
                  />
                ),
              },
              {
                key: 'payments',
                label: `Pagos (${profile.payments.length})`,
                children: (
                  <Table
                    rowKey="_id"
                    size="small"
                    pagination={{ pageSize: 6 }}
                    dataSource={profile.payments}
                    columns={[
                      { title: '#', dataIndex: 'number' },
                      {
                        title: 'Monto',
                        dataIndex: 'amount',
                        render: (v: number) => moneyFormatter({ amount: v }),
                      },
                      {
                        title: 'Fecha',
                        dataIndex: 'date',
                        render: (d: string) => new Date(d).toLocaleDateString('es-NI'),
                      },
                    ]}
                  />
                ),
              },
              {
                key: 'activities',
                label: `Notas (${profile.activities.length})`,
                children: (
                  <div>
                    <Form form={actForm} layout="vertical" style={{ marginBottom: 16 }}>
                      <Row gutter={[8, 0]}>
                        <Col xs={24} sm={8}>
                          <Form.Item name="type" label="Tipo" rules={[{ required: true }]}>
                            <Select
                              options={[
                                { value: 'note', label: 'Nota' },
                                { value: 'call', label: 'Llamada' },
                                { value: 'whatsapp', label: 'WhatsApp' },
                                { value: 'meeting', label: 'Reunión' },
                              ]}
                            />
                          </Form.Item>
                        </Col>
                        <Col xs={24} sm={16}>
                          <Form.Item name="title" label="Título" rules={[{ required: true }]}>
                            <Input placeholder="Ej. Acuerdo de crédito / Seguimiento cobro" />
                          </Form.Item>
                        </Col>
                        <Col xs={24}>
                          <Form.Item name="content" label="Detalle">
                            <Input.TextArea rows={2} />
                          </Form.Item>
                        </Col>
                      </Row>
                      <Button
                        type="primary"
                        icon={<PlusOutlined />}
                        loading={addingAct}
                        onClick={() => void handleAddActivity()}
                      >
                        Agregar nota
                      </Button>
                    </Form>
                    {profile.activities.length === 0 ? (
                      <Empty description="Sin notas registradas." />
                    ) : (
                      <Timeline
                        items={profile.activities.map((a: any) => ({
                          content: (
                            <div>
                              <Tag>{a.type}</Tag> <strong>{a.title}</strong>
                              {a.content && <div style={{ color: 'var(--text-secondary)' }}>{a.content}</div>}
                              <Text type="secondary" style={{ fontSize: 11 }}>
                                {new Date(a.created).toLocaleString('es-NI')}
                              </Text>
                            </div>
                          ),
                        }))}
                      />
                    )}
                  </div>
                ),
              },
            ]}
          />
        </div>
      )}
    </Drawer>
  );
}
