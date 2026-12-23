import { useState, useEffect } from 'react';
import { Button, Form, Input, InputNumber, Row, Col } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import { useMoney } from '@/settings';
import calculate from '@/utils/calculate';
import useLanguage from '@/locale/useLanguage';
import useResponsive from '@/hooks/useResponsive';
import { request } from '@/request';
import AutoCompleteAsync from '@/components/AutoCompleteAsync';

export default function ItemRow({ field, remove, current = null, form }: any) {
  const translate = useLanguage();
  const { isMobile }: any = useResponsive();
  const [totalState, setTotal]: any = useState(undefined);
  const [price, setPrice]: any = useState(0);
  const [quantity, setQuantity]: any = useState(0);

  const [autoFill, setAutoFill]: any = useState({ itemName: '', description: '', price: '' });
  const [productInfo, setProductInfo]: any = useState(null);

  const [localItemName, setLocalItemName]: any = useState('');
  const [localDescription, setLocalDescription]: any = useState('');
  const [localPrice, setLocalPrice]: any = useState('');

  const money = useMoney();
  const updateQt = (value: any) => setQuantity(value);

  useEffect(() => {
    if (current) {
      const { items, invoice } = current;
      const source = invoice || items;
      const item = source ? source[field.fieldKey] : null;
      if (item) {
        setQuantity(item.quantity);
        setPrice(item.price);
        setAutoFill({
          itemName: item.itemName || '',
          description: item.description || '',
          price: item.price || '',
        });
        setLocalItemName(item.itemName || '');
        setLocalDescription(item.description || '');
        setLocalPrice(item.price || '');
      }
    }
  }, [current]);

  useEffect(() => {
    setLocalItemName(autoFill.itemName || '');
    setLocalDescription(autoFill.description || '');
    setLocalPrice(autoFill.price || '');
  }, [autoFill]);

  const namePath = (key: any) => ['items', field.name, key];

  useEffect(() => {
    if (!form) return;
    form.setFieldValue(namePath('itemName'), localItemName || '');
    form.setFieldValue(namePath('description'), localDescription || '');
    form.setFieldValue(namePath('price'), localPrice === '' ? undefined : Number(localPrice));
  }, [localItemName, localDescription, localPrice, form, field.name]);

  useEffect(() => {
    const currentTotal = calculate.multiply(price, quantity);
    setTotal(currentTotal);
  }, [price, quantity]);

  const handleProductChange = async (productId: any) => {
    if (!productId) {
      setAutoFill({ itemName: '', description: '', price: '' });
      setProductInfo(null);
      setLocalItemName('');
      setLocalDescription('');
      setLocalPrice('');
      setPrice(0);
      if (form) {
        form.setFieldValue(namePath('product'), undefined);
        form.setFieldValue(namePath('itemName'), '');
        form.setFieldValue(namePath('description'), '');
        form.setFieldValue(namePath('price'), undefined);
      }
      return;
    }
    try {
      const response = await request.read({ entity: 'product', id: productId });
      if (response && response.result) {
        const product =
          (response.result as {
            _id?: string;
            name?: string;
            description?: string;
            price?: number;
            salePrice?: number | null;
            effectivePrice?: number;
          }) ?? {};
        const regularPrice = Number(product.price) || 0;
        const salePrice =
          product.salePrice === null || product.salePrice === undefined
            ? null
            : Number(product.salePrice);
        const effectivePrice =
          typeof product.effectivePrice === 'number'
            ? product.effectivePrice
            : salePrice !== null && salePrice > 0 && salePrice < regularPrice
              ? salePrice
              : regularPrice;
        setAutoFill({
          itemName: product.name || '',
          description: product.description || '',
          price: String(effectivePrice),
        });
        setProductInfo(product);
        setLocalItemName(product.name || '');
        setLocalDescription(product.description || '');
        setLocalPrice(String(effectivePrice));
        setPrice(effectivePrice);
        if (form) {
          form.setFieldValue(namePath('product'), product._id);
          form.setFieldValue(namePath('itemName'), product.name || '');
          form.setFieldValue(namePath('description'), product.description || '');
          form.setFieldValue(namePath('price'), effectivePrice);
        }
      }
    } catch {
      // ignore read errors; user can still type manually
    }
  };

  return (
    <div className="erp-item-row">
      <Row gutter={[10, 10]} align="top">
        <Col xs={24} sm={12} md={4}>
          <Form.Item
            name={[field.name, 'product']}
            label={isMobile ? translate('Product') : undefined}
            style={{ marginBottom: 4 }}
          >
            <AutoCompleteAsync
              entity="product"
              displayLabels={['name', 'sku']}
              searchFields="name,sku"
              outputValue="_id"
              placeholder={translate('Select product')}
              onChange={handleProductChange}
            />
            {productInfo && productInfo.trackStock !== false && (
              <div style={{ fontSize: 11, marginTop: 4, color: 'var(--text-muted)' }}>
                {`Disponible: ${productInfo.availableQuantity ?? productInfo.stockQuantity}`}
                {productInfo.availableQuantity != null &&
                  productInfo.availableQuantity <= (productInfo.minStock || 0) &&
                  productInfo.availableQuantity > 0 && (
                    <span style={{ color: '#F59E0B', marginLeft: 6 }}>Bajo stock</span>
                  )}
                {productInfo.availableQuantity != null && productInfo.availableQuantity <= 0 && (
                  <span style={{ color: '#EF4444', marginLeft: 6 }}>Agotado</span>
                )}
              </div>
            )}
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={4}>
          <Form.Item
            name={[field.name, 'itemName']}
            label={isMobile ? translate('Item') : undefined}
            rules={[
              { required: true, message: 'Ingresa el nombre del ítem' },
              { pattern: /^(?!\s*$)[\s\S]+$/, message: 'Nombre inválido' },
            ]}
            style={{ marginBottom: 4 }}
          >
            <Input
              placeholder={translate('Item')}
              value={localItemName}
              onChange={(e: any) => setLocalItemName(e.target.value)}
            />
          </Form.Item>
        </Col>

        <Col xs={24} sm={12} md={5}>
          <Form.Item
            name={[field.name, 'description']}
            label={isMobile ? translate('Description') : undefined}
            style={{ marginBottom: 4 }}
          >
            <Input
              placeholder={translate('Description')}
              value={localDescription}
              onChange={(e: any) => setLocalDescription(e.target.value)}
            />
          </Form.Item>
        </Col>

        <Col xs={8} sm={4} md={3}>
          <Form.Item
            name={[field.name, 'quantity']}
            label={isMobile ? translate('Quantity') : undefined}
            rules={[{ required: true }]}
            style={{ marginBottom: 4 }}
          >
            <InputNumber style={{ width: '100%' }} min={0} onChange={updateQt} />
          </Form.Item>
        </Col>

        <Col xs={8} sm={8} md={3}>
          <Form.Item
            name={[field.name, 'price']}
            label={isMobile ? translate('Price') : undefined}
            rules={[{ required: true }]}
            style={{ marginBottom: 4 }}
          >
            <InputNumber
              className="moneyInput"
              onChange={(val: any) => {
                setPrice(val);
                setLocalPrice(val == null ? '' : String(val));
              }}
              min={0}
              controls={false}
              value={localPrice === '' ? undefined : Number(localPrice)}
              addonAfter={money.currency_position === 'after' ? money.currency_symbol : undefined}
              addonBefore={money.currency_position === 'before' ? money.currency_symbol : undefined}
            />
          </Form.Item>
        </Col>

        <Col xs={8} sm={10} md={4}>
          <Form.Item
            name={[field.name, 'total']}
            label={isMobile ? translate('Total') : undefined}
            style={{ marginBottom: 4 }}
          >
            <InputNumber
              readOnly
              className="moneyInput"
              value={totalState}
              min={0}
              controls={false}
              addonAfter={money.currency_position === 'after' ? money.currency_symbol : undefined}
              addonBefore={money.currency_position === 'before' ? money.currency_symbol : undefined}
              formatter={(value: any) =>
                money.amountFormatter({ amount: value, currency_code: money.currency_code })
              }
            />
          </Form.Item>
        </Col>

        <Col xs={24} sm={2} md={1} style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button
            type="text"
            danger
            icon={<DeleteOutlined />}
            aria-label="Eliminar línea"
            onClick={() => remove(field.name)}
          >
            {isMobile && 'Quitar'}
          </Button>
        </Col>
      </Row>
    </div>
  );
}
