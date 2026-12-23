import { useState } from 'react';
import { Button, Input, Space, Tag, Typography, Upload, message } from 'antd';
import { DeleteOutlined, LinkOutlined, UploadOutlined } from '@ant-design/icons';
import { request } from '@/request';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

interface ImageUploadFieldProps {
  value?: string | null;
  onChange?: (value: string | null) => void;
}

export default function ImageUploadField({ value, onChange }: ImageUploadFieldProps) {
  const [messageApi, contextHolder] = message.useMessage();
  const [uploading, setUploading] = useState(false);
  const [importing, setImporting] = useState(false);
  const [remoteUrl, setRemoteUrl] = useState('');

  const setImage = (next: string | null) => {
    onChange?.(next || null);
  };

  const handleBeforeUpload = (file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      messageApi.error('Formato no permitido. Usa JPG, PNG o WebP.');
      return Upload.LIST_IGNORE;
    }
    if (file.size > MAX_BYTES) {
      messageApi.error('La imagen supera el máximo de 5MB.');
      return Upload.LIST_IGNORE;
    }
    void handleLocalUpload(file);
    return false;
  };

  const handleLocalUpload = async (file: File) => {
    setUploading(true);
    try {
      const response = await request.uploadProductImage(file);
      if (response?.success && response.result) {
        const result = response.result as { url?: string };
        if (result.url) {
          setImage(result.url);
          messageApi.success('Imagen subida correctamente');
        }
      } else {
        messageApi.error(response?.message || 'No se pudo subir la imagen');
      }
    } catch {
      messageApi.error('No se pudo subir la imagen');
    } finally {
      setUploading(false);
    }
  };

  const handleImportUrl = async () => {
    const trimmed = remoteUrl.trim();
    if (!trimmed) {
      messageApi.warning('Ingresa una URL de imagen de la nube');
      return;
    }
    setImporting(true);
    try {
      const response = await request.importProductImage({ url: trimmed });
      if (response?.success && response.result) {
        const result = response.result as { url?: string };
        if (result.url) {
          setImage(result.url);
          setRemoteUrl('');
          messageApi.success('Imagen importada correctamente');
        }
      } else {
        messageApi.error(response?.message || 'No se pudo importar la imagen');
      }
    } catch {
      messageApi.error('No se pudo importar la imagen');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      {contextHolder}
      {value ? (
        <div style={{ marginBottom: 12 }}>
          <img
            src={value}
            alt="Product"
            style={{
              maxWidth: '100%',
              maxHeight: 160,
              borderRadius: 8,
              border: '1px solid #f0f0f0',
              objectFit: 'contain',
              display: 'block',
              background: '#fafafa',
            }}
          />
          <Button
            size="small"
            danger
            icon={<DeleteOutlined />}
            onClick={() => setImage(null)}
            style={{ marginTop: 8 }}
          >
            Quitar imagen
          </Button>
        </div>
      ) : (
        <Tag style={{ marginBottom: 8 }}>Sin imagen</Tag>
      )}

      <Space direction="vertical" style={{ width: '100%' }}>
        <Upload
          accept="image/jpeg,image/png,image/webp"
          showUploadList={false}
          beforeUpload={handleBeforeUpload}
          disabled={uploading || importing}
          maxCount={1}
        >
          <Button icon={<UploadOutlined />} loading={uploading} disabled={importing}>
            Subir desde mi equipo
          </Button>
        </Upload>

        <Input
          placeholder="https://ejemplo.com/foto-producto.jpg"
          prefix={<LinkOutlined />}
          value={remoteUrl}
          onChange={(event) => setRemoteUrl(event.target.value)}
          onPressEnter={(event) => {
            event.preventDefault();
            void handleImportUrl();
          }}
          disabled={uploading || importing}
          allowClear
        />
        <Button onClick={() => void handleImportUrl()} loading={importing} disabled={uploading}>
          Cargar desde URL
        </Button>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          La imagen se guarda en el servidor (JPG, PNG o WebP, máx. 5MB).
        </Typography.Text>
      </Space>
    </div>
  );
}
