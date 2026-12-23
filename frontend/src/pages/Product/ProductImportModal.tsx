import { useState } from 'react';
import { Alert, Button, Modal, Space, Table, Tag, Upload, message } from 'antd';
import { DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { request } from '@/request';
import { exportToCsv } from '@/utils/exportCsv';

interface ProductImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && inQuotes && line[i + 1] === '"') {
      current += '"';
      i++;
    } else if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export default function ProductImportModal({ open, onClose, onImported }: ProductImportModalProps) {
  const [rows, setRows] = useState<Array<Record<string, any>>>([]);
  const [importing, setImporting] = useState(false);
  const [summary, setSummary] = useState<{
    created: number;
    updated: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);

  const downloadTemplate = () => {
    exportToCsv(
      'plantilla-productos-cacao',
      [
        { key: 'name', label: 'name' },
        { key: 'sku', label: 'sku' },
        { key: 'barcode', label: 'barcode' },
        { key: 'category', label: 'category' },
        { key: 'price', label: 'price' },
        { key: 'salePrice', label: 'salePrice' },
        { key: 'costPrice', label: 'costPrice' },
        { key: 'stockQuantity', label: 'stockQuantity' },
        { key: 'minStock', label: 'minStock' },
        { key: 'unit', label: 'unit' },
        { key: 'taxRate', label: 'taxRate' },
        { key: 'status', label: 'status' },
        { key: 'tags', label: 'tags' },
        { key: 'shortDescription', label: 'shortDescription' },
      ],
      [
        {
          name: 'Café Molido Jinotega 500g',
          sku: 'CAFE-500',
          barcode: '744100000001',
          category: 'Café',
          price: 12.5,
          salePrice: '',
          costPrice: 6.2,
          stockQuantity: 40,
          minStock: 10,
          unit: 'pcs',
          taxRate: 15,
          status: 'published',
          tags: 'jinotega, molido',
          shortDescription: 'Tueste medio artesanal',
        },
      ]
    );
  };

  const handleFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').replace(/^\uFEFF/, '');
      const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        message.warning('El archivo CSV no contiene filas de datos.');
        return;
      }
      const headers = parseCsvLine(lines[0]);
      const parsed = lines.slice(1).map((line, idx) => {
        const vals = parseCsvLine(line);
        const obj: Record<string, any> = { _row: idx + 1 };
        headers.forEach((h, i) => {
          obj[h] = vals[i] ?? '';
        });
        return obj;
      });
      setRows(parsed);
      setSummary(null);
    };
    reader.readAsText(file, 'utf-8');
    return false;
  };

  const runImport = async () => {
    if (rows.length === 0) return;
    setImporting(true);
    try {
      const res = await request.post({
        entity: '/product/bulk-import',
        jsonData: { items: rows },
      });
      if (res?.success && res.result) {
        setSummary(res.result as any);
        message.success(res.message || 'Importación completada');
        onImported();
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Importación masiva de productos (CSV)"
      onCancel={() => {
        setRows([]);
        setSummary(null);
        onClose();
      }}
      width={720}
      footer={
        <Space>
          <Button onClick={onClose}>Cerrar</Button>
          <Button
            type="primary"
            disabled={rows.length === 0}
            loading={importing}
            onClick={() => void runImport()}
          >
            Importar {rows.length > 0 ? `(${rows.length})` : ''}
          </Button>
        </Space>
      }
    >
      <Space wrap style={{ marginBottom: 16 }}>
        <Button icon={<DownloadOutlined />} onClick={downloadTemplate}>
          Descargar plantilla CSV
        </Button>
        <Upload accept=".csv,text/csv" showUploadList={false} beforeUpload={handleFile}>
          <Button icon={<UploadOutlined />} type="dashed">
            Seleccionar archivo CSV
          </Button>
        </Upload>
      </Space>

      {summary && (
        <Alert
          type={summary.errors.length > 0 ? 'warning' : 'success'}
          showIcon
          message={`Creados: ${summary.created} · Actualizados: ${summary.updated} · Errores: ${summary.errors.length}`}
          description={
            summary.errors.length > 0
              ? summary.errors.slice(0, 5).map((e) => `Fila ${e.row}: ${e.message}`).join(' | ')
              : 'Todos los productos fueron procesados correctamente.'
          }
          style={{ marginBottom: 16 }}
        />
      )}

      {rows.length > 0 && (
        <Table
          size="small"
          rowKey="_row"
          dataSource={rows}
          pagination={{ pageSize: 6 }}
          scroll={{ x: 'max-content' }}
          columns={[
            { title: '#', dataIndex: '_row', width: 48 },
            { title: 'Nombre', dataIndex: 'name' },
            { title: 'SKU', dataIndex: 'sku' },
            { title: 'Categoría', dataIndex: 'category' },
            { title: 'Precio', dataIndex: 'price' },
            { title: 'Stock', dataIndex: 'stockQuantity' },
            {
              title: 'Estado',
              dataIndex: 'status',
              render: (v: string) => <Tag>{v || 'published'}</Tag>,
            },
          ]}
        />
      )}
    </Modal>
  );
}
