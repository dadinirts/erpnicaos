import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Row,
  Col,
  Card,
  Statistic,
  Skeleton,
  Alert,
  Typography,
  Tabs,
  Button,
  Empty,
  Tag,
  Divider,
  Progress,
  Space,
} from 'antd';
import {
  DollarOutlined,
  FileTextOutlined,
  ShoppingCartOutlined,
  UserOutlined,
  ExclamationCircleOutlined,
  ArrowDownOutlined,
  ArrowUpOutlined,
  StockOutlined,
  CreditCardOutlined,
  TeamOutlined,
  ShoppingOutlined,
  BarChartOutlined,
  LineChartOutlined,
  PieChartOutlined,
  SyncOutlined,
  PlusOutlined,
  CoffeeOutlined,
  CheckCircleOutlined,
} from '@ant-design/icons';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { request } from '@/request';
import useLanguage from '@/locale/useLanguage';
import { useSelector } from 'react-redux';
import { RootState } from '@/redux/store';
import { useBrand } from '@/context/brandContext';

const { Title, Text } = Typography;

interface DashboardData {
  revenue: {
    thisMonth: number;
    lastMonth: number;
    thisWeek: number;
    thisYear: number;
    changePercent: number;
  };
  invoices: {
    thisMonth: number;
    thisWeek: number;
  };
  outstanding: {
    amount: number;
    count: number;
  };
  overdue: {
    amount: number;
    count: number;
  };
  products: {
    total: number;
    lowStock: number;
    outOfStock: number;
  };
  customers: {
    total: number;
    newThisMonth: number;
  };
  salesOrders: {
    total: number;
    pending: number;
  };
  quotes: {
    total: number;
    pending: number;
  };
  recentActivity: {
    invoices: any[];
    payments: any[];
  };
}

