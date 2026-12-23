import { useEffect, useState } from 'react';
import {
  Button,
  Col,
  DatePicker,
  Divider,
  Form,
  Input,
  InputNumber,
  Modal,
  Row,
  Select,
  Space,
  Typography,
  message,
} from 'antd';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { request } from '@/request';

const { Text } = Typography;

interface LineItem {
  productId?: string;
  itemName: string;
  quantity: number;
  price: number;
}

export default function SalesOrderModal({
  open,
  onClose,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form] = Form.useForm();
  const [clients, setClients] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [items, setItems] = useState<LineItem[]>([{ itemName: '', quantity: 1, price: 0 }]);
  const [taxRate, setTaxRate] = useState(15);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({
      status: 'draft',
      date: dayjs(),
      expiredDate: dayjs().add(15, 'days'),
      taxRate: 15,
    });
    setTaxRate(15);
    setItems([{ itemName: '', quantity: 1, price: 0 }]);
    void (async () => {
      const [cRes, pRes] = await Promise.all([
        request.listAll({ entity: 'client' }),
        request.listAll({ entity: 'product' }),
      ]);
      if (cRes?.success && Array.isArray(cRes.result)) setClients(cRes.result);
      if (pRes?.success && Array.isArray(pRes.result)) setProducts(pRes.result);
    })();
  }, [open, form]);

  const subTotal = items.reduce((sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.price) || 0), 0);
  const taxTotal = subTotal * ((Number(taxRate) || 0) / 100);
  const total = subTotal + taxTotal;

  const pickProduct = (idx: number, prodId: string) => {
    const p = products.find((x) => x._id === prodId);
    if (!p) return;
    const effective = p.salePrice && p.salePrice > 0 ? p.salePrice : p.price;
    setItems((prev) =>
      prev.map((row, i) =>
        i === idx ? { ...row, productId: p._id, itemName: p.name, price: Number(effective) || 0 } : row
      )
    );
  };

  const handleSave = async () => {
    const values = await form.validateFields();
    const validItems = items.filter((i) => i.itemName.trim() && i.quantity > 0);
    if (validItems.length === 0) {
      message.warning('Agrega al menos un producto o ítem válido.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        client: values.client,
        status: values.status,
        date: values.date?.toISOString(),
        expiredDate: values.expiredDate?.toISOString(),
        taxRate: Number(taxRate) || 0,
        notes: values.notes || '',
        items: validItems.map((i) => ({
          product: i.productId || undefined,
          itemName: i.itemName,
          quantity: Number(i.quantity),
          price: Number(i.price),
          total: Number(i.quantity) * Number(i.price),
        })),
      };
      const res = await request.create({ entity: 'salesorder', jsonData: payload });
      if (res?.success) {
        message.success('Orden de venta creada');
        onSaved();
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Nueva Orden de Venta"
      onCancel={onClose}
      onOk={() => void handleSave()}
      confirmLoading={saving}
      okText="Crear orden"
      width={760}
    >
      <Form form={form} layout="vertical">
        <Row gutter={[12, 0]}>
          <Col xs={24} sm={12}>
            <Form.Item name="client" label="Cliente" rules={[{ required: true }]}>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Seleccionar cliente"
                options={clients.map((c) => ({ value: c._id, label: c.name }))}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="status" label="Estado">
              <Select
                options={[
                  { value: 'draft', label: 'Borrador' },
                  { value: 'pending', label: 'Pendiente' },
                  { value: 'confirmed', label: 'Confirmada' },
                ]}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={6}>
            <Form.Item name="taxRate" label="IVA (%)">
              <InputNumber
                min={0}
                max={100}
                style={{ width: '100%' }}
                value={taxRate}
                onChange={(v) => setTaxRate(Number(v) || 0)}
              />
            </Form.Item>
          </Col>
          <Col xs={12} sm={12}>
            <Form.Item name="date" label="Fecha">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
          <Col xs={12} sm={12}>
            <Form.Item name="expiredDate" label="Fecha vencimiento">
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </Col>
        </Row>

        <Divider style={{ margin: '8px 0 14px' }}>Líneas de producto</Divider>

        {items.map((item, idx) => (
          <Row key={idx} gutter={[8, 8]} style={{ marginBottom: 10 }} align="middle">
            <Col xs={24} sm={8}>
              <Select
                showSearch
                optionFilterProp="label"
                placeholder="Elegir producto..."
                style={{ width: '100%' }}
                value={item.productId}
                onChange={(val) => pickProduct(idx, val)}
                options={products.map((p) => ({
                  value: p._id,
                  label: `${p.name} (Disp: ${(p.stockQuantity || 0) - (p.reservedQuantity || 0)})`,
                }))}
              />
            </Col>
            <Col xs={24} sm={6}>
              <Input
                placeholder="Descripción"
                value={item.itemName}
                onChange={(e) =>
                  setItems((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, itemName: e.target.value } : r))
                  )
                }
              />
            </Col>
            <Col xs={8} sm={3}>
              <InputNumber
                min={1}
                style={{ width: '100%' }}
                value={item.quantity}
                onChange={(v) =>
                  setItems((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, quantity: Number(v) || 1 } : r))
                  )
                }
              />
            </Col>
            <Col xs={10} sm={5}>
              <InputNumber
                min={0}
                prefix="$"
                style={{ width: '100%' }}
                value={item.price}
                onChange={(v) =>
                  setItems((prev) =>
                    prev.map((r, i) => (i === idx ? { ...r, price: Number(v) || 0 } : r))
                  )
                }
              />
            </Col>
            <Col xs={6} sm={2} style={{ textAlign: 'right' }}>
              <Button
                type="text"
                danger
                icon={<DeleteOutlined />}
                disabled={items.length <= 1}
                onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
              />
            </Col>
          </Row>
        ))}

        <Button
          type="dashed"
          block
          icon={<PlusOutlined />}
          onClick={() => setItems((prev) => [...prev, { itemName: '', quantity: 1, price: 0 }])}
          style={{ marginBottom: 16 }}
        >
          Agregar línea
        </Button>

        <Form.Item name="notes" label="Notas">
          <Input.TextArea rows={2} />
        </Form.Item>

        <div
          style={{
            padding: 14,
            borderRadius: 10,
            background: 'var(--surface-subtle)',
            textAlign: 'right',
          }}
        >
          <Space direction="vertical" size={2}>
            <Text type="secondary">Subtotal: ${subTotal.toFixed(2)}</Text>
            <Text type="secondary">IVA ({taxRate}%): ${taxTotal.toFixed(2)}</Text>
            <Text strong style={{ fontSize: 18, color: 'var(--brand-primary)' }}>
              Total: ${total.toFixed(2)}
            </Text>
          </Space>
        </div>
      </Form>
    </Modal>
  );
}
