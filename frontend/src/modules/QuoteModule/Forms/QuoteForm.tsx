import { useState, useEffect, useRef } from 'react';
import dayjs from 'dayjs';
import { Form, Input, InputNumber, Button, Select, Divider, Row, Col, DatePicker } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import AutoCompleteAsync from '@/components/AutoCompleteAsync';
import ItemRow from '@/modules/ErpPanelModule/ItemRow';
import MoneyInputFormItem from '@/components/MoneyInputFormItem';
import { selectFinanceSettings } from '@/redux/settings/selectors';
import { useDate } from '@/settings';
import useLanguage from '@/locale/useLanguage';
import useResponsive from '@/hooks/useResponsive';
import calculate from '@/utils/calculate';
import { useSelector } from 'react-redux';
import SelectAsync from '@/components/SelectAsync';

export default function QuoteForm({ subTotal = 0, current = null, form }: any) {
  const { last_quote_number }: any = useSelector(selectFinanceSettings);

  if (last_quote_number === undefined) {
    return <></>;
  }

  return <LoadQuoteForm subTotal={subTotal} current={current} form={form} />;
}

function LoadQuoteForm({ subTotal = 0, current = null, form }: any) {
  const translate = useLanguage();
  const { isMobile }: any = useResponsive();
  const { dateFormat } = useDate();
  const { last_quote_number }: any = useSelector(selectFinanceSettings);
  const [lastNumber, setLastNumber]: any = useState(() => last_quote_number + 1);
  const [total, setTotal]: any = useState(0);
  const [taxRate, setTaxRate]: any = useState(0);
  const [taxTotal, setTaxTotal]: any = useState(0);
  const [currentYear, setCurrentYear]: any = useState(() => new Date().getFullYear());

  const handelTaxChange = (value: any) => {
    setTaxRate(value / 100);
  };

  useEffect(() => {
    if (current) {
      const { taxRate = 0, year, number } = current;
      setTaxRate(taxRate / 100);
      setCurrentYear(year);
      setLastNumber(number);
    }
  }, [current]);

  useEffect(() => {
    const currentTotal = calculate.add(calculate.multiply(subTotal, taxRate), subTotal);
    setTaxTotal(Number.parseFloat(calculate.multiply(subTotal, taxRate) as any));
    setTotal(Number.parseFloat(currentTotal as any));
  }, [subTotal, taxRate]);

  const addField: any = useRef(false);

  useEffect(() => {
    addField.current?.click();
  }, []);

  return (
    <>
      <Row gutter={[12, 0]}>
        <Col xs={24} sm={24} md={8}>
          <Form.Item name="client" label={translate('Client')} rules={[{ required: true }]}>
            <AutoCompleteAsync
              entity="client"
              displayLabels={['name']}
              searchFields="name"
              redirectLabel="Add New Client"
              withRedirect
              urlToRedirect="/customer"
            />
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Form.Item
            label={translate('number')}
            name="number"
            initialValue={lastNumber}
            rules={[{ required: true }]}
          >
            <InputNumber min={1} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col xs={12} sm={8} md={4}>
          <Form.Item
            label={translate('year')}
            name="year"
            initialValue={currentYear}
            rules={[{ required: true }]}
          >
            <InputNumber style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={8} md={8}>
          <Form.Item label={translate('status')} name="status" initialValue="draft">
            <Select
              options={[
                { value: 'draft', label: translate('Draft') },
                { value: 'pending', label: translate('Pending') },
                { value: 'sent', label: translate('Sent') },
                { value: 'accepted', label: translate('Accepted') },
                { value: 'declined', label: translate('Declined') },
              ]}
            />
          </Form.Item>
        </Col>

        <Col xs={12} sm={12} md={8}>
          <Form.Item
            name="date"
            label={translate('Date')}
            rules={[{ required: true, type: 'object' }]}
            initialValue={dayjs()}
          >
            <DatePicker style={{ width: '100%' }} format={dateFormat} />
          </Form.Item>
        </Col>
        <Col xs={12} sm={12} md={8}>
          <Form.Item
            name="expiredDate"
            label={translate('Expire Date')}
            rules={[{ required: true, type: 'object' }]}
            initialValue={dayjs().add(30, 'days')}
          >
            <DatePicker style={{ width: '100%' }} format={dateFormat} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={24} md={8}>
          <Form.Item label={translate('Note')} name="notes">
            <Input />
          </Form.Item>
        </Col>
      </Row>

      <Divider dashed />

      {!isMobile && (
        <Row gutter={[10, 0]} style={{ marginBottom: 8, color: 'var(--text-muted)', fontWeight: 600, fontSize: 12.5 }}>
          <Col md={4}>{translate('Product')}</Col>
          <Col md={4}>{translate('Item')}</Col>
          <Col md={5}>{translate('Description')}</Col>
          <Col md={3}>{translate('Quantity')}</Col>
          <Col md={3}>{translate('Price')}</Col>
          <Col md={4}>{translate('Total')}</Col>
          <Col md={1} />
        </Row>
      )}

      <Form.List name="items">
        {(fields: any, { add, remove }: any) => (
          <>
            {fields.map((field: any) => (
              <ItemRow key={field.key} remove={remove} field={field} current={current} form={form} />
            ))}
            <Form.Item>
              <Button
                type="dashed"
                onClick={() => add()}
                block
                icon={<PlusOutlined />}
                ref={addField}
              >
                {translate('Add field')}
              </Button>
            </Form.Item>
          </>
        )}
      </Form.List>

      <Divider dashed />

      <Row gutter={[16, 16]} align="bottom" justify="space-between">
        <Col xs={24} md={6} order={isMobile ? 2 : 1}>
          <Form.Item style={{ marginBottom: 0 }}>
            <Button type="primary" htmlType="submit" icon={<PlusOutlined />} size="large" block>
              {translate('Save')}
            </Button>
          </Form.Item>
        </Col>
        <Col xs={24} md={10} order={isMobile ? 1 : 2}>
          <div
            style={{
              padding: 16,
              borderRadius: 12,
              background: 'var(--surface-subtle)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <Row gutter={[12, 8]} align="middle">
              <Col span={10}>
                <span style={{ fontWeight: 500, color: 'var(--text-secondary)' }}>
                  {translate('Sub Total')}
                </span>
              </Col>
              <Col span={14}>
                <MoneyInputFormItem readOnly value={subTotal} />
              </Col>
              <Col span={10}>
                <Form.Item name="taxRate" rules={[{ required: true }]} style={{ marginBottom: 0 }}>
                  <SelectAsync
                    value={taxRate}
                    onChange={handelTaxChange}
                    entity="taxes"
                    outputValue="taxValue"
                    displayLabels={['taxName']}
                    withRedirect={true}
                    urlToRedirect="/taxes"
                    redirectLabel={translate('Add New Tax')}
                    placeholder={translate('Select Tax Value')}
                  />
                </Form.Item>
              </Col>
              <Col span={14}>
                <MoneyInputFormItem readOnly value={taxTotal} />
              </Col>
              <Col span={10}>
                <span style={{ fontWeight: 700, fontSize: 15 }}>{translate('Total')}</span>
              </Col>
              <Col span={14}>
                <MoneyInputFormItem readOnly value={total} />
              </Col>
            </Row>
          </div>
        </Col>
      </Row>
    </>
  );
}
