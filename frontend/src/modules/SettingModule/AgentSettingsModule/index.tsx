import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Checkbox,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  CopyOutlined,
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  SyncOutlined,
} from '@ant-design/icons';
import { request } from '@/request';
import { API_BASE_URL } from '@/config/serverApiConfig';

const { Title, Text, Paragraph } = Typography;

interface ScopeDef {
  key: string;
  label: string;
  description: string;
  dangerous?: boolean;
}

interface AgentRecord {
  id: string;
  name: string;
  description: string | null;
  clientId: string;
  secretPrefix: string;
  scopes: string[];
  enabled: boolean;
  revokedAt: string | null;
  expiresAt: string | null;
  allowedIps: string[];
  rateLimitPerMinute: number;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  _count?: { auditLogs: number };
}

interface AuditLogRecord {
  id: string;
  agentName: string | null;
  clientId: string | null;
  method: string;
  path: string;
  scopeUsed: string | null;
  entity: string | null;
  statusCode: number;
  success: boolean;
  dryRun: boolean;
  ip: string | null;
  durationMs: number | null;
  errorMessage: string | null;
  created: string;
}

const DEFAULT_SCOPES = [
  'read:all',
  'write:crm',
  'write:catalog',
  'write:sales',
  'write:finance',
  'write:settings',
];

