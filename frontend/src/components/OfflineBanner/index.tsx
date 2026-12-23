import { Button } from 'antd';
import { DisconnectOutlined, ReloadOutlined } from '@ant-design/icons';
import { usePWA } from '@/context/pwaContext';

export default function OfflineBanner() {
  const { isOnline, updateReady, applyUpdate } = usePWA();

  if (isOnline && !updateReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexWrap: 'wrap',
        gap: 10,
        padding: '8px 16px',
        fontSize: 13,
        fontWeight: 500,
        background: !isOnline ? '#FEF3C7' : '#DBEAFE',
        color: !isOnline ? '#92400E' : '#1E3A8A',
        borderBottom: `1px solid ${!isOnline ? '#FCD34D' : '#93C5FD'}`,
      }}
    >
      {!isOnline ? (
        <>
          <DisconnectOutlined />
          <span>Sin conexión a internet. Algunas operaciones requieren red.</span>
        </>
      ) : (
        <>
          <span>Hay una nueva versión de CACAO ERP disponible.</span>
          <Button size="small" type="primary" icon={<ReloadOutlined />} onClick={applyUpdate}>
            Actualizar ahora
          </Button>
        </>
      )}
    </div>
  );
}
