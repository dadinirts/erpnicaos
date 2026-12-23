import { useState } from 'react';
import { Button, Modal, Space, Tooltip, Typography } from 'antd';
import {
  CloseOutlined,
  DownloadOutlined,
  PlusSquareOutlined,
  ShareAltOutlined,
} from '@ant-design/icons';
import { usePWA } from '@/context/pwaContext';
import { useBrand } from '@/context/brandContext';
import useResponsive from '@/hooks/useResponsive';

const { Text } = Typography;
const DISMISS_KEY = 'cacao_pwa_banner_dismissed';

function IOSInstallModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { brand } = useBrand();
  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={
        <Button type="primary" onClick={onClose} block>
          Entendido
        </Button>
      }
      title={`Instalar ${brand.name} en iPhone / iPad`}
      width={380}
    >
      <Space direction="vertical" size={14} style={{ width: '100%', paddingBlock: 6 }}>
        <Text>
          1. Toca el botón <ShareAltOutlined style={{ color: brand.primaryColor }} />{' '}
          <strong>Compartir</strong> en la barra inferior de Safari.
        </Text>
        <Text>
          2. Desliza y elige <PlusSquareOutlined style={{ color: brand.primaryColor }} />{' '}
          <strong>Añadir a pantalla de inicio</strong>.
        </Text>
        <Text>
          3. Pulsa <strong>Añadir</strong> para abrir {brand.name} como aplicación independiente.
        </Text>
      </Space>
    </Modal>
  );
}

export function PWAInstallButton() {
  const { canInstall, isIOS, isInstalled, promptInstall } = usePWA();
  const { isMobile }: any = useResponsive();
  const [iosOpen, setIosOpen] = useState(false);

  if (isInstalled || (!canInstall && !isIOS)) return null;

  const handleClick = () => {
    if (canInstall) {
      void promptInstall();
    } else if (isIOS) {
      setIosOpen(true);
    }
  };

  return (
    <>
      <Tooltip title="Instalar app">
        <Button
          icon={<DownloadOutlined />}
          onClick={handleClick}
          aria-label="Instalar aplicación"
        >
          {!isMobile && 'Instalar'}
        </Button>
      </Tooltip>
      <IOSInstallModal open={iosOpen} onClose={() => setIosOpen(false)} />
    </>
  );
}

export function PWAMobileBanner() {
  const { canInstall, isIOS, isInstalled, promptInstall } = usePWA();
  const { brand } = useBrand();
  const { isMobile }: any = useResponsive();
  const [iosOpen, setIosOpen] = useState(false);
  const [dismissed, setDismissed] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(DISMISS_KEY) === '1';
  });

  if (!isMobile || isInstalled || dismissed || (!canInstall && !isIOS)) return null;

  const dismiss = () => {
    setDismissed(true);
    window.localStorage.setItem(DISMISS_KEY, '1');
  };

  const handleInstall = () => {
    if (canInstall) {
      void promptInstall();
    } else {
      setIosOpen(true);
    }
  };

  return (
    <>
      <div className="pwa-mobile-banner" role="region" aria-label="Instalar aplicación">
        <img
          src="/icons/icon-192.png"
          alt=""
          width={36}
          height={36}
          style={{ borderRadius: 9, flexShrink: 0 }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 13, color: 'var(--text-primary)' }}>
            Instalar {brand.name}
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
            Acceso rápido a pantalla completa
          </div>
        </div>
        <Button type="primary" size="small" onClick={handleInstall}>
          Instalar
        </Button>
        <Button
          type="text"
          size="small"
          aria-label="Cerrar aviso"
          icon={<CloseOutlined />}
          onClick={dismiss}
        />
      </div>
      <IOSInstallModal open={iosOpen} onClose={() => setIosOpen(false)} />
    </>
  );
}