export default function AgentSettingsModule() {
  const [agents, setAgents] = useState<AgentRecord[]>([]);
  const [scopes, setScopes] = useState<ScopeDef[]>([]);
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [logsLoading, setLogsLoading] = useState(false);
  const [filterAgentId, setFilterAgentId] = useState<string | undefined>();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AgentRecord | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [form] = Form.useForm();

  const [secretModal, setSecretModal] = useState<{
    open: boolean;
    name: string;
    clientId: string;
    clientSecret: string;
  }>({ open: false, name: '', clientId: '', clientSecret: '' });

  const agentBaseUrl = `${API_BASE_URL}agent/v1`;

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      message.success(`${label} copiado`);
    } catch {
      message.warning('No se pudo copiar automáticamente.');
    }
  };

  const fetchAgentsAndScopes = useCallback(async () => {
    setLoading(true);
    try {
      const [agentsRes, scopesRes] = await Promise.all([
        request.get({ entity: '/admin/agents' }),
        request.get({ entity: '/admin/agents/scopes' }),
      ]);
      if (agentsRes?.success && Array.isArray(agentsRes.result)) {
        setAgents(agentsRes.result as AgentRecord[]);
      }
      if (scopesRes?.success && Array.isArray(scopesRes.result)) {
        setScopes(scopesRes.result as ScopeDef[]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchLogs = useCallback(async (agentId?: string) => {
    setLogsLoading(true);
    try {
      const query = agentId ? `?limit=50&agentId=${encodeURIComponent(agentId)}` : '?limit=50';
      const res = await request.get({ entity: `/admin/agents/audit-logs${query}` });
      if (res?.success && Array.isArray(res.result)) {
        setLogs(res.result as AuditLogRecord[]);
      }
    } finally {
      setLogsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAgentsAndScopes();
    void fetchLogs();
  }, [fetchAgentsAndScopes, fetchLogs]);

  const openCreateModal = () => {
    setEditing(null);
    form.resetFields();
    form.setFieldsValue({
      scopes: DEFAULT_SCOPES,
      rateLimitPerMinute: 60,
      allowedIpsText: '',
    });
    setFormOpen(true);
  };

  const openEditModal = (record: AgentRecord) => {
    setEditing(record);
    form.setFieldsValue({
      name: record.name,
      description: record.description || '',
      scopes: record.scopes,
      rateLimitPerMinute: record.rateLimitPerMinute,
      allowedIpsText: (record.allowedIps || []).join(', '),
    });
    setFormOpen(true);
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSubmitting(true);
      const allowedIps = String(values.allowedIpsText || '')
        .split(/[,\n]/)
        .map((ip: string) => ip.trim())
        .filter(Boolean);

      const jsonData = {
        name: values.name,
        description: values.description || '',
        scopes: values.scopes,
        rateLimitPerMinute: values.rateLimitPerMinute || 60,
        allowedIps,
      };

      if (editing) {
        const res = await request.patch({
          entity: `/admin/agents/${editing.id}`,
          jsonData,
        });
        if (res?.success) {
          message.success('Agente actualizado');
          setFormOpen(false);
          void fetchAgentsAndScopes();
        }
      } else {
        const res = await request.post({
          entity: '/admin/agents',
          jsonData,
        });
        if (res?.success && res.result) {
          const payload = res.result as {
            agent: AgentRecord;
            clientId: string;
            clientSecret: string;
          };
          setFormOpen(false);
          setSecretModal({
            open: true,
            name: payload.agent.name,
            clientId: payload.clientId,
            clientSecret: payload.clientSecret,
          });
          void fetchAgentsAndScopes();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleEnabled = async (record: AgentRecord, enabled: boolean) => {
    const res = await request.patch({
      entity: `/admin/agents/${record.id}`,
      jsonData: { enabled },
    });
    if (res?.success) {
      message.success(enabled ? 'Agente activado' : 'Kill switch activado: agente pausado');
      void fetchAgentsAndScopes();
    }
  };

  const handleRotate = async (record: AgentRecord) => {
    const res = await request.post({
      entity: `/admin/agents/${record.id}/rotate-secret`,
      jsonData: {},
    });
    if (res?.success && res.result) {
      const payload = res.result as { clientId: string; clientSecret: string };
      setSecretModal({
        open: true,
        name: record.name,
        clientId: payload.clientId,
        clientSecret: payload.clientSecret,
      });
      void fetchAgentsAndScopes();
    }
  };

  const handleRevoke = async (record: AgentRecord) => {
    const res = await request.delete({ entity: '/admin/agents', id: record.id });
    if (res?.success) {
      message.success('Credencial revocada permanentemente');
      void fetchAgentsAndScopes();
    }
  };

  const curlSnippet = `curl -X POST "${agentBaseUrl}/auth/token" \\
  -H "Content-Type: application/json" \\
  -d '{"clientId":"${secretModal.clientId}","clientSecret":"${secretModal.clientSecret}"}'`;

  const agentColumns = [
    {
      title: 'Agente',
      dataIndex: 'name',
      render: (_: any, r: AgentRecord) => (
        <div>
          <div style={{ fontWeight: 600 }}>{r.name}</div>
          {r.description && (
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.description}
            </Text>
          )}
        </div>
      ),
    },
    {
      title: 'Client ID',
      dataIndex: 'clientId',
      render: (val: string) => (
        <Space size={4}>
          <Text code style={{ fontSize: 12 }}>
            {val}
          </Text>
          <Tooltip title="Copiar Client ID">
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => void copyText(val, 'Client ID')}
            />
          </Tooltip>
        </Space>
      ),
    },
    {
      title: 'Scopes',
      dataIndex: 'scopes',
      render: (list: string[]) => (
        <Space wrap size={[4, 4]}>
          {(list || []).map((s) => (
            <Tag key={s} color={s === 'admin:delete' ? 'error' : 'blue'}>
              {s}
            </Tag>
          ))}
        </Space>
      ),
    },
    {
      title: 'Estado / Kill Switch',
      key: 'status',
      render: (_: any, r: AgentRecord) =>
        r.revokedAt ? (
          <Tag color="default">Revocado</Tag>
        ) : (
          <Switch
            checked={r.enabled}
            checkedChildren="Activo"
            unCheckedChildren="Pausado"
            onChange={(checked) => void handleToggleEnabled(r, checked)}
          />
        ),
    },
    {
      title: 'Último uso',
      dataIndex: 'lastUsedAt',
      render: (val: string | null) =>
        val ? (
          <Text style={{ fontSize: 12 }}>{new Date(val).toLocaleString('es-NI')}</Text>
        ) : (
          <Text type="secondary" style={{ fontSize: 12 }}>
            Nunca
          </Text>
        ),
    },
    {
      title: 'Acciones',
      key: 'actions',
      render: (_: any, r: AgentRecord) =>
        r.revokedAt ? null : (
          <Space size={4}>
            <Tooltip title="Editar scopes y límites">
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                onClick={() => openEditModal(r)}
              />
            </Tooltip>
            <Popconfirm
              title="¿Rotar secreto?"
              description="Los JWT actuales de este agente dejarán de funcionar de inmediato."
              onConfirm={() => void handleRotate(r)}
            >
              <Tooltip title="Rotar secreto">
                <Button type="text" size="small" icon={<SyncOutlined />} />
              </Tooltip>
            </Popconfirm>
            <Popconfirm
              title="¿Revocar permanentemente?"
              description="Esta acción bloquea la credencial de forma definitiva."
              onConfirm={() => void handleRevoke(r)}
            >
              <Tooltip title="Revocar">
                <Button type="text" size="small" danger icon={<DeleteOutlined />} />
              </Tooltip>
            </Popconfirm>
          </Space>
        ),
    },
  ];

  const logColumns = [
    {
      title: 'Fecha',
      dataIndex: 'created',
      render: (val: string) => (
        <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
          {new Date(val).toLocaleString('es-NI')}
        </span>
      ),
    },
    {
      title: 'Agente',
      dataIndex: 'agentName',
      render: (val: string | null, r: AuditLogRecord) => val || r.clientId || 'Desconocido',
    },
    {
      title: 'Petición',
      key: 'req',
      render: (_: any, r: AuditLogRecord) => (
        <Space size={6}>
          <Tag
            color={
              r.method === 'DELETE'
                ? 'error'
                : r.method === 'POST'
                  ? 'green'
                  : r.method === 'PATCH'
                    ? 'orange'
                    : 'blue'
            }
          >
            {r.method}
          </Tag>
          <Text code style={{ fontSize: 11.5 }}>
            {r.path}
          </Text>
          {r.dryRun && <Tag color="purple">DRY-RUN</Tag>}
        </Space>
      ),
    },
    {
      title: 'Estado',
      dataIndex: 'statusCode',
      render: (code: number, r: AuditLogRecord) => (
        <Tag color={r.success ? 'success' : 'error'}>{code}</Tag>
      ),
    },
    {
      title: 'Latencia',
      dataIndex: 'durationMs',
      render: (ms: number | null) => (ms != null ? `${ms} ms` : '-'),
    },
  ];

  return (
    <div style={{ maxWidth: 960 }}>
      <Alert
        type="info"
        showIcon
        icon={<SafetyCertificateOutlined />}
        message="Seguridad de API para Agentes IA (/api/agent/v1)"
        description="Autenticación en 2 pasos (Client ID + Secret → JWT de 15 min), permisos por scopes, rate limit, idempotencia, modo dry-run, kill switch inmediato y auditoría inmutable en PostgreSQL."
        style={{ marginBottom: 20 }}
      />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <Title level={4} style={{ margin: 0 }}>
          <RobotOutlined style={{ marginRight: 8, color: 'var(--brand-primary)' }} />
          Credenciales de Agentes IA
        </Title>
        <Space>
          <Button icon={<ReloadOutlined />} onClick={() => void fetchAgentsAndScopes()}>
            Actualizar
          </Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreateModal}>
            Crear Agente
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        size="small"
        loading={loading}
        dataSource={agents}
        columns={agentColumns}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Aún no hay agentes IA registrados.' }}
        style={{ marginBottom: 32 }}
      />

      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 14,
        }}
      >
        <Title level={4} style={{ margin: 0 }}>
          Auditoría en vivo
        </Title>
        <Space wrap>
          <Select
            allowClear
            placeholder="Filtrar por agente"
            style={{ width: 200 }}
            value={filterAgentId}
            onChange={(val) => {
              setFilterAgentId(val);
              void fetchLogs(val);
            }}
            options={agents.map((a) => ({ value: a.id, label: a.name }))}
          />
          <Button icon={<ReloadOutlined />} onClick={() => void fetchLogs(filterAgentId)}>
            Actualizar
          </Button>
        </Space>
      </div>

      <Table
        rowKey="id"
        size="small"
        loading={logsLoading}
        dataSource={logs}
        columns={logColumns}
        pagination={{ pageSize: 10 }}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Sin actividad registrada de agentes IA.' }}
      />

      {/* Create / Edit modal */}
      <Modal
        open={formOpen}
        title={editing ? `Editar agente: ${editing.name}` : 'Nuevo Agente de IA'}
        onCancel={() => setFormOpen(false)}
        onOk={() => void handleSave()}
        confirmLoading={submitting}
        okText={editing ? 'Guardar cambios' : 'Crear y generar credenciales'}
        width={580}
      >
        <Form form={form} layout="vertical">
          <Form.Item
            name="name"
            label="Nombre del agente"
            rules={[{ required: true, message: 'Ingresa un nombre identificativo.' }]}
          >
            <Input placeholder="Ej. Agente Ventas n8n" />
          </Form.Item>
          <Form.Item name="description" label="Descripción (opcional)">
            <Input placeholder="Uso previsto o integración asociada" />
          </Form.Item>
          <Form.Item
            name="scopes"
            label="Permisos (Scopes)"
            rules={[{ required: true, message: 'Selecciona al menos un scope.' }]}
          >
            <Checkbox.Group style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {scopes.map((s) => (
                <Checkbox key={s.key} value={s.key}>
                  <span style={{ fontWeight: 600 }}>{s.label}</span>{' '}
                  <Tag color={s.dangerous ? 'error' : 'default'}>{s.key}</Tag>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{s.description}</div>
                </Checkbox>
              ))}
            </Checkbox.Group>
          </Form.Item>
          <Form.Item
            name="rateLimitPerMinute"
            label="Límite de peticiones por minuto"
            rules={[{ required: true }]}
          >
            <InputNumber min={1} max={600} style={{ width: 160 }} />
          </Form.Item>
          <Form.Item
            name="allowedIpsText"
            label="IPs permitidas (opcional, separadas por coma)"
            tooltip="Déjalo vacío para permitir cualquier IP autorizada con JWT válido."
          >
            <Input placeholder="Ej. 190.10.20.30, 10.0.0.5" />
          </Form.Item>
        </Form>
      </Modal>

      {/* One-time secret display modal */}
      <Modal
        open={secretModal.open}
        title={`Credenciales de ${secretModal.name}`}
        onCancel={() => setSecretModal({ open: false, name: '', clientId: '', clientSecret: '' })}
        footer={
          <Button
            type="primary"
            onClick={() =>
              setSecretModal({ open: false, name: '', clientId: '', clientSecret: '' })
            }
          >
            Ya guardé el secreto
          </Button>
        }
        width={620}
      >
        <Alert
          type="warning"
          showIcon
          message="Guarda el Client Secret ahora mismo"
          description="Por seguridad solo se almacena su hash bcrypt. No volverá a mostrarse."
          style={{ marginBottom: 16 }}
        />
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <div>
            <Text strong>Base URL:</Text>{' '}
            <Text code copyable>
              {agentBaseUrl}
            </Text>
          </div>
          <div>
            <Text strong>Client ID:</Text>{' '}
            <Text code copyable>
              {secretModal.clientId}
            </Text>
          </div>
          <div>
            <Text strong>Client Secret:</Text>{' '}
            <Text code copyable>
              {secretModal.clientSecret}
            </Text>
          </div>
          <div>
            <Text strong>Ejemplo para obtener JWT (15 min):</Text>
            <Paragraph
              code
              copyable={{ text: curlSnippet }}
              style={{
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
                padding: 12,
                borderRadius: 8,
                background: 'var(--surface-subtle)',
                marginTop: 6,
              }}
            >
              {curlSnippet}
            </Paragraph>
          </div>
        </Space>
      </Modal>
    </div>
  );
}
