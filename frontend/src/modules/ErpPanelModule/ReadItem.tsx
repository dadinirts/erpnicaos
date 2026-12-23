import { useState, useEffect } from 'react';
import { Divider, Button, Row, Col, Descriptions, Statistic, Tag, Card } from 'antd';
import PageHeader from '@/components/PageHeader';
import {
  EditOutlined,
  FilePdfOutlined,
  CloseCircleOutlined,
  RetweetOutlined,
  MailOutlined,
} from '@ant-design/icons';
import { useSelector, useDispatch } from 'react-redux';
import useLanguage from '@/locale/useLanguage';
import { erp } from '@/redux/erp/actions';
import { generate as uniqueId } from 'shortid';
import { selectCurrentItem } from '@/redux/erp/selectors';
import { DOWNLOAD_BASE_URL } from '@/config/serverApiConfig';
import { useMoney } from '@/settings';
import useMail from '@/hooks/useMail';
import useResponsive from '@/hooks/useResponsive';
import { useNavigate } from 'react-router-dom';

const Item = ({ item, currentErp, isMobile }: any) => {
  const { moneyFormatter } = useMoney();
  const productLabel = item.productSnapshot ? item.productSnapshot.name : item.itemName;
  const productSku = item.product && item.product.sku ? ` (${item.product.sku})` : '';

  return (
    <Row gutter={[12, 6]} align="middle" style={{ paddingBlock: 8 }}>
      <Col xs={24} sm={11}>
        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {productLabel}
          {productSku}
        </div>
        {item.description && (
          <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>{item.description}</div>
        )}
      </Col>
      <Col xs={8} sm={4} style={{ textAlign: isMobile ? 'left' : 'right' }}>
        {isMobile && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Precio</div>}
        <span className="tabular-nums">
          {moneyFormatter({ amount: item.price, currency_code: currentErp.currency })}
        </span>
      </Col>
      <Col xs={8} sm={4} style={{ textAlign: isMobile ? 'center' : 'right' }}>
        {isMobile && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Cant.</div>}
        <span className="tabular-nums">{item.quantity}</span>
      </Col>
      <Col xs={8} sm={5} style={{ textAlign: 'right' }}>
        {isMobile && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total</div>}
        <span className="tabular-nums" style={{ fontWeight: 700 }}>
          {moneyFormatter({ amount: item.total, currency_code: currentErp.currency })}
        </span>
      </Col>
      <Col span={24}>
        <Divider dashed style={{ margin: '8px 0 0' }} />
      </Col>
    </Row>
  );
};

