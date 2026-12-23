import { useEffect, useState } from 'react';
import {
  Button,
  Col,
  Drawer,
  Form,
  Input,
  InputNumber,
  Row,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import {
  BarcodeOutlined,
  DeleteOutlined,
  DollarOutlined,
  PictureOutlined,
  PlusOutlined,
  SaveOutlined,
  SettingOutlined,
  StockOutlined,
  TagsOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { request } from '@/request';
import ImageUploadField from '@/components/ImageUploadField';

const { Text } = Typography;

interface ProductEditorDrawerProps {
  open: boolean;
  product: any | null;
  categories: Array<{ _id: string; name: string }>;
  onClose: () => void;
  onSaved: () => void;
}

export default function ProductEditorDrawer({
  open,
  product,
  categories,
  onClose,
  onSaved,
}: ProductEditorDrawerProps) {
  const [form] = Form.useForm();
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState('general');
  const [gallery, setGallery] = useState<string[]>([]);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');
  const [attributes, setAttributes] = useState<Array<{ name: string; values: string }>>([]);

  const regularPrice = Form.useWatch('price', form) || 0;
  const salePrice = Form.useWatch('salePrice', form);
  const costPrice = Form.useWatch('costPrice', form) || 0;

  const effectivePrice =
    salePrice && Number(salePrice) > 0 && Number(salePrice) < Number(regularPrice)
      ? Number(salePrice)
      : Number(regularPrice);
  const profit = effectivePrice - Number(costPrice);
  const marginPct = effectivePrice > 0 ? (profit / effectivePrice) * 100 : 0;
  const discountPct =
    salePrice && Number(salePrice) > 0 && Number(regularPrice) > 0 && Number(salePrice) < Number(regularPrice)
      ? ((Number(regularPrice) - Number(salePrice)) / Number(regularPrice)) * 100
      : 0;

  useEffect(() => {
    if (!open) return;
    setActiveTab('general');
    if (product) {
      form.setFieldsValue({
        name: product.name,
        sku: product.sku || '',
        barcode: product.barcode || '',
        category: product.category?._id || product.categoryId || undefined,
        status: product.status || 'published',
        featured: Boolean(product.featured),
        tags: Array.isArray(product.tags) ? product.tags : [],
        shortDescription: product.shortDescription || '',
        description: product.description || '',
        price: Number(product.price) || 0,
        salePrice: product.salePrice ?? undefined,
        costPrice: Number(product.costPrice) || 0,
        taxRate: Number(product.taxRate) || 0,
        trackStock: product.trackStock !== false,
        stockQuantity: Number(product.stockQuantity) || 0,
        minStock: Number(product.minStock) || 0,
        unit: product.unit || 'pcs',
        allowBackorder: Boolean(product.allowBackorder),
        weight: product.weight ?? undefined,
        dimLength: product.dimensions?.length ?? undefined,
        dimWidth: product.dimensions?.width ?? undefined,
        dimHeight: product.dimensions?.height ?? undefined,
        station: product.station || 'kitchen',
        prepTime: Number(product.prepTime) || 0,
        image: product.image || null,
      });
      setGallery(Array.isArray(product.gallery) ? product.gallery : []);
      setAttributes(
        Array.isArray(product.attributes)
          ? product.attributes.map((a: any) => ({
              name: a.name || '',
              values: Array.isArray(a.values) ? a.values.join(', ') : String(a.values || ''),
            }))
          : []
      );
    } else {
      form.resetFields();
      form.setFieldsValue({
        status: 'published',
        featured: false,
        trackStock: true,
        allowBackorder: false,
        unit: 'pcs',
        price: 0,
        costPrice: 0,
        stockQuantity: 0,
        minStock: 5,
        taxRate: 15,
        station: 'kitchen',
        prepTime: 0,
      });
      setGallery([]);
      setAttributes([]);
    }
  }, [open, product, form]);

  const generateSku = () => {
    const name = String(form.getFieldValue('name') || 'PRD')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'PRD';
    const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
    form.setFieldValue('sku', `${name}-${rand}`);
  };

  const addGalleryUrl = () => {
    const url = newGalleryUrl.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url) && !url.startsWith('/public/')) {
      message.warning('Usa una URL http(s) válida.');
      return;
    }
    setGallery((prev) => [...prev, url]);
    setNewGalleryUrl('');
  };

  const handleSave = async () => {
    try {
      const values = await form.validateFields();
      setSaving(true);
      const payload = {
        name: values.name,
        sku: values.sku || null,
        barcode: values.barcode || null,
        category: values.category || null,
        status: values.status || 'published',
        enabled: values.status !== 'archived',
        featured: Boolean(values.featured),
        tags: values.tags || [],
        shortDescription: values.shortDescription || null,
        description: values.description || null,
        price: Number(values.price) || 0,
        salePrice: values.salePrice ? Number(values.salePrice) : null,
        costPrice: Number(values.costPrice) || 0,
        taxRate: Number(values.taxRate) || 0,
        trackStock: Boolean(values.trackStock),
        stockQuantity: Number(values.stockQuantity) || 0,
        minStock: Number(values.minStock) || 0,
        unit: values.unit || 'pcs',
        allowBackorder: Boolean(values.allowBackorder),
        weight: values.weight !== undefined && values.weight !== null ? Number(values.weight) : null,
        dimensions:
          values.dimLength || values.dimWidth || values.dimHeight
            ? {
                length: values.dimLength ? Number(values.dimLength) : undefined,
                width: values.dimWidth ? Number(values.dimWidth) : undefined,
                height: values.dimHeight ? Number(values.dimHeight) : undefined,
              }
            : null,
        station: values.station || 'kitchen',
        prepTime: Number(values.prepTime) || 0,
        image: values.image || null,
        gallery,
        attributes: attributes
          .filter((a) => a.name.trim())
          .map((a) => ({
            name: a.name.trim(),
            values: a.values
              .split(',')
              .map((v) => v.trim())
              .filter(Boolean),
          })),
      };

      const res = product
        ? await request.update({ entity: 'product', id: product._id, jsonData: payload })
        : await request.create({ entity: 'product', jsonData: payload });

      if (res?.success) {
        message.success(product ? 'Producto actualizado' : 'Producto creado');
        onSaved();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const tabItems = [
    {
      key: 'general',
      label: (
        <span>
          <SettingOutlined /> General
        </span>
      ),
      children: (
        <Row gutter={[14, 0]}>
          <Col xs={24}>
            <Form.Item
              name="name"
              label="Nombre del producto"
              rules={[{ required: true, message: 'El nombre es obligatorio.' }]}
            >
              <Input size="large" placeholder="Ej. Café Molido Jinotega 500g" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="sku" label="SKU">
              <Space.Compact style={{ width: '100%' }}>
                <Input placeholder="CAFE-001" />
                <Button icon={<ThunderboltOutlined />} onClick={generateSku}>
                  Auto
                </Button>
              </Space.Compact>
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="barcode" label="Código de barras / EAN">
              <Input prefix={<BarcodeOutlined />} placeholder="7441000123456" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="category" label="Categoría">
              <Select
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder="Seleccionar categoría"
                options={categories.map((c) => ({ value: c._id, label: c.name }))}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="status" label="Estado">
              <Select
                options={[
                  { value: 'published', label: 'Publicado' },
                  { value: 'draft', label: 'Borrador' },
                  { value: 'archived', label: 'Archivado' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="featured" label="Destacado" valuePropName="checked">
              <Switch checkedChildren="Sí" unCheckedChildren="No" />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="tags" label="Etiquetas">
              <Select mode="tags" placeholder="Ej. orgánico, exportación, oferta" tokenSeparators={[',']} />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="shortDescription" label="Descripción corta">
              <Input.TextArea rows={2} maxLength={500} showCount placeholder="Resumen rápido para catálogo y POS" />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <Form.Item name="description" label="Descripción completa">
              <Input.TextArea rows={4} placeholder="Detalles técnicos, ingredientes, garantía..." />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: 'pricing',
      label: (
        <span>
          <DollarOutlined /> Precios y Margen
        </span>
      ),
      children: (
        <Row gutter={[14, 14]}>
          <Col xs={24} sm={8}>
            <Form.Item name="price" label="Precio regular" rules={[{ required: true }]}>
              <InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="$" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="salePrice" label="Precio de oferta (opcional)">
              <InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="$" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="costPrice" label="Costo unitario">
              <InputNumber min={0} precision={2} style={{ width: '100%' }} prefix="$" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="taxRate" label="Impuesto IVA (%)">
              <InputNumber min={0} max={100} style={{ width: '100%' }} suffix="%" />
            </Form.Item>
          </Col>
          <Col xs={24}>
            <div
              style={{
                padding: 18,
                borderRadius: 12,
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <Text strong style={{ display: 'block', marginBottom: 12 }}>
                Análisis de rentabilidad en vivo
              </Text>
              <Row gutter={[12, 12]}>
                <Col xs={12} sm={6}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Precio efectivo</Text>
                  <div className="tabular-nums" style={{ fontSize: 18, fontWeight: 700 }}>
                    ${effectivePrice.toFixed(2)}
                  </div>
                </Col>
                <Col xs={12} sm={6}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Ganancia unitaria</Text>
                  <div
                    className="tabular-nums"
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      color: profit >= 0 ? '#10B981' : '#EF4444',
                    }}
                  >
                    ${profit.toFixed(2)}
                  </div>
                </Col>
                <Col xs={12} sm={6}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Margen</Text>
                  <div>
                    <Tag color={marginPct >= 30 ? 'success' : marginPct >= 10 ? 'warning' : 'error'}>
                      {marginPct.toFixed(1)}%
                    </Tag>
                  </div>
                </Col>
                <Col xs={12} sm={6}>
                  <Text type="secondary" style={{ fontSize: 12 }}>Descuento oferta</Text>
                  <div>
                    <Tag color={discountPct > 0 ? 'blue' : 'default'}>
                      {discountPct > 0 ? `-${discountPct.toFixed(0)}%` : 'Sin oferta'}
                    </Tag>
                  </div>
                </Col>
              </Row>
            </div>
          </Col>
        </Row>
      ),
    },
    {
      key: 'inventory',
      label: (
        <span>
          <StockOutlined /> Inventario y Logística
        </span>
      ),
      children: (
        <Row gutter={[14, 0]}>
          <Col xs={12} sm={12}>
            <Form.Item name="trackStock" label="Controlar existencias" valuePropName="checked">
              <Switch checkedChildren="Activo" unCheckedChildren="No" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={12}>
            <Form.Item name="allowBackorder" label="Permitir venta sin stock" valuePropName="checked">
              <Switch checkedChildren="Sí" unCheckedChildren="No" />
            </Form.Item>
          </Col>
          <Col xs={12} sm={8}>
            <Form.Item name="stockQuantity" label="Stock actual">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={8}>
            <Form.Item name="minStock" label="Alerta stock mínimo">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="unit" label="Unidad de medida">
              <Select
                options={[
                  { value: 'pcs', label: 'Unidad (pcs)' },
                  { value: 'kg', label: 'Kilogramo (kg)' },
                  { value: 'lb', label: 'Libra (lb)' },
                  { value: 'lt', label: 'Litro (lt)' },
                  { value: 'caja', label: 'Caja' },
                  { value: 'pack', label: 'Paquete' },
                  { value: 'srv', label: 'Servicio' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="weight" label="Peso (kg)">
              <InputNumber min={0} step={0.1} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="dimLength" label="Largo (cm)">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="dimWidth" label="Ancho (cm)">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="dimHeight" label="Alto (cm)">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={12}>
            <Form.Item name="station" label="Estación POS / KDS">
              <Select
                options={[
                  { value: 'kitchen', label: 'Cocina / Despacho' },
                  { value: 'barista', label: 'Barra / Barista' },
                  { value: 'retail', label: 'Mostrador / Retail' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={12}>
            <Form.Item name="prepTime" label="Tiempo prep. (min)">
              <InputNumber min={0} style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>
      ),
    },
    {
      key: 'media',
      label: (
        <span>
          <PictureOutlined /> Multimedia
        </span>
      ),
      children: (
        <div>
          <Form.Item name="image" label="Imagen principal del producto">
            <ImageUploadField />
          </Form.Item>
          <div style={{ marginTop: 20 }}>
            <Text strong style={{ display: 'block', marginBottom: 8 }}>
              Galería adicional ({gallery.length})
            </Text>
            <Space.Compact style={{ width: '100%', marginBottom: 12 }}>
              <Input
                placeholder="https://... (URL de imagen secundaria)"
                value={newGalleryUrl}
                onChange={(e) => setNewGalleryUrl(e.target.value)}
                onPressEnter={(e) => {
                  e.preventDefault();
                  addGalleryUrl();
                }}
              />
              <Button icon={<PlusOutlined />} onClick={addGalleryUrl}>
                Agregar
              </Button>
            </Space.Compact>
            {gallery.length > 0 && (
              <Row gutter={[10, 10]}>
                {gallery.map((url, idx) => (
                  <Col key={`${url}-${idx}`} xs={12} sm={8}>
                    <div
                      style={{
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 10,
                        padding: 6,
                        background: 'var(--surface-subtle)',
                      }}
                    >
                      <img
                        src={url}
                        alt={`Galería ${idx + 1}`}
                        style={{
                          width: '100%',
                          height: 92,
                          objectFit: 'cover',
                          borderRadius: 6,
                          display: 'block',
                        }}
                      />
                      <Button
                        type="text"
                        size="small"
                        danger
                        block
                        icon={<DeleteOutlined />}
                        onClick={() => setGallery((prev) => prev.filter((_, i) => i !== idx))}
                        style={{ marginTop: 4 }}
                      >
                        Quitar
                      </Button>
                    </div>
                  </Col>
                ))}
              </Row>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'attributes',
      label: (
        <span>
          <TagsOutlined /> Atributos
        </span>
      ),
      children: (
        <div>
          <Text type="secondary" style={{ display: 'block', marginBottom: 14 }}>
            Define atributos y variantes como en WooCommerce (ej. Talla: S, M, L · Color: Negro, Café).
          </Text>
          {attributes.map((attr, idx) => (
            <Row key={idx} gutter={[8, 8]} style={{ marginBottom: 10 }} align="middle">
              <Col xs={24} sm={8}>
                <Input
                  placeholder="Nombre (ej. Talla)"
                  value={attr.name}
                  onChange={(e) =>
                    setAttributes((prev) =>
                      prev.map((a, i) => (i === idx ? { ...a, name: e.target.value } : a))
                    )
                  }
                />
              </Col>
              <Col xs={20} sm={14}>
                <Input
                  placeholder="Valores separados por coma (S, M, L)"
                  value={attr.values}
                  onChange={(e) =>
                    setAttributes((prev) =>
                      prev.map((a, i) => (i === idx ? { ...a, values: e.target.value } : a))
                    )
                  }
                />
              </Col>
              <Col xs={4} sm={2}>
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => setAttributes((prev) => prev.filter((_, i) => i !== idx))}
                />
              </Col>
            </Row>
          ))}
          <Button
            type="dashed"
            block
            icon={<PlusOutlined />}
            onClick={() => setAttributes((prev) => [...prev, { name: '', values: '' }])}
          >
            Agregar atributo
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Drawer
      open={open}
      title={product ? `Editar producto: ${product.name}` : 'Nuevo producto'}
      onClose={onClose}
      destroyOnHidden
      styles={{ wrapper: { width: 'min(780px, 100vw)' }, body: { paddingTop: 12 } }}
      extra={
        <Space>
          <Button onClick={onClose}>Cancelar</Button>
          <Button
            type="primary"
            icon={<SaveOutlined />}
            loading={saving}
            onClick={() => void handleSave()}
          >
            Guardar
          </Button>
        </Space>
      }
    >
      <Form form={form} layout="vertical">
        <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />
      </Form>
    </Drawer>
  );
}
