export const fields = {
  name: {
    type: 'string',
    required: true,
  },
  sku: {
    type: 'string',
    label: 'SKU',
  },
  image: {
    type: 'image',
    label: 'Imagen',
  },
  description: {
    type: 'textarea',
  },
  category: {
    type: 'search',
    entity: 'productcategory',
    displayLabels: ['name'],
    searchFields: 'name',
    outputValue: '_id',
    dataIndex: ['category', 'name'],
    label: 'Categoría',
  },
  price: {
    type: 'currency',
    required: true,
    label: 'Precio regular',
  },
  salePrice: {
    type: 'currency',
    label: 'Precio de oferta',
  },
  costPrice: {
    type: 'currency',
    label: 'Costo',
  },
  stockQuantity: {
    type: 'number',
    label: 'Stock Quantity',
    placeholder: 'On-hand quantity',
  },
  reservedQuantity: {
    type: 'number',
    label: 'Reserved Quantity',
    disableForForm: true,
    description: 'Stock committed to draft/pending invoices (read-only)',
  },
  availableQuantity: {
    type: 'number',
    label: 'Available Quantity',
    disableForForm: true,
    description: 'Stock available to sell = on-hand − reserved (read-only)',
  },
  minStock: {
    type: 'number',
    label: 'Min Stock',
    placeholder: 'Low-stock alert threshold',
  },
  unit: {
    type: 'string',
    default: 'pcs',
  },
  taxRate: {
    type: 'number',
    label: 'Tax Rate (%)',
  },
  trackStock: {
    type: 'boolean',
    label: 'Track Stock',
    description: 'When enabled, stock is reserved/deducted on invoices',
    default: true,
  },
  allowBackorder: {
    type: 'boolean',
    label: 'Allow Backorder',
    description: 'Allow selling more than available stock',
    default: false,
  },
  enabled: {
    type: 'boolean',
  },
  created: {
    type: 'date',
    disableForForm: true,
  },
};
