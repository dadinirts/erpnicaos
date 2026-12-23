import React, { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Spin, Tabs } from 'antd';
import { BarChartOutlined, FireOutlined, ShoppingCartOutlined, TableOutlined } from '@ant-design/icons';
import { request } from '@/request';
import useResponsive from '@/hooks/useResponsive';

export const POSEntry: React.FC = () => {
  const [posId, setPosId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await request.get({ entity: '/pos/list' });
        let first = (list.result as any[])?.[0];
        let id = first?._id || first?.id;
        if (!id) {
          const created = await request.post({
            entity: '/pos/create',
            jsonData: { name: 'POS Principal', type: 'retail' },
          });
          first = created.result as any;
          id = first?._id || first?.id;
        }
        if (cancelled) return;
        if (id) setPosId(String(id));
        else setFailed(true);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (posId) return <Navigate to={`/pos/${posId}`} replace />;
  if (failed) return <div style={{ padding: 24 }}>No se pudo cargar el Punto de Venta.</div>;
  return (
    <div style={{ padding: 48, textAlign: 'center' }}>
      <Spin size="large" />
    </div>
  );
};

const POSShell: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { isMobile }: any = useResponsive();

  const active = ['kds', 'tables', 'reports'].find((k) => pathname.endsWith(`/${k}`)) || 'open';
  const go = (key: string) => navigate(key === 'open' ? `/pos/${id}` : `/pos/${id}/${key}`);

  const tabLabel = (icon: React.ReactNode, text: string) => (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        fontSize: isMobile ? 13 : 15,
        fontWeight: 600,
      }}
    >
      {icon}
      <span>{text}</span>
    </span>
  );

  return (
    <div
      style={{
        minHeight: isMobile ? 'calc(100dvh - 150px)' : 'calc(100dvh - 110px)',
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 12,
        overflow: 'hidden',
        border: '1px solid var(--border-subtle)',
        background: 'var(--surface-card)',
      }}
    >
      <Tabs
        activeKey={active}
        onChange={go}
        size={isMobile ? 'middle' : 'large'}
        tabBarStyle={{
          margin: 0,
          padding: isMobile ? '0 10px' : '0 16px',
          background: 'var(--surface-card)',
          borderBottom: '1px solid var(--border-subtle)',
        }}
        items={[
          { key: 'open', label: tabLabel(<ShoppingCartOutlined />, 'Venta') },
          { key: 'kds', label: tabLabel(<FireOutlined />, 'Cocina') },
          { key: 'tables', label: tabLabel(<TableOutlined />, 'Mesas') },
          { key: 'reports', label: tabLabel(<BarChartOutlined />, 'Reportes') },
        ]}
      />
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        <Outlet />
      </div>
    </div>
  );
};

export default POSShell;