export default function ReadItem({ config, selectedItem }: any) {
  const translate = useLanguage();
  const { isMobile }: any = useResponsive();
  const { entity, ENTITY_NAME } = config;
  const dispatch: any = useDispatch();
  const navigate = useNavigate();

  const { moneyFormatter } = useMoney();
  const { send, isLoading: mailInProgress }: any = useMail({ entity });
  const { result: currentResult }: any = useSelector(selectCurrentItem);

  const resetErp = {
    status: '',
    client: { name: '', email: '', phone: '', address: '' },
    subTotal: 0,
    taxTotal: 0,
    taxRate: 0,
    total: 0,
    credit: 0,
    number: 0,
    year: 0,
  };

  const [itemslist, setItemsList]: any = useState([]);
  const [currentErp, setCurrentErp]: any = useState(selectedItem ?? resetErp);
  const [client, setClient]: any = useState({});

  useEffect(() => {
    if (currentResult) {
      const { items, invoice, ...others } = currentResult;
      if (items) {
        setItemsList(items);
        setCurrentErp(currentResult);
      } else if (invoice?.items) {
        setItemsList(invoice.items);
        setCurrentErp({ ...invoice.items, ...others, ...invoice });
      }
    }
    return () => {
      setItemsList([]);
      setCurrentErp(resetErp);
    };
  }, [currentResult]);

  useEffect(() => {
    if (currentErp?.client) {
      setClient(currentErp.client);
    }
  }, [currentErp]);

  return (
    <>
      <PageHeader
        onBack={() => navigate(`/${entity.toLowerCase()}`)}
        title={`${ENTITY_NAME} #${currentErp.number}/${currentErp.year || ''}`}
        tags={
          <>
            {currentErp.status && <Tag color="blue">{translate(currentErp.status)}</Tag>}
            {currentErp.paymentStatus && (
              <Tag
                color={
                  currentErp.paymentStatus === 'paid'
                    ? 'success'
                    : currentErp.paymentStatus === 'partially'
                      ? 'warning'
                      : 'error'
                }
              >
                {translate(currentErp.paymentStatus)}
              </Tag>
            )}
          </>
        }
        extra={[
          <Button
            key={`${uniqueId()}`}
            onClick={() => navigate(`/${entity.toLowerCase()}`)}
            icon={<CloseCircleOutlined />}
          >
            {translate('Close')}
          </Button>,
          <Button
            key={`${uniqueId()}`}
            onClick={() =>
              window.open(`${DOWNLOAD_BASE_URL}${entity}/${entity}-${currentErp._id}.pdf`, '_blank')
            }
            icon={<FilePdfOutlined />}
          >
            {translate('Download PDF')}
          </Button>,
          <Button
            key={`${uniqueId()}`}
            loading={mailInProgress}
            onClick={() => send(currentErp._id)}
            icon={<MailOutlined />}
          >
            {translate('Send by Email')}
          </Button>,
          entity === 'quote' && (
            <Button
              key={`${uniqueId()}`}
              onClick={() => dispatch(erp.convert({ entity, id: currentErp._id }))}
              icon={<RetweetOutlined />}
            >
              {translate('Convert to Invoice')}
            </Button>
          ),
          <Button
            key={`${uniqueId()}`}
            onClick={() => {
              dispatch(erp.currentAction({ actionType: 'update', data: currentErp }));
              navigate(`/${entity.toLowerCase()}/update/${currentErp._id}`);
            }}
            type="primary"
            icon={<EditOutlined />}
          >
            {translate('Edit')}
          </Button>,
        ].filter(Boolean)}
        style={{ padding: '4px 0 20px' }}
      >
        <Row gutter={[12, 12]}>
          <Col xs={12} sm={6}>
            <Card size="small">
              <Statistic title="Estado" value={currentErp.status ? translate(currentErp.status) : '-'} />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card size="small">
              <Statistic
                title={translate('SubTotal')}
                value={moneyFormatter({
                  amount: currentErp.subTotal,
                  currency_code: currentErp.currency,
                })}
                styles={{ content: { fontSize: 18, fontWeight: 700 } }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card size="small">
              <Statistic
                title={translate('Total')}
                value={moneyFormatter({
                  amount: currentErp.total,
                  currency_code: currentErp.currency,
                })}
                styles={{ content: { fontSize: 18, fontWeight: 700, color: 'var(--brand-primary)' } }}
              />
            </Card>
          </Col>
          <Col xs={12} sm={6}>
            <Card size="small">
              <Statistic
                title={translate('Paid')}
                value={moneyFormatter({
                  amount: currentErp.credit,
                  currency_code: currentErp.currency,
                })}
                styles={{ content: { fontSize: 18, fontWeight: 700, color: '#10B981' } }}
              />
            </Card>
          </Col>
        </Row>
      </PageHeader>

      <Divider dashed />
      <Descriptions
        title={`Cliente: ${currentErp?.client?.name || 'N/A'}`}
        column={{ xs: 1, sm: 2, md: 3 }}
      >
        <Descriptions.Item label={translate('Address')}>{client?.address || '-'}</Descriptions.Item>
        <Descriptions.Item label={translate('email')}>{client?.email || '-'}</Descriptions.Item>
        <Descriptions.Item label={translate('Phone')}>{client?.phone || '-'}</Descriptions.Item>
      </Descriptions>
      <Divider />

      {!isMobile && (
        <Row gutter={[12, 0]} style={{ color: 'var(--text-muted)', fontWeight: 600, fontSize: 12.5, paddingBottom: 8 }}>
          <Col sm={11}>{translate('Product')}</Col>
          <Col sm={4} style={{ textAlign: 'right' }}>{translate('Price')}</Col>
          <Col sm={4} style={{ textAlign: 'right' }}>{translate('Quantity')}</Col>
          <Col sm={5} style={{ textAlign: 'right' }}>{translate('Total')}</Col>
        </Row>
      )}
      {itemslist.map((item: any) => (
        <Item key={item._id} item={item} currentErp={currentErp} isMobile={isMobile} />
      ))}

      <div
        style={{
          width: '100%',
          maxWidth: 340,
          marginLeft: 'auto',
          marginTop: 20,
          padding: 16,
          borderRadius: 12,
          background: 'var(--surface-subtle)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <Row gutter={[12, 8]}>
          <Col span={12}>
            <span style={{ color: 'var(--text-secondary)' }}>{translate('Sub Total')}:</span>
          </Col>
          <Col span={12} style={{ textAlign: 'right' }}>
            <span className="tabular-nums" style={{ fontWeight: 600 }}>
              {moneyFormatter({ amount: currentErp.subTotal, currency_code: currentErp.currency })}
            </span>
          </Col>
          <Col span={12}>
            <span style={{ color: 'var(--text-secondary)' }}>
              {translate('Tax Total')} ({currentErp.taxRate}%):
            </span>
          </Col>
          <Col span={12} style={{ textAlign: 'right' }}>
            <span className="tabular-nums" style={{ fontWeight: 600 }}>
              {moneyFormatter({ amount: currentErp.taxTotal, currency_code: currentErp.currency })}
            </span>
          </Col>
          <Col span={24}>
            <Divider style={{ margin: '4px 0' }} />
          </Col>
          <Col span={12}>
            <strong style={{ fontSize: 15 }}>{translate('Total')}:</strong>
          </Col>
          <Col span={12} style={{ textAlign: 'right' }}>
            <strong className="tabular-nums" style={{ fontSize: 16, color: 'var(--brand-primary)' }}>
              {moneyFormatter({ amount: currentErp.total, currency_code: currentErp.currency })}
            </strong>
          </Col>
        </Row>
      </div>
    </>
  );
}
