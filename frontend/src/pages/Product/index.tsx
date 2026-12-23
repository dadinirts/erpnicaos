import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AppstoreOutlined,
  BarsOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SearchOutlined,
  StarFilled,
  SwapOutlined,
  UploadOutlined,
} from '@ant-design/icons';
import {
  Avatar,
  Button,
  Card,
  Col,
  Empty,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import { request } from '@/request';
import { useMoney } from '@/settings';
import { exportToCsv } from '@/utils/exportCsv';
import ProductEditorDrawer from './ProductEditorDrawer';
import ProductImportModal from './ProductImportModal';

const { Title, Text } = Typography;

export default function ProductPage() {
  const { moneyFormatter } = useMoney();
  const [products, setProducts] = useState<any[]>([]);
  const [categories, setCategories] = useState<Array<{ _id: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');

  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<string | undefined>();
  const [filterStatus, setFilterStatus] = useState<string | undefined>();
  const [filterStock, setFilterStock] = useState<string | undefined>();

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const [stockModal, setStockModal] = useState<{ open: boolean; product: any | null }>({
    open: false,
    product: null,
  });
  const [stockMode, setStockMode] = useState<'in' | 'out' | 'set'>('in');
  const [stockQty, setStockQty] = useState<number>(1);
  const [stockNotes, setStockNotes] = useState('');
  const [stockSaving, setStockSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        request.listAll({ entity: 'product' }),
        request.listAll({ entity: 'productcategory' }),
      ]);
      if (prodRes?.success && Array.isArray(prodRes.result)) setProducts(prodRes.result);
      if (catRes?.success && Array.isArray(catRes.result)) setCategories(catRes.result as any);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (q) {
        const hay = `${p.name || ''} ${p.sku || ''} ${p.barcode || ''} ${(p.tags || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filterCategory && (p.category?._id || p.categoryId) !== filterCategory) return false;
      if (filterStatus && (p.status || 'published') !== filterStatus) return false;
      if (filterStock) {
        const avail = (p.stockQuantity || 0) - (p.reservedQuantity || 0);
        if (filterStock === 'out' && avail > 0) return false;
        if (filterStock === 'low' && (avail <= 0 || avail > (p.minStock || 0))) return false;
        if (filterStock === 'ok' && avail <= (p.minStock || 0)) return false;
      }
      return true;
    });
  }, [products, search, filterCategory, filterStatus, filterStock]);

  const stats = useMemo(() => {
    let published = 0;
    let onSale = 0;
    let lowOrOut = 0;
    for (const p of products) {
      if ((p.status || 'published') === 'published') published++;
      if (p.salePrice && p.salePrice > 0 && p.salePrice < p.price) onSale++;
      if (p.trackStock !== false) {
        const avail = (p.stockQuantity || 0) - (p.reservedQuantity || 0);
        if (avail <= (p.minStock || 0)) lowOrOut++;
      }
    }
    return { total: products.length, published, onSale, lowOrOut };
  }, [products]);

  const toggleStatus = async (record: any, checked: boolean) => {
    const nextStatus = checked ? 'published' : 'draft';
    const res = await request.update({
      entity: 'product',
      id: record._id,
      jsonData: { status: nextStatus, enabled: true },
    });
    if (res?.success) {
      message.success(checked ? 'Producto publicado' : 'Movido a borrador');
      void loadData();
    }
  };

  const duplicateProduct = async (record: any) => {
    const res = await request.post({
      entity: `/product/${record._id}/duplicate`,
      jsonData: {},
    });
    if (res?.success) {
      message.success('Producto duplicado como borrador');
      void loadData();
    }
  };

  const deleteProduct = async (record: any) => {
    const res = await request.delete({ entity: 'product', id: record._id });
    if (res?.success) {
      message.success('Producto eliminado');
      void loadData();
    }
  };

  const submitQuickStock = async () => {
    if (!stockModal.product) return;
    setStockSaving(true);
    try {
      const res = await request.post({
        entity: `/product/${stockModal.product._id}/quick-stock`,
        jsonData: {
          mode: stockMode,
          quantity: stockQty,
          notes: stockNotes || undefined,
        },
      });
      if (res?.success) {
        message.success('Stock actualizado');
        setStockModal({ open: false, product: null });
        setStockNotes('');
        void loadData();
      }
    } finally {
      setStockSaving(false);
    }
  };

  const handleExport = () => {
    exportToCsv(
      'productos-cacao-erp',
      [
        { key: 'name', label: 'Nombre' },
        { key: 'sku', label: 'SKU' },
        { key: 'barcode', label: 'Codigo Barras' },
        { key: 'categoryName', label: 'Categoria' },
        { key: 'status', label: 'Estado' },
        { key: 'price', label: 'Precio Regular' },
        { key: 'salePrice', label: 'Precio Oferta' },
        { key: 'costPrice', label: 'Costo' },
        { key: 'stockQuantity', label: 'Stock' },
        { key: 'minStock', label: 'Stock Minimo' },
        { key: 'unit', label: 'Unidad' },
        { key: 'tags', label: 'Etiquetas' },
      ],
      filtered.map((p) => ({
        ...p,
        categoryName: p.category?.name || '',
      }))
    );
  };

  const stockBadge = (record: any) => {
    if (record.trackStock === false) return <Tag>Sin control</Tag>;
    const avail = (record.stockQuantity || 0) - (record.reservedQuantity || 0);
    if (avail <= 0) return <Tag color="error">Agotado ({avail})</Tag>;
    if (avail <= (record.minStock || 0)) return <Tag color="warning">Bajo ({avail})</Tag>;
    return <Tag color="success">{avail} {record.unit || 'pcs'}</Tag>;
  };

  const columns = [
    {
      title: 'Producto',
      key: 'product',
      render: (_: any, r: any) => (
        <Space>
          <Avatar shape="square" size={44} src={r.image || undefined}>
            {r.name?.charAt(0)?.toUpperCase()}
          </Avatar>
          <div>
            <div style={{ fontWeight: 600 }}>
              {r.featured && <StarFilled style={{ color: '#F59E0B', marginRight: 5 }} />}
              {r.name}
            </div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              {r.sku || 'Sin SKU'} {r.barcode ? `· ${r.barcode}` : ''}
            </Text>
          </div>
        </Space>
      ),
    },
    {
      title: 'Categoría',
      dataIndex: ['category', 'name'],
      render: (val: string) => val || <Text type="secondary">-</Text>,
    },
    {
      title: 'Precio',
      key: 'price',
      render: (_: any, r: any) => {
        const hasSale = r.salePrice && r.salePrice > 0 && r.salePrice < r.price;
        return (
          <div className="tabular-nums">
            {hasSale ? (
              <>
                <span style={{ fontWeight: 700, color: '#10B981' }}>
                  {moneyFormatter({ amount: r.salePrice })}
                </span>{' '}
                <Text delete type="secondary" style={{ fontSize: 12 }}>
                  {moneyFormatter({ amount: r.price })}
                </Text>
              </>
            ) : (
              <span style={{ fontWeight: 600 }}>{moneyFormatter({ amount: r.price })}</span>
            )}
          </div>
        );
      },
    },
    {
      title: 'Stock',
      key: 'stock',
      render: (_: any, r: any) => stockBadge(r),
    },
    {
      title: 'Publicado',
      key: 'status',
      render: (_: any, r: any) => (
        <Switch
          size="small"
          checked={(r.status || 'published') === 'published'}
          onChange={(checked) => void toggleStatus(r, checked)}
        />
      ),
    },
    {
      title: 'Acciones',
      key: 'actions',
      fixed: 'right' as const,
      render: (_: any, r: any) => (
        <Space size={2}>
          <Tooltip title="Ajustar stock">
            <Button
              type="text"
              size="small"
              icon={<SwapOutlined />}
              onClick={() => {
                setStockMode('in');
                setStockQty(1);
                setStockModal({ open: true, product: r });
              }}
            />
          </Tooltip>
          <Tooltip title="Editar">
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => {
                setEditingProduct(r);
                setEditorOpen(true);
              }}
            />
          </Tooltip>
          <Tooltip title="Duplicar">
            <Button
              type="text"
              size="small"
              icon={<CopyOutlined />}
              onClick={() => void duplicateProduct(r)}
            />
          </Tooltip>
          <Popconfirm title="¿Eliminar este producto?" onConfirm={() => void deleteProduct(r)}>
            <Tooltip title="Eliminar">
              <Button type="text" size="small" danger icon={<DeleteOutlined />} />
            </Tooltip>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div>
      {/* Header */}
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
            Catálogo de Productos
          </Title>
          <Text type="secondary">Gestión completa de precios, ofertas, inventario, galería y atributos.</Text>
        </div>
        <Space wrap>
          <Button icon={<UploadOutlined />} onClick={() => setImportOpen(true)}>
            Importar CSV
          </Button>
          <Button icon={<DownloadOutlined />} onClick={handleExport}>
            Exportar
          </Button>
          <Button icon={<ReloadOutlined />} onClick={() => void loadData()} />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => {
              setEditingProduct(null);
              setEditorOpen(true);
            }}
          >
            Nuevo producto
          </Button>
        </Space>
      </div>

      {/* KPIs */}
      <Row gutter={[12, 12]} style={{ marginBottom: 18 }}>
        {[
          { label: 'Total productos', value: stats.total, color: 'var(--brand-primary)' },
          { label: 'Publicados', value: stats.published, color: '#10B981' },
          { label: 'En oferta', value: stats.onSale, color: '#0EA5E9' },
          { label: 'Bajo stock / Agotados', value: stats.lowOrOut, color: '#F59E0B' },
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
          <Col xs={24} md={8}>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: 'var(--text-muted)' }} />}
              placeholder="Buscar por nombre, SKU, código o etiqueta..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={12} md={4}>
            <Select
              allowClear
              placeholder="Categoría"
              style={{ width: '100%' }}
              value={filterCategory}
              onChange={setFilterCategory}
              options={categories.map((c) => ({ value: c._id, label: c.name }))}
            />
          </Col>
          <Col xs={12} md={4}>
            <Select
              allowClear
              placeholder="Estado"
              style={{ width: '100%' }}
              value={filterStatus}
              onChange={setFilterStatus}
              options={[
                { value: 'published', label: 'Publicado' },
                { value: 'draft', label: 'Borrador' },
                { value: 'archived', label: 'Archivado' },
              ]}
            />
          </Col>
          <Col xs={12} md={4}>
            <Select
              allowClear
              placeholder="Stock"
              style={{ width: '100%' }}
              value={filterStock}
              onChange={setFilterStock}
              options={[
                { value: 'ok', label: 'Disponible' },
                { value: 'low', label: 'Bajo stock' },
                { value: 'out', label: 'Agotado' },
              ]}
            />
          </Col>
          <Col xs={12} md={4} style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <Segmented
              value={viewMode}
              onChange={(v) => setViewMode(v as 'table' | 'grid')}
              options={[
                { value: 'table', icon: <BarsOutlined /> },
                { value: 'grid', icon: <AppstoreOutlined /> },
              ]}
            />
          </Col>
        </Row>
      </Card>

      {/* Table or Gallery Grid */}
      {viewMode === 'table' ? (
        <div className="whiteBox shadow" style={{ padding: 12 }}>
          <Table
            rowKey="_id"
            size="middle"
            loading={loading}
            dataSource={filtered}
            columns={columns}
            scroll={{ x: 'max-content' }}
            pagination={{ pageSize: 12, showSizeChanger: true }}
          />
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <Empty description="No hay productos que coincidan con el filtro." />
        </Card>
      ) : (
        <Row gutter={[14, 14]}>
          {filtered.map((p) => (
            <Col key={p._id} xs={12} sm={8} md={6}>
              <Card
                hoverable
                cover={
                  <div
                    style={{
                      height: 150,
                      background: 'var(--surface-subtle)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {p.image ? (
                      <img
                        src={p.image}
                        alt={p.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <Text type="secondary">Sin imagen</Text>
                    )}
                  </div>
                }
                actions={[
                  <SwapOutlined
                    key="stock"
                    onClick={() => {
                      setStockMode('in');
                      setStockQty(1);
                      setStockModal({ open: true, product: p });
                    }}
                  />,
                  <EditOutlined
                    key="edit"
                    onClick={() => {
                      setEditingProduct(p);
                      setEditorOpen(true);
                    }}
                  />,
                  <CopyOutlined key="dup" onClick={() => void duplicateProduct(p)} />,
                ]}
              >
                <Card.Meta
                  title={
                    <span style={{ fontSize: 14 }}>
                      {p.featured && <StarFilled style={{ color: '#F59E0B', marginRight: 4 }} />}
                      {p.name}
                    </span>
                  }
                  description={
                    <div>
                      <div className="tabular-nums" style={{ fontWeight: 700, color: 'var(--brand-primary)' }}>
                        {moneyFormatter({ amount: p.salePrice || p.price })}
                      </div>
                      <div style={{ marginTop: 6 }}>{stockBadge(p)}</div>
                    </div>
                  }
                />
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Editor Drawer */}
      <ProductEditorDrawer
        open={editorOpen}
        product={editingProduct}
        categories={categories}
        onClose={() => setEditorOpen(false)}
        onSaved={() => void loadData()}
      />

      {/* Bulk CSV Import */}
      <ProductImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={() => void loadData()}
      />

      {/* Quick Stock Adjustment Modal */}
      <Modal
        open={stockModal.open}
        title={`Ajustar stock: ${stockModal.product?.name || ''}`}
        onCancel={() => setStockModal({ open: false, product: null })}
        onOk={() => void submitQuickStock()}
        confirmLoading={stockSaving}
        okText="Aplicar ajuste"
      >
        {stockModal.product && (
          <Space direction="vertical" size={14} style={{ width: '100%' }}>
            <div>
              Stock físico actual:{' '}
              <Tag color="blue">
                {stockModal.product.stockQuantity} {stockModal.product.unit || 'pcs'}
              </Tag>
            </div>
            <Segmented
              block
              value={stockMode}
              onChange={(v) => setStockMode(v as 'in' | 'out' | 'set')}
              options={[
                { value: 'in', label: 'Entrada (+)' },
                { value: 'out', label: 'Salida (-)' },
                { value: 'set', label: 'Conteo físico (=)' },
              ]}
            />
            <div>
              <Text style={{ display: 'block', marginBottom: 4 }}>Cantidad</Text>
              <InputNumber
                min={0}
                value={stockQty}
                onChange={(v) => setStockQty(Number(v) || 0)}
                style={{ width: '100%' }}
              />
            </div>
            <Input
              placeholder="Motivo o referencia (ej. Recepción proveedor, merma)"
              value={stockNotes}
              onChange={(e) => setStockNotes(e.target.value)}
            />
          </Space>
        )}
      </Modal>
    </div>
  );
}
