import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DownloadOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  SwapOutlined,
} from '@ant-design/icons';
import {
  Button,
  Card,
  Col,
  Input,
  InputNumber,
  Modal,
  Progress,
  Row,
  Segmented,
  Select,
  Space,
  Table,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { request } from '@/request';
import { useMoney } from '@/settings';
import { exportToCsv } from '@/utils/exportCsv';

const { Title, Text } = Typography;

export default function InventoryStockPage() {
  const { moneyFormatter } = useMoney();
  const [overview, setOverview] = useState<{ summary: any; items: any[] }>({
    summary: {},
    items: [],
  });
  const [movements, setMovements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [moveTypeFilter, setMoveTypeFilter] = useState<string | undefined>();

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedProdId, setSelectedProdId] = useState<string | undefined>();
  const [mode, setMode] = useState<'in' | 'out' | 'set'>('in');
  const [qty, setQty] = useState<number>(1);
  const [unitCost, setUnitCost] = useState<number | undefined>();
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, mvRes] = await Promise.all([
        request.get({ entity: '/inventorystock/overview' }),
        request.get({ entity: '/inventorystock/list?items=100&page=1' }),
      ]);
      if (ovRes?.success && ovRes.result) setOverview(ovRes.result as any);
      if (mvRes?.success && Array.isArray(mvRes.result)) setMovements(mvRes.result);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (overview.items || []).filter((p) => {
      if (q && !`${p.name || ''} ${p.sku || ''} ${p.barcode || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      if (stockFilter !== 'all' && p.stockStatus !== stockFilter) return false;
      return true;
    });
  }, [overview.items, search, stockFilter]);

  const filteredMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return movements.filter((m) => {
      if (moveTypeFilter && m.type !== moveTypeFilter) return false;
      if (q && !`${m.product?.name || ''} ${m.reference || ''} ${m.notes || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [movements, search, moveTypeFilter]);

  const selectedProduct = (overview.items || []).find((p) => p._id === selectedProdId);
  const projectedStock = selectedProduct
    ? mode === 'set'
      ? qty
      : mode === 'in'
        ? (selectedProduct.stockQuantity || 0) + qty
        : Math.max(0, (selectedProduct.stockQuantity || 0) - qty)
    : 0;

  const openAdjust = (productId?: string) => {
    setSelectedProdId(productId);
    setMode('in');
    setQty(1);
    setUnitCost(undefined);
    setReference('');
    setNotes('');
    setModalOpen(true);
  };

  const handleAdjustSubmit = async () => {
    if (!selectedProdId) {
      message.warning('Selecciona un producto.');
      return;
    }
    setSaving(true);
    try {
      const res = await request.post({
        entity: `/product/${selectedProdId}/quick-stock`,
        jsonData: {
          mode,
          quantity: qty,
          unitCost,
          reference: reference || undefined,
          notes: notes || undefined,
        },
      });
      if (res?.success) {
        message.success('Movimiento registrado');
        setModalOpen(false);
        void loadAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const exportKardex = () => {
    exportToCsv(
      'kardex-inventario-cacao',
      [
        { key: 'created', label: 'Fecha' },
        { key: 'productName', label: 'Producto' },
        { key: 'type', label: 'Tipo' },
        { key: 'quantity', label: 'Cantidad' },
        { key: 'unitCost', label: 'Costo Unit.' },
        { key: 'costTotal', label: 'Costo Total' },
        { key: 'reference', label: 'Referencia' },
        { key: 'notes', label: 'Notas' },
      ],
      filteredMovements.map((m) => ({
        ...m,
        productName: m.product?.name || '',
        created: new Date(m.created).toLocaleString('es-NI'),
      }))
    );
  };

  const sum = overview.summary || {};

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
            Inventario &amp; Kardex
          </Title>
          <Text type="secondary">Valoración en tiempo real, alertas de reposición, conteo físico e historial de movimientos.</Text>
        </div>
        <Space wrap>
          <Button icon={<DownloadOutlined />} onClick={exportKardex}>Exportar Kardex</Button>
          <Button icon={<ReloadOutlined />} onClick={() => void loadAll()} />
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openAdjust()}>
            Registrar movimiento
          </Button>
        </Space>
      </div>

      {/* KPIs */}
      <Row gutter={[12, 12]} style={{ marginBottom: 18 }}>
        {[
          { label: 'Valor al costo', value: moneyFormatter({ amount: sum.totalCostValue || 0 }), color: 'var(--brand-primary)' },
          { label: 'Valor a la venta', value: moneyFormatter({ amount: sum.totalRetailValue || 0 }), color: '#0EA5E9' },
          { label: 'Ganancia potencial', value: `${moneyFormatter({ amount: sum.potentialProfit || 0 })} (${sum.marginPercent || 0}%)`, color: '#10B981' },
          { label: 'Bajo stock', value: sum.lowStockCount || 0, color: '#F59E0B' },
          { label: 'Agotados', value: sum.outOfStockCount || 0, color: '#EF4444' },
        ].map((kpi) => (
          <Col key={kpi.label} xs={12} md={8} xl={4}>
            <Card style={{ borderTop: `3px solid ${kpi.color}`, height: '100%' }} styles={{ body: { padding: 14 } }}>
              <Text type="secondary" style={{ fontSize: 12 }}>{kpi.label}</Text>
              <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700, marginTop: 4 }}>
                {kpi.value}
              </div>
            </Card>
          </Col>
        ))}
      </Row>

      <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 14 } }}>
        <Row gutter={[10, 10]} align="middle">
          <Col xs={24} md={12}>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              placeholder="Buscar producto, SKU, referencia o nota..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={24} md={12} style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Segmented
              value={stockFilter}
              onChange={(v) => setStockFilter(v as any)}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'low', label: 'Bajo stock' },
                { value: 'out', label: 'Agotados' },
              ]}
            />
          </Col>
        </Row>
      </Card>

      <div className="whiteBox shadow" style={{ padding: 12 }}>
        <Tabs
          items={[
            {
              key: 'stock',
              label: `Existencias (${filteredItems.length})`,
              children: (
                <Table
                  rowKey="_id"
                  size="small"
                  loading={loading}
                  dataSource={filteredItems}
                  scroll={{ x: 'max-content' }}
                  columns={[
                    {
                      title: 'Producto',
                      render: (_: any, r: any) => (
                        <div>
                          <div style={{ fontWeight: 600 }}>{r.name}</div>
                          <Text type="secondary" style={{ fontSize: 12 }}>{r.sku || 'Sin SKU'}</Text>
                        </div>
                      ),
                    },
                    { title: 'Físico', dataIndex: 'stockQuantity', render: (v: number) => <span className="tabular-nums">{v}</span> },
                    { title: 'Reservado', dataIndex: 'reservedQuantity', render: (v: number) => <span className="tabular-nums">{v}</span> },
                    {
                      title: 'Disponible',
                      dataIndex: 'availableQuantity',
                      render: (v: number, r: any) => (
                        <Tag color={r.stockStatus === 'out' ? 'error' : r.stockStatus === 'low' ? 'warning' : 'success'}>
                          {v} {r.unit || 'pcs'}
                        </Tag>
                      ),
                    },
                    {
                      title: 'Nivel',
                      width: 120,
                      render: (_: any, r: any) => {
                        const target = Math.max(1, (r.minStock || 5) * 3);
                        const pct = Math.min(100, Math.round((Math.max(0, r.availableQuantity) / target) * 100));
                        return (
                          <Progress
                            percent={pct}
                            size="small"
                            showInfo={false}
                            strokeColor={r.stockStatus === 'out' ? '#EF4444' : r.stockStatus === 'low' ? '#F59E0B' : '#10B981'}
                          />
                        );
                      },
                    },
                    {
                      title: 'Valor costo',
                      dataIndex: 'stockValueCost',
                      render: (v: number) => <span className="tabular-nums">{moneyFormatter({ amount: v })}</span>,
                    },
                    {
                      title: 'Acción',
                      render: (_: any, r: any) => (
                        <Button size="small" icon={<SwapOutlined />} onClick={() => openAdjust(r._id)}>
                          Ajustar
                        </Button>
                      ),
                    },
                  ]}
                />
              ),
            },
            {
              key: 'kardex',
              label: `Kardex de Movimientos (${filteredMovements.length})`,
              children: (
                <div>
                  <Select
                    allowClear
                    placeholder="Filtrar por tipo"
                    style={{ width: 200, marginBottom: 12 }}
                    value={moveTypeFilter}
                    onChange={setMoveTypeFilter}
                    options={[
                      { value: 'in', label: 'Entrada (+)' },
                      { value: 'out', label: 'Salida (-)' },
                      { value: 'adjustment', label: 'Ajuste' },
                    ]}
                  />
                  <Table
                    rowKey="_id"
                    size="small"
                    loading={loading}
                    dataSource={filteredMovements}
                    scroll={{ x: 'max-content' }}
                    columns={[
                      {
                        title: 'Fecha',
                        dataIndex: 'created',
                        render: (d: string) => new Date(d).toLocaleString('es-NI'),
                      },
                      { title: 'Producto', dataIndex: ['product', 'name'] },
                      {
                        title: 'Tipo',
                        dataIndex: 'type',
                        render: (t: string) => (
                          <Tag color={t === 'in' ? 'success' : t === 'out' ? 'error' : 'blue'}>
                            {t === 'in' ? 'Entrada' : t === 'out' ? 'Salida' : 'Ajuste'}
                          </Tag>
                        ),
                      },
                      { title: 'Cant.', dataIndex: 'quantity', render: (v: number) => <span className="tabular-nums">{v}</span> },
                      { title: 'Referencia', dataIndex: 'reference', render: (v: string) => v || '-' },
                      { title: 'Notas', dataIndex: 'notes', render: (v: string) => v || '-' },
                    ]}
                  />
                </div>
              ),
            },
          ]}
        />
      </div>

      {/* Adjust Stock Modal */}
      <Modal
        open={modalOpen}
        title="Registrar movimiento / Conteo físico"
        onCancel={() => setModalOpen(false)}
        onOk={() => void handleAdjustSubmit()}
        confirmLoading={saving}
        okText="Aplicar movimiento"
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <div>
            <Text style={{ display: 'block', marginBottom: 4 }}>Producto</Text>
            <Select
              showSearch
              optionFilterProp="label"
              style={{ width: '100%' }}
              placeholder="Seleccionar producto"
              value={selectedProdId}
              onChange={setSelectedProdId}
              options={(overview.items || []).map((p) => ({
                value: p._id,
                label: `${p.name} (Stock: ${p.stockQuantity})`,
              }))}
            />
          </div>
          <Segmented
            block
            value={mode}
            onChange={(v) => setMode(v as any)}
            options={[
              { value: 'in', label: 'Entrada (+)' },
              { value: 'out', label: 'Salida (-)' },
              { value: 'set', label: 'Conteo exacto (=)' },
            ]}
          />
          <Row gutter={[10, 0]}>
            <Col span={12}>
              <Text style={{ display: 'block', marginBottom: 4 }}>Cantidad</Text>
              <InputNumber min={0} value={qty} onChange={(v) => setQty(Number(v) || 0)} style={{ width: '100%' }} />
            </Col>
            <Col span={12}>
              <Text style={{ display: 'block', marginBottom: 4 }}>Costo unitario (opcional)</Text>
              <InputNumber min={0} value={unitCost} onChange={(v) => setUnitCost(v ?? undefined)} style={{ width: '100%' }} prefix="$" />
            </Col>
          </Row>
          {selectedProduct && (
            <div style={{ padding: 10, borderRadius: 8, background: 'var(--surface-subtle)' }}>
              Stock actual: <strong>{selectedProduct.stockQuantity}</strong> → Nuevo stock:{' '}
              <strong style={{ color: 'var(--brand-primary)' }}>{projectedStock}</strong>
            </div>
          )}
          <Input placeholder="Referencia (ej. Orden de compra #12)" value={reference} onChange={(e) => setReference(e.target.value)} />
          <Input.TextArea rows={2} placeholder="Notas o motivo del movimiento" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Space>
      </Modal>
    </div>
  );
}