const Dashboard = () => {
  const translate = useLanguage();
  const navigate = useNavigate();
  const { brand } = useBrand();
  const auth = useSelector((state: RootState) => state.auth);
  const currentAdmin = (auth as any)?.current;
  const token = (auth as any)?.token;
  const settings = useSelector((state: RootState) => state.settings);
  const currency = settings?.money_format_settings?.default_currency_code || 'USD';

  const [data, setData] = useState<DashboardData | null>(null);
  const [revenueChart, setRevenueChart] = useState<{ labels: string[]; data: number[] }>({
    labels: [],
    data: [],
  });
  const [topProducts, setTopProducts] = useState<any[]>([]);
  const [lowStock, setLowStock] = useState<any>(null);
  const [inventoryValuation, setInventoryValuation] = useState<any>(null);
  const [paymentBreakdown, setPaymentBreakdown] = useState<any>(null);
  const [topCustomers, setTopCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('es-NI', { style: 'currency', currency }).format(amount || 0);

  const formatNumber = (num: number) => new Intl.NumberFormat('es-NI').format(num || 0);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const [
        overviewRes,
        revenueChartRes,
        topProductsRes,
        lowStockRes,
        inventoryValuationRes,
        paymentBreakdownRes,
        topCustomersRes,
      ] = await Promise.all([
        request.get({ entity: '/dashboard/overview' }),
        request.get({ entity: '/dashboard/revenue-chart' }),
        request.get({ entity: '/dashboard/top-products?limit=5' }),
        request.get({ entity: '/dashboard/low-stock' }),
        request.get({ entity: '/dashboard/inventory-valuation' }),
        request.get({ entity: '/dashboard/payment-breakdown' }),
        request.get({ entity: '/dashboard/top-customers?limit=5' }),
      ]);

      if (overviewRes.success) setData(overviewRes.result as DashboardData);
      if (revenueChartRes.success)
        setRevenueChart(revenueChartRes.result as { labels: string[]; data: number[] });
      if (topProductsRes.success) setTopProducts(topProductsRes.result as any[]);
      if (lowStockRes.success) setLowStock(lowStockRes.result);
      if (inventoryValuationRes.success) setInventoryValuation(inventoryValuationRes.result);
      if (paymentBreakdownRes.success) setPaymentBreakdown(paymentBreakdownRes.result);
      if (topCustomersRes.success) setTopCustomers(topCustomersRes.result as any[]);
    } catch (error) {
      console.error('Failed to fetch dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [token]);

  const COLORS = [
    brand.primaryColor,
    '#0EA5E9',
    '#10B981',
    '#F59E0B',
    '#8B4513',
    '#6366F1',
    '#14B8A6',
    '#EF4444',
  ];

  const formattedDate = new Intl.DateTimeFormat('es-NI', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  if (loading) {
    return (
      <div>
        <Skeleton active paragraph={{ rows: 1 }} style={{ maxWidth: 320, marginBottom: 24 }} />
        <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
          {Array.from({ length: 6 }).map((_, idx) => (
            <Col key={idx} xs={24} sm={12} lg={8} xxl={4}>
              <Card>
                <Skeleton active paragraph={{ rows: 2 }} title={{ width: '60%' }} />
              </Card>
            </Col>
          ))}
        </Row>
        <Card>
          <Skeleton active paragraph={{ rows: 8 }} />
        </Card>
      </div>
    );
  }

  if (!data) {
    return (
      <Alert
        message={translate('failed_to_load_dashboard')}
        description="Verifica la conexión con el servidor y vuelve a intentarlo."
        type="error"
        showIcon
        action={
          <Button size="small" onClick={fetchDashboardData}>
            {translate('refresh')}
          </Button>
        }
      />
    );
  }

  const stats = [
    {
      title: translate('revenue_this_month'),
      value: formatCurrency(data.revenue.thisMonth),
      icon: <DollarOutlined />,
      tint: '#10B981',
      bg: 'rgba(16, 185, 129, 0.12)',
      change:
        data.revenue.changePercent >= 0
          ? `+${data.revenue.changePercent}%`
          : `${data.revenue.changePercent}%`,
      positive: data.revenue.changePercent >= 0,
      to: '/payment',
    },
    {
      title: translate('invoices_this_month'),
      value: formatNumber(data.invoices.thisMonth),
      icon: <FileTextOutlined />,
      tint: brand.primaryColor,
      bg: 'rgba(0, 82, 165, 0.1)',
      subTitle: `${data.invoices.thisWeek} esta semana`,
      to: '/invoice',
    },
    {
      title: translate('outstanding_amount'),
      value: formatCurrency(data.outstanding.amount),
      icon: <ShoppingCartOutlined />,
      tint: '#F59E0B',
      bg: 'rgba(245, 158, 11, 0.12)',
      subTitle: `${data.outstanding.count} ${translate('invoices')}`,
      to: '/invoice',
    },
    {
      title: translate('overdue_amount'),
      value: formatCurrency(data.overdue.amount),
      icon: <ExclamationCircleOutlined />,
      tint: '#EF4444',
      bg: 'rgba(239, 68, 68, 0.12)',
      subTitle: `${data.overdue.count} ${translate('invoices')}`,
      to: '/invoice',
    },
    {
      title: translate('total_products'),
      value: formatNumber(data.products.total),
      icon: <StockOutlined />,
      tint: '#8B4513',
      bg: 'rgba(139, 69, 19, 0.12)',
      subTitle: `${data.products.lowStock} bajos · ${data.products.outOfStock} agotados`,
      to: '/product',
    },
    {
      title: translate('total_customers'),
      value: formatNumber(data.customers.total),
      icon: <UserOutlined />,
      tint: '#0EA5E9',
      bg: 'rgba(14, 165, 233, 0.12)',
      subTitle: `+${data.customers.newThisMonth} ${translate('this_month')}`,
      to: '/customer',
    },
  ];

  const chartData = revenueChart.labels.map((label, i) => ({
    name: label,
    value: revenueChart.data[i],
  }));

  const tabItems = [
    {
      key: 'overview',
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <BarChartOutlined />
          {translate('overview')}
        </span>
      ),
      children: (
        <div style={{ paddingTop: 8 }}>
          <Card
            title={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <LineChartOutlined style={{ color: brand.primaryColor }} />
                {translate('revenue_trend')}
              </span>
            }
            style={{ marginBottom: 16 }}
          >
            <div style={{ height: 300 }}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <defs>
                    <linearGradient id="cacaoRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor={brand.primaryColor} stopOpacity={0.28} />
                      <stop offset="95%" stopColor={brand.primaryColor} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                  <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                  <YAxis
                    stroke="var(--text-muted)"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v) => formatCurrency(v)}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--surface-card)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 10,
                      color: 'var(--text-primary)',
                    }}
                    formatter={(value: number) => [formatCurrency(value), translate('revenue')]}
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    stroke={brand.primaryColor}
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#cacaoRevenueGrad)"
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <ShoppingOutlined style={{ color: brand.primaryColor }} />
                    {translate('top_products')}
                  </span>
                }
                style={{ height: '100%' }}
              >
                {topProducts.length === 0 ? (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={translate('no_sales_data')}
                    style={{ padding: 24 }}
                  >
                    <Button type="primary" size="small" onClick={() => navigate('/invoice/create')}>
                      Crear factura
                    </Button>
                  </Empty>
                ) : (
                  <div>
                    {topProducts.map((product, index) => (
                      <div
                        key={product._id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          padding: '12px 0',
                          borderBottom:
                            index < topProducts.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                        }}
                      >
                        <div
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 8,
                            background: COLORS[index % COLORS.length],
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#fff',
                            fontWeight: 700,
                            fontSize: 12,
                            marginRight: 12,
                            flexShrink: 0,
                          }}
                        >
                          {index + 1}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div
                            style={{
                              fontWeight: 600,
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}
                          >
                            {product.name}
                          </div>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {product.totalQuantity} {translate('units_sold')}
                          </Text>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <div
                            className="tabular-nums"
                            style={{ fontWeight: 700, color: brand.primaryColor }}
                          >
                            {formatCurrency(product.totalRevenue)}
                          </div>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {product.orderCount} {translate('orders')}
                          </Text>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <ExclamationCircleOutlined style={{ color: '#F59E0B' }} />
                    {translate('low_stock_alerts')}
                  </span>
                }
                style={{ height: '100%' }}
              >
                {lowStock && lowStock.summary.total > 0 ? (
                  <div style={{ maxHeight: 380, overflow: 'auto' }}>
                    {[
                      { items: lowStock.outOfStock, label: translate('out_of_stock'), color: 'error' },
                      { items: lowStock.critical, label: translate('critical'), color: 'warning' },
                      { items: lowStock.warning, label: translate('warning'), color: 'processing' },
                    ].map(
                      (group) =>
                        group.items.length > 0 && (
                          <div key={group.label} style={{ marginBottom: 12 }}>
                            <Tag color={group.color} style={{ marginBottom: 8 }}>
                              {group.label} ({group.items.length})
                            </Tag>
                            {group.items.map((product: any) => (
                              <div
                                key={product._id}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  padding: '8px 0',
                                  borderBottom: '1px solid var(--border-subtle)',
                                }}
                              >
                                <div style={{ minWidth: 0 }}>
                                  <div style={{ fontWeight: 600 }}>{product.name}</div>
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    {product.sku || 'Sin SKU'}
                                  </Text>
                                </div>
                                <Text strong className="tabular-nums">
                                  {product.availableQuantity} / {product.minStock} {product.unit}
                                </Text>
                              </div>
                            ))}
                          </div>
                        )
                    )}
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: 36 }}>
                    <CheckCircleOutlined style={{ fontSize: 38, color: '#10B981', marginBottom: 12 }} />
                    <div>
                      <Text type="secondary">{translate('all_products_stocked')}</Text>
                    </div>
                  </div>
                )}
              </Card>
            </Col>
          </Row>
        </div>
      ),
    },
    {
      key: 'analytics',
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <PieChartOutlined />
          {translate('analytics')}
        </span>
      ),
      children: (
        <div style={{ paddingTop: 8 }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <DollarOutlined style={{ color: '#10B981' }} />
                    {translate('inventory_valuation')}
                  </span>
                }
                style={{ height: '100%' }}
              >
                {inventoryValuation ? (
                  <>
                    <Row gutter={[16, 16]}>
                      <Col span={12}>
                        <Statistic
                          title={translate('cost_value')}
                          value={formatCurrency(inventoryValuation.summary.totalCostValue)}
                          styles={{ content: { fontSize: 20, fontWeight: 700 } }}
                        />
                      </Col>
                      <Col span={12}>
                        <Statistic
                          title={translate('retail_value')}
                          value={formatCurrency(inventoryValuation.summary.totalRetailValue)}
                          styles={{ content: { fontSize: 20, fontWeight: 700 } }}
                        />
                      </Col>
                      <Col span={12}>
                        <Statistic
                          title={translate('potential_profit')}
                          value={formatCurrency(inventoryValuation.summary.potentialProfit)}
                          styles={{ content: { fontSize: 20, fontWeight: 700, color: '#10B981' } }}
                        />
                      </Col>
                      <Col span={12}>
                        <Statistic
                          title={translate('margin')}
                          value={`${inventoryValuation.summary.marginPercent}%`}
                          styles={{
                            content: { fontSize: 20, fontWeight: 700, color: brand.primaryColor },
                          }}
                        />
                      </Col>
                    </Row>
                    <Divider />
                    <div style={{ height: 260 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={Object.entries(inventoryValuation.byCategory).map(
                              ([name, item]: [string, any], i) => ({
                                name,
                                value: item.retailValue,
                                color: COLORS[i % COLORS.length],
                              })
                            )}
                            cx="50%"
                            cy="50%"
                            innerRadius={58}
                            outerRadius={92}
                            paddingAngle={3}
                            dataKey="value"
                            nameKey="name"
                          >
                            {Object.entries(inventoryValuation.byCategory).map((_, i) => (
                              <Cell key={`cell-${i}`} fill={COLORS[i % COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value: number) => [
                              formatCurrency(value),
                              translate('retail_value'),
                            ]}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </>
                ) : (
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} />
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <CreditCardOutlined style={{ color: brand.primaryColor }} />
                    {translate('payment_methods')}
                  </span>
                }
                style={{ height: '100%' }}
              >
                {paymentBreakdown && paymentBreakdown.breakdown.length > 0 ? (
                  <div>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        marginBottom: 20,
                        paddingBottom: 14,
                        borderBottom: '1px solid var(--border-subtle)',
                      }}
                    >
                      <Text type="secondary">{translate('total_collected')}</Text>
                      <span
                        className="tabular-nums"
                        style={{ fontWeight: 700, fontSize: 22, color: brand.primaryColor }}
                      >
                        {formatCurrency(paymentBreakdown.total)}
                      </span>
                    </div>
                    {paymentBreakdown.breakdown.map((item: any, index: number) => (
                      <div key={item.method} style={{ marginBottom: 16 }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            marginBottom: 4,
                          }}
                        >
                          <span style={{ fontWeight: 600 }}>{item.method}</span>
                          <span className="tabular-nums" style={{ fontWeight: 600 }}>
                            {formatCurrency(item.amount)}{' '}
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              ({item.percentage}%)
                            </Text>
                          </span>
                        </div>
                        <Progress
                          percent={Number(item.percentage) || 0}
                          strokeColor={COLORS[index % COLORS.length]}
                          showInfo={false}
                          size="small"
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={translate('no_payment_data')}
                    style={{ padding: 32 }}
                  />
                )}
              </Card>
            </Col>
          </Row>

          <Card
            title={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <TeamOutlined style={{ color: brand.primaryColor }} />
                {translate('top_customers')}
              </span>
            }
            style={{ marginTop: 16 }}
          >
            {topCustomers.length > 0 ? (
              topCustomers.map((customer: any, index: number) => (
                <div
                  key={customer._id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '12px 0',
                    borderBottom:
                      index < topCustomers.length - 1 ? '1px solid var(--border-subtle)' : 'none',
                  }}
                >
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: COLORS[index % COLORS.length],
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      fontWeight: 700,
                      fontSize: 12,
                      marginRight: 12,
                    }}
                  >
                    {index + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600 }}>
                      {customer.name || translate('unknown_customer')}
                    </div>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      {customer.email || customer.phone || ''}
                    </Text>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div
                      className="tabular-nums"
                      style={{ fontWeight: 700, color: brand.primaryColor }}
                    >
                      {formatCurrency(customer.totalSpent)}
                    </div>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {customer.orderCount} {translate('orders')}
                    </Text>
                  </div>
                </div>
              ))
            ) : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description={translate('no_customer_data')}
                style={{ padding: 24 }}
              >
                <Button type="primary" size="small" onClick={() => navigate('/customer')}>
                  Ir a clientes
                </Button>
              </Empty>
            )}
          </Card>
        </div>
      ),
    },
    {
      key: 'activity',
      label: (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <ShoppingCartOutlined />
          {translate('recent_activity')}
        </span>
      ),
      children: (
        <div style={{ paddingTop: 8 }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <FileTextOutlined style={{ color: brand.primaryColor }} />
                    {translate('recent_invoices')}
                  </span>
                }
              >
                {data.recentActivity.invoices.length > 0 ? (
                  data.recentActivity.invoices.map((invoice: any, idx: number) => (
                    <div
                      key={invoice._id}
                      onClick={() => navigate(`/invoice/read/${invoice._id}`)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px 0',
                        cursor: 'pointer',
                        borderBottom:
                          idx < data.recentActivity.invoices.length - 1
                            ? '1px solid var(--border-subtle)'
                            : 'none',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          #{invoice.number} — {invoice.client?.name || translate('unknown')}
                        </div>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {new Date(invoice.created).toLocaleDateString('es-NI')}
                        </Text>
                      </div>
                      <Space size={8}>
                        <span className="tabular-nums" style={{ fontWeight: 700 }}>
                          {formatCurrency(invoice.total)}
                        </span>
                        <Tag
                          color={
                            invoice.paymentStatus === 'paid'
                              ? 'success'
                              : invoice.paymentStatus === 'partially'
                                ? 'warning'
                                : 'error'
                          }
                        >
                          {translate(invoice.paymentStatus)}
                        </Tag>
                      </Space>
                    </div>
                  ))
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={translate('no_recent_invoices')}
                    style={{ padding: 24 }}
                  >
                    <Button type="primary" size="small" onClick={() => navigate('/invoice/create')}>
                      Crear primera factura
                    </Button>
                  </Empty>
                )}
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card
                title={
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                    <CreditCardOutlined style={{ color: '#10B981' }} />
                    {translate('recent_payments')}
                  </span>
                }
              >
                {data.recentActivity.payments.length > 0 ? (
                  data.recentActivity.payments.map((payment: any, idx: number) => (
                    <div
                      key={payment._id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px 0',
                        borderBottom:
                          idx < data.recentActivity.payments.length - 1
                            ? '1px solid var(--border-subtle)'
                            : 'none',
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>
                          #{payment.number} — {payment.client?.name || translate('unknown')}
                        </div>
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {new Date(payment.created).toLocaleDateString('es-NI')}
                        </Text>
                      </div>
                      <Space size={8}>
                        <span
                          className="tabular-nums"
                          style={{ fontWeight: 700, color: '#10B981' }}
                        >
                          {formatCurrency(payment.amount)}
                        </span>
                        {payment.paymentMethod && <Tag>{payment.paymentMethod}</Tag>}
                      </Space>
                    </div>
                  ))
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={translate('no_recent_payments')}
                    style={{ padding: 24 }}
                  />
                )}
              </Card>
            </Col>
          </Row>
        </div>
      ),
    },
  ];

  return (
    <div className="dashboard-page">
      {/* Executive Header */}
      <div
        style={{
          marginBottom: 22,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'flex-end',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <Title level={3} style={{ margin: 0, letterSpacing: '-0.02em' }}>
            Hola, {currentAdmin?.name || 'Admin'}
          </Title>
          <Text type="secondary" style={{ textTransform: 'capitalize' }}>
            {formattedDate}
          </Text>
        </div>
        <Space wrap>
          <Button icon={<SyncOutlined />} onClick={fetchDashboardData}>
            {translate('refresh')}
          </Button>
          <Button icon={<CoffeeOutlined />} onClick={() => navigate('/pos')}>
            POS
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate('/invoice/create')}
          >
            Nueva factura
          </Button>
        </Space>
      </div>

      {/* KPI Cards */}
      <Row gutter={[12, 12]} style={{ marginBottom: 22 }}>
        {stats.map((stat, index) => (
          <Col key={index} xs={12} sm={12} lg={8} xxl={4}>
            <Card
              hoverable
              onClick={() => navigate(stat.to)}
              style={{
                height: '100%',
                borderTop: `3px solid ${stat.tint}`,
              }}
              styles={{ body: { padding: 16 } }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  marginBottom: 12,
                }}
              >
                <Text type="secondary" style={{ fontSize: 12.5, fontWeight: 500 }}>
                  {stat.title}
                </Text>
                <span
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 9,
                    background: stat.bg,
                    color: stat.tint,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 15,
                    flexShrink: 0,
                  }}
                >
                  {stat.icon}
                </span>
              </div>
              <div
                className="tabular-nums"
                style={{
                  fontSize: 22,
                  fontWeight: 700,
                  lineHeight: 1.2,
                  color: 'var(--text-primary)',
                  letterSpacing: '-0.02em',
                }}
              >
                {stat.value}
              </div>
              {stat.change ? (
                <div style={{ marginTop: 8 }}>
                  <Tag
                    color={stat.positive ? 'success' : 'error'}
                    icon={stat.positive ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
                  >
                    {stat.change}
                  </Tag>
                </div>
              ) : stat.subTitle ? (
                <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 12 }}>
                  {stat.subTitle}
                </Text>
              ) : null}
            </Card>
          </Col>
        ))}
      </Row>

      {/* Main Content Tabs */}
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />
    </div>
  );
};

export default Dashboard;
