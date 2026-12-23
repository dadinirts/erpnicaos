import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '@/types/common';
import { prisma } from '@/config/prisma';
import { extractId, getEffectivePrice, withMongoCompat } from '@/utils/serialize';

const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const { calculate } = require('@/helpers');
const { increaseBySettingKey } = require('@/middlewares/settings');
const stockService = require('@/services/stockService');

const round2 = (value: number): number => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

type MenuItemInput = {
  productId?: string;
  product?: string;
  quantity?: number;
  price?: number;
  modifiers?: { group?: string; option?: string; priceDelta?: number }[];
  note?: string;
  station?: string;
};

async function resolveOrderItems(items: MenuItemInput[]) {
  const resolved: Array<{
    productId: string;
    itemName: string;
    quantity: number;
    basePrice: number;
    price: number;
    total: number;
    modifiers: Array<{ group: string; option: string; priceDelta: number }>;
    note: string;
    station: string;
    prepStatus: string;
  }> = [];

  for (const raw of items || []) {
    const productId = extractId(raw.productId ?? raw.product);
    if (!productId) continue;
    const product = await prisma.product.findFirst({
      where: { id: productId, removed: false },
    });
    if (!product) {
      throw new Error(`Product not found: ${productId}`);
    }
    const quantity = Math.max(1, Number(raw.quantity) || 1);
    let unitPrice = getEffectivePrice(product);
    const modifiers: Array<{ group: string; option: string; priceDelta: number }> = [];
    const groups = Array.isArray(product.modifierGroups)
      ? (product.modifierGroups as Array<any>)
      : [];

    for (const incoming of raw.modifiers || []) {
      const group = groups.find(
        (g) => String(g.name).toLowerCase() === String(incoming.group || '').toLowerCase()
      );
      if (!group) continue;
      const option = (group.options || []).find(
        (o: any) => String(o.name).toLowerCase() === String(incoming.option || '').toLowerCase()
      );
      if (!option) continue;
      unitPrice = calculate.add(unitPrice, Number(option.priceDelta) || 0);
      modifiers.push({
        group: group.name,
        option: option.name,
        priceDelta: Number(option.priceDelta) || 0,
      });
    }

    unitPrice = round2(unitPrice);
    const lineTotal = round2(calculate.multiply(unitPrice, quantity));

    resolved.push({
      productId: product.id,
      itemName: product.name,
      quantity,
      basePrice: getEffectivePrice(product),
      price: unitPrice,
      total: lineTotal,
      modifiers,
      note: raw.note || '',
      station: raw.station || product.station || 'kitchen',
      prepStatus: 'queued',
    });
  }
  return resolved;
}

function summarizeItems(
  items: Array<{ total: number }>,
  pos: { config?: any },
  options: { taxRate?: number; serviceChargeRate?: number; discount?: number; tip?: number }
) {
  const cfg = (pos.config || {}) as Record<string, any>;
  const subTotal = round2(items.reduce((sum, item) => calculate.add(sum, item.total), 0));
  const taxRate = Number(options.taxRate ?? cfg.taxRate ?? 0);
  const serviceChargeRate = Number(options.serviceChargeRate ?? cfg.serviceChargeRate ?? 0);
  const taxTotal = round2(calculate.multiply(subTotal, taxRate / 100));
  const serviceCharge = round2(calculate.multiply(subTotal, serviceChargeRate / 100));
  const discount = Math.min(Number(options.discount) || 0, subTotal);
  const tip = Number(options.tip) || 0;
  let total = calculate.add(subTotal, taxTotal);
  total = calculate.add(total, serviceCharge);
  total = calculate.sub(total, discount);
  total = calculate.add(total, tip);
  total = Math.max(0, round2(total));

  return {
    subTotal,
    taxRate,
    taxTotal,
    serviceChargeRate,
    serviceCharge,
    discount: round2(discount),
    tip: round2(tip),
    total,
  };
}

async function nextNumber(settingKey: string, fallback: () => number) {
  const value = await increaseBySettingKey({ settingKey });
  const numeric = Number(value);
  if (Number.isFinite(numeric) && numeric > 0) return numeric;
  return fallback();
}

async function resolveClient({
  customer,
  customerName,
  customerPhone,
  adminId,
}: {
  customer?: string;
  customerName?: string;
  customerPhone?: string;
  adminId?: string;
}) {
  const cid = extractId(customer);
  if (cid) {
    const existing = await prisma.client.findFirst({ where: { id: cid, removed: false } });
    if (existing) return existing;
  }
  if (customerPhone) {
    let byPhone = await prisma.client.findFirst({
      where: { phone: customerPhone, removed: false },
    });
    if (!byPhone) {
      byPhone = await prisma.client.create({
        data: {
          name: customerName || 'POS Customer',
          phone: customerPhone,
          createdById: adminId ?? null,
        },
      });
    }
    return byPhone;
  }
  return null;
}

function sampleCatalog(type: string) {
  if (type === 'pizza') {
    return {
      categories: [
        { name: 'Pizzas', color: '#e74c3c', icon: '🍕', sortOrder: 1 },
        { name: 'Sides', color: '#f39c12', icon: '🍟', sortOrder: 2 },
        { name: 'Drinks', color: '#3498db', icon: '🥤', sortOrder: 3 },
        { name: 'Desserts', color: '#9b59b6', icon: '🍰', sortOrder: 4 },
      ],
      products: [
        { name: 'Margherita', sku: 'PIZ-001', description: 'Classic tomato, mozzarella, basil', categoryIndex: 0, price: 12.99, costPrice: 4.5, stockQuantity: 50, minStock: 10, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 15 },
        { name: 'Pepperoni', sku: 'PIZ-002', description: 'Pepperoni, mozzarella, tomato sauce', categoryIndex: 0, price: 14.99, costPrice: 5.0, stockQuantity: 50, minStock: 10, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 15 },
        { name: 'BBQ Chicken', sku: 'PIZ-003', description: 'BBQ sauce, chicken, red onions, cilantro', categoryIndex: 0, price: 16.99, costPrice: 6.0, stockQuantity: 30, minStock: 8, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 18 },
        { name: 'Vegetarian', sku: 'PIZ-004', description: 'Bell peppers, mushrooms, olives, onions', categoryIndex: 0, price: 15.99, costPrice: 5.5, stockQuantity: 40, minStock: 10, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 16 },
        { name: 'Meat Lovers', sku: 'PIZ-005', description: 'Pepperoni, sausage, bacon, ham', categoryIndex: 0, price: 17.99, costPrice: 6.5, stockQuantity: 30, minStock: 8, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 18 },
        { name: 'Garlic Bread', sku: 'SID-001', description: 'Toasted bread with garlic butter', categoryIndex: 1, price: 4.99, costPrice: 1.5, stockQuantity: 100, minStock: 20, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 8 },
        { name: 'Chicken Wings', sku: 'SID-002', description: '8pcs Buffalo or BBQ wings', categoryIndex: 1, price: 9.99, costPrice: 3.5, stockQuantity: 50, minStock: 15, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 12 },
        { name: 'Caesar Salad', sku: 'SID-003', description: 'Romaine, croutons, parmesan, caesar dressing', categoryIndex: 1, price: 7.99, costPrice: 2.5, stockQuantity: 40, minStock: 10, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 6 },
        { name: 'Coca Cola', sku: 'DRK-001', description: '330ml can', categoryIndex: 2, price: 2.49, costPrice: 0.8, stockQuantity: 200, minStock: 50, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 1 },
        { name: 'Sprite', sku: 'DRK-002', description: '330ml can', categoryIndex: 2, price: 2.49, costPrice: 0.8, stockQuantity: 200, minStock: 50, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 1 },
        { name: 'Bottled Water', sku: 'DRK-003', description: '500ml', categoryIndex: 2, price: 1.99, costPrice: 0.5, stockQuantity: 300, minStock: 50, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 1 },
        { name: 'Chocolate Lava Cake', sku: 'DST-001', description: 'Warm chocolate cake with vanilla ice cream', categoryIndex: 3, price: 6.99, costPrice: 2.5, stockQuantity: 30, minStock: 8, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 7 },
        { name: 'Tiramisu', sku: 'DST-002', description: 'Classic Italian dessert', categoryIndex: 3, price: 5.99, costPrice: 2.0, stockQuantity: 25, minStock: 8, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 4 },
      ],
    };
  }
  return {
    categories: [
      { name: 'Hot Coffee', color: '#8B4513', icon: '☕', sortOrder: 1 },
      { name: 'Cold Coffee', color: '#3498db', icon: '🧊', sortOrder: 2 },
      { name: 'Tea', color: '#27ae60', icon: '🍵', sortOrder: 3 },
      { name: 'Pastries', color: '#f39c12', icon: '🥐', sortOrder: 4 },
      { name: 'Add-ons', color: '#9b59b6', icon: '🥛', sortOrder: 5 },
    ],
    products: [
      { name: 'Espresso', sku: 'COF-001', description: 'Single shot of rich espresso', categoryIndex: 0, price: 2.5, costPrice: 0.3, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 2 },
      { name: 'Double Espresso', sku: 'COF-002', description: 'Double shot of rich espresso', categoryIndex: 0, price: 3.5, costPrice: 0.5, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 2 },
      { name: 'Americano', sku: 'COF-003', description: 'Espresso with hot water', categoryIndex: 0, price: 3.0, costPrice: 0.3, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 3 },
      { name: 'Cappuccino', sku: 'COF-004', description: 'Espresso, steamed milk, foam', categoryIndex: 0, price: 4.5, costPrice: 0.8, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 3 },
      { name: 'Latte', sku: 'COF-005', description: 'Espresso with steamed milk', categoryIndex: 0, price: 4.5, costPrice: 0.8, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 3 },
      { name: 'Flat White', sku: 'COF-006', description: 'Espresso with microfoam milk', categoryIndex: 0, price: 4.75, costPrice: 0.8, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 3 },
      { name: 'Mocha', sku: 'COF-007', description: 'Espresso, chocolate, steamed milk', categoryIndex: 0, price: 5.0, costPrice: 1.0, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 4 },
      { name: 'Iced Americano', sku: 'COF-008', description: 'Espresso over ice with water', categoryIndex: 1, price: 3.5, costPrice: 0.3, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 3 },
      { name: 'Iced Latte', sku: 'COF-009', description: 'Espresso over ice with milk', categoryIndex: 1, price: 4.75, costPrice: 0.8, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 3 },
      { name: 'Cold Brew', sku: 'COF-010', description: 'Steeped 18 hours, smooth & strong', categoryIndex: 1, price: 4.5, costPrice: 0.6, stockQuantity: 500, minStock: 100, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 2 },
      { name: 'Frappuccino', sku: 'COF-011', description: 'Blended coffee with ice cream', categoryIndex: 1, price: 5.5, costPrice: 1.2, stockQuantity: 200, minStock: 50, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 4 },
      { name: 'Earl Grey', sku: 'TEA-001', description: 'Classic bergamot black tea', categoryIndex: 2, price: 3.0, costPrice: 0.25, stockQuantity: 500, minStock: 100, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 3 },
      { name: 'Green Tea', sku: 'TEA-002', description: 'Premium Japanese green tea', categoryIndex: 2, price: 3.0, costPrice: 0.25, stockQuantity: 500, minStock: 100, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 3 },
      { name: 'Chai Latte', sku: 'TEA-003', description: 'Spiced tea with steamed milk', categoryIndex: 2, price: 4.5, costPrice: 0.7, stockQuantity: 500, minStock: 100, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 3 },
      { name: 'Croissant', sku: 'PAS-001', description: 'Buttery, flaky French croissant', categoryIndex: 3, price: 3.5, costPrice: 1.0, stockQuantity: 50, minStock: 10, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 1 },
      { name: 'Chocolate Croissant', sku: 'PAS-002', description: 'Croissant filled with chocolate', categoryIndex: 3, price: 4.0, costPrice: 1.2, stockQuantity: 40, minStock: 10, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 1 },
      { name: 'Cinnamon Roll', sku: 'PAS-003', description: 'Warm cinnamon roll with icing', categoryIndex: 3, price: 4.5, costPrice: 1.3, stockQuantity: 30, minStock: 8, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 1 },
      { name: 'Blueberry Muffin', sku: 'PAS-004', description: 'Fresh blueberry muffin', categoryIndex: 3, price: 3.75, costPrice: 1.1, stockQuantity: 40, minStock: 10, unit: 'pcs', trackStock: true, station: 'kitchen', prepTime: 1 },
      { name: 'Extra Shot', sku: 'ADD-001', description: 'Additional espresso shot', categoryIndex: 4, price: 0.75, costPrice: 0.15, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 1 },
      { name: 'Syrup (Vanilla/Caramel/Hazelnut)', sku: 'ADD-002', description: 'Flavored syrup pump', categoryIndex: 4, price: 0.5, costPrice: 0.1, stockQuantity: 1000, minStock: 200, unit: 'pcs', trackStock: false, station: 'barista', prepTime: 1 },
      { name: 'Oat Milk', sku: 'ADD-003', description: 'Oat milk alternative', categoryIndex: 4, price: 0.75, costPrice: 0.2, stockQuantity: 200, minStock: 50, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 1 },
      { name: 'Almond Milk', sku: 'ADD-004', description: 'Almond milk alternative', categoryIndex: 4, price: 0.75, costPrice: 0.2, stockQuantity: 200, minStock: 50, unit: 'pcs', trackStock: true, station: 'barista', prepTime: 1 },
    ],
  };
}

function modifierGroupsFor(type: string, categoryName: string) {
  const isDrink = /coffee|tea|drink/i.test(categoryName);
  const isPizza = /pizza/i.test(categoryName);
  if (type === 'pizza' && isPizza) {
    return [
      { name: 'Size', required: true, multiple: false, min: 1, max: 1, options: [{ name: 'Small', priceDelta: -2, isDefault: false }, { name: 'Medium', priceDelta: 0, isDefault: true }, { name: 'Large', priceDelta: 3, isDefault: false }] },
      { name: 'Crust', required: true, multiple: false, min: 1, max: 1, options: [{ name: 'Thin', priceDelta: 0, isDefault: true }, { name: 'Regular', priceDelta: 1, isDefault: false }, { name: 'Stuffed', priceDelta: 2.5, isDefault: false }, { name: 'Gluten-Free', priceDelta: 2, isDefault: false }] },
      { name: 'Toppings', required: false, multiple: true, min: 0, max: 5, options: [{ name: 'Extra Cheese', priceDelta: 1.5 }, { name: 'Pepperoni', priceDelta: 2 }, { name: 'Mushrooms', priceDelta: 1 }, { name: 'Olives', priceDelta: 1 }, { name: 'Bacon', priceDelta: 2.5 }] },
    ];
  }
  if (isDrink) {
    return [
      { name: 'Size', required: true, multiple: false, min: 1, max: 1, options: [{ name: 'Small', priceDelta: -0.5 }, { name: 'Medium', priceDelta: 0, isDefault: true }, { name: 'Large', priceDelta: 0.75 }] },
      { name: 'Temperature', required: true, multiple: false, min: 1, max: 1, options: [{ name: 'Hot', priceDelta: 0, isDefault: true }, { name: 'Iced', priceDelta: 0.25 }] },
      { name: 'Milk', required: false, multiple: false, min: 0, max: 1, options: [{ name: 'Whole', priceDelta: 0, isDefault: true }, { name: 'Oat', priceDelta: 0.75 }, { name: 'Almond', priceDelta: 0.75 }, { name: 'Soy', priceDelta: 0.5 }] },
      { name: 'Extras', required: false, multiple: true, min: 0, max: 4, options: [{ name: 'Extra Shot', priceDelta: 0.75 }, { name: 'Vanilla Syrup', priceDelta: 0.5 }, { name: 'Caramel Syrup', priceDelta: 0.5 }, { name: 'Whipped Cream', priceDelta: 0.5 }] },
    ];
  }
  return [];
}

function modelController() {
  const methods = createCRUDController('POS');

  const getAdminId = (req: Request): string | undefined => {
    const admin = (req as AuthenticatedRequest).admin as { id?: string; _id?: string } | undefined;
    return admin?.id || admin?._id;
  };

  methods.create = async (req: Request, res: Response) => {
    const existing = await prisma.pOS.findFirst({ where: { removed: false } });
    if (existing) {
      return res.status(409).json({
        success: false,
        result: withMongoCompat(existing),
        message: 'Only one POS is allowed. Edit the existing one.',
      });
    }
    const adminId = getAdminId(req);
    const result = await prisma.pOS.create({
      data: {
        name: String(req.body?.name || 'POS'),
        type: req.body?.type || 'coffee_shop',
        config: req.body?.config ?? { currency: 'USD', taxRate: 0, enableTips: true },
        categories: req.body?.categories ?? [],
        enabled: req.body?.enabled !== undefined ? Boolean(req.body.enabled) : true,
        removed: false,
        createdById: adminId ?? null,
      },
    });
    return res.status(200).json({
      success: true,
      result: withMongoCompat(result),
      message: 'POS created successfully',
    });
  };

  methods.initializeSample = async (req: Request, res: Response) => {
    const { type = 'coffee_shop' } = req.body || {};
    const existingFirst = await prisma.pOS.findFirst({ where: { removed: false } });
    const posId = (req.params?.id ? String(req.params.id) : undefined) || req.body?.posId || existingFirst?.id;
    const adminId = getAdminId(req);

    try {
      const catalog = sampleCatalog(type);
      const posConfig = {
        currency: 'USD',
        taxRate: 8.5,
        serviceChargeRate: 0,
        receiptFooter:
          type === 'pizza'
            ? 'Thank you for choosing Pizza Palace!'
            : 'Thank you for visiting Coffee Corner!',
        enableTips: true,
        tipPercentages: [10, 15, 20],
        requireCustomer: false,
        printReceipt: true,
      };

      let pos;
      if (posId) {
        const found = await prisma.pOS.findFirst({ where: { id: posId, removed: false } });
        if (!found) {
          return res.status(404).json({ success: false, result: null, message: 'POS not found' });
        }
        pos = await prisma.pOS.update({
          where: { id: found.id },
          data: {
            name: found.name || (type === 'pizza' ? 'Pizza Palace POS' : 'Coffee Corner POS'),
            type,
            config: { ...(typeof found.config === 'object' && found.config ? found.config : {}), ...posConfig },
            categories: catalog.categories,
          },
        });
      } else {
        pos = await prisma.pOS.create({
          data: {
            name: type === 'pizza' ? 'Pizza Palace POS' : 'Coffee Corner POS',
            type,
            config: posConfig,
            categories: catalog.categories,
            createdById: adminId ?? null,
          },
        });
      }

      const categories: any[] = [];
      for (const cat of catalog.categories) {
        let category = await prisma.productCategory.findFirst({
          where: { name: cat.name, removed: false },
        });
        if (!category) {
          category = await prisma.productCategory.create({
            data: { name: cat.name, enabled: true, createdById: adminId ?? null },
          });
        }
        categories.push(category);
      }

      let productCount = 0;
      for (const p of catalog.products) {
        const category = categories[p.categoryIndex];
        const existingProduct = await prisma.product.findFirst({
          where: { sku: p.sku, removed: false },
        });
        const payload = {
          name: p.name,
          sku: p.sku,
          description: p.description,
          categoryId: category?.id ?? null,
          price: p.price,
          costPrice: p.costPrice,
          stockQuantity: p.stockQuantity,
          minStock: p.minStock,
          unit: p.unit,
          taxRate: 8.5,
          trackStock: p.trackStock,
          station: p.station,
          prepTime: p.prepTime,
          modifierGroups: modifierGroupsFor(type, category?.name || ''),
          createdById: adminId ?? null,
        };
        if (existingProduct) {
          await prisma.product.update({ where: { id: existingProduct.id }, data: payload });
        } else {
          await prisma.product.create({ data: payload });
        }
        productCount++;
      }

      const existingTables = await prisma.pOSTable.count({
        where: { posId: pos.id, removed: false },
      });
      if (existingTables === 0) {
        await prisma.pOSTable.createMany({
          data: Array.from({ length: 8 }).map((_, index) => ({
            posId: pos.id,
            name: `Table ${index + 1}`,
            number: String(index + 1),
            seats: index < 4 ? 2 : 4,
            section: index < 4 ? 'Main Floor' : 'Window',
            shape: index % 2 === 0 ? 'square' : 'round',
            x: (index % 4) * 140,
            y: Math.floor(index / 4) * 140,
            createdById: adminId ?? null,
          })),
        });
      }

      return res.status(200).json({
        success: true,
        result: {
          pos: withMongoCompat(pos),
          categories: withMongoCompat(categories),
          products: productCount,
        },
        message: `${type === 'pizza' ? 'Pizza Palace' : 'Coffee Corner'} POS initialized with sample data`,
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to initialize POS sample data',
      });
    }
  };

  methods.getMenu = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const pos = await prisma.pOS.findFirst({ where: { id, removed: false } });
    if (!pos) {
      return res.status(404).json({ success: false, result: null, message: 'POS not found' });
    }

    const posCategories = Array.isArray(pos.categories) ? (pos.categories as Array<any>) : [];
    const [categories, products, tables, openShift] = await Promise.all([
      prisma.productCategory.findMany({
        where: { removed: false, enabled: true },
        orderBy: { created: 'asc' },
      }),
      prisma.product.findMany({
        where: { removed: false, enabled: true },
        include: { category: { select: { id: true, name: true } } },
      }),
      prisma.pOSTable.findMany({
        where: { posId: id, removed: false },
        orderBy: { number: 'asc' },
      }),
      prisma.pOSShift.findFirst({
        where: { posId: id, status: 'open', removed: false },
      }),
    ]);

    const mapProduct = (p: (typeof products)[number]) => ({
      _id: p.id,
      id: p.id,
      name: p.name,
      description: p.description,
      price: getEffectivePrice(p),
      regularPrice: p.price,
      salePrice: p.salePrice ?? null,
      sku: p.sku,
      image: p.image || '',
      station: p.station || 'kitchen',
      prepTime: p.prepTime || 0,
      trackStock: p.trackStock,
      stockQuantity: p.stockQuantity,
      availableQuantity: (p.stockQuantity || 0) - (p.reservedQuantity || 0),
      minStock: p.minStock,
      allowBackorder: p.allowBackorder,
      modifierGroups: p.modifierGroups || [],
    });

    const categoryIds = new Set(categories.map((cat) => cat.id));
    const menu = categories
      .map((cat) => {
        const meta = posCategories.find((c) => c.name === cat.name);
        return {
          _id: cat.id,
          id: cat.id,
          name: cat.name,
          color: meta?.color || '#52008c',
          icon: meta?.icon || '📦',
          products: products.filter((p) => p.categoryId === cat.id).map(mapProduct),
        };
      })
      .filter((c) => c.products.length > 0);

    const uncategorized = products.filter((p) => !p.categoryId || !categoryIds.has(p.categoryId));
    if (uncategorized.length > 0) {
      menu.push({
        _id: '__uncategorized__',
        id: '__uncategorized__',
        name: 'Sin categoría',
        color: '#0052A5',
        icon: '📦',
        products: uncategorized.map(mapProduct),
      });
    }

    return res.status(200).json({
      success: true,
      result: {
        pos: withMongoCompat(pos),
        menu,
        tables: withMongoCompat(tables),
        openShift: withMongoCompat(openShift),
      },
      message: 'POS menu retrieved',
    });
  };

  const buildAndSaveOrder = async (req: Request, status: string) => {
    const id = String(req.params.id);
    const body = req.body || {};
    const adminId = getAdminId(req);
    if (!adminId) {
      const error: any = new Error('Unauthorized');
      error.status = 401;
      throw error;
    }

    const pos = await prisma.pOS.findFirst({ where: { id, removed: false } });
    if (!pos) {
      const error: any = new Error('POS not found');
      error.status = 404;
      throw error;
    }

    const items = await resolveOrderItems(body.items || []);
    if (items.length === 0) {
      const error: any = new Error('No items in order');
      error.status = 400;
      throw error;
    }

    const totals = summarizeItems(items, pos, {
      taxRate: body.taxRate,
      serviceChargeRate: body.serviceChargeRate,
      discount: body.discount,
      tip: body.tip,
    });

    const orderNumber = await nextNumber('last_pos_order_number', () =>
      Math.floor(Date.now() / 1000) % 100000
    );

    const openShift = await prisma.pOSShift.findFirst({
      where: { posId: id, status: 'open', removed: false },
    });

    const cfg = (pos.config || {}) as Record<string, any>;
    const order = await prisma.pOSOrder.create({
      data: {
        posId: id,
        orderNumber,
        orderType: body.orderType || 'dine_in',
        tableId: extractId(body.tableId),
        customer: {
          _id: extractId(body.customer) ?? undefined,
          name: body.customerName || '',
          phone: body.customerPhone || '',
        },
        ...totals,
        currency: cfg.currency || 'USD',
        status,
        kitchenStatus: status === 'preparing' ? 'in_progress' : 'pending',
        shiftId: openShift?.id ?? null,
        notes: body.notes || '',
        createdById: adminId,
        items: {
          create: items.map((item) => ({
            productId: item.productId,
            itemName: item.itemName,
            quantity: item.quantity,
            basePrice: item.basePrice,
            price: item.price,
            total: item.total,
            modifiers: item.modifiers,
            note: item.note,
            station: item.station,
            prepStatus: item.prepStatus,
          })),
        },
      },
      include: { table: true, items: true },
    });

    const tableId = extractId(body.tableId);
    if (tableId) {
      await prisma.pOSTable.update({
        where: { id: tableId },
        data: { status: 'occupied', currentOrderId: order.id },
      });
    }

    return order;
  };

  methods.holdOrder = async (req: Request, res: Response) => {
    try {
      const order = await buildAndSaveOrder(req, 'held');
      return res.status(200).json({
        success: true,
        result: withMongoCompat(order),
        message: 'Order held successfully',
      });
    } catch (error: unknown) {
      const err = error as { message?: string; status?: number };
      return res.status(err?.status || 500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to hold order',
      });
    }
  };

  methods.createKitchenOrder = async (req: Request, res: Response) => {
    try {
      const order = await buildAndSaveOrder(req, 'preparing');
      return res.status(200).json({
        success: true,
        result: withMongoCompat(order),
        message: 'Order sent to kitchen',
      });
    } catch (error: unknown) {
      const err = error as { message?: string; status?: number };
      return res.status(err?.status || 500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to create order',
      });
    }
  };

  methods.listOrders = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const { status, orderType, table, q, from, to, limit = '50' } = req.query as Record<
      string,
      string
    >;

    const where: Record<string, any> = { posId: id, removed: false };
    if (status && status !== 'all') {
      where.status = { in: String(status).split(',') };
    }
    if (orderType && orderType !== 'all') where.orderType = orderType;
    if (table) where.tableId = table;
    if (from || to) {
      where.created = {};
      if (from) where.created.gte = new Date(from);
      if (to) where.created.lte = new Date(to);
    }

    let orders = await prisma.pOSOrder.findMany({
      where,
      orderBy: { created: 'desc' },
      take: Math.min(Number(limit) || 50, 200),
      include: { table: true, items: true },
    });

    if (q) {
      const needle = q.toLowerCase();
      orders = orders.filter((o) => {
        const cust = (o.customer || {}) as Record<string, any>;
        return (
          String(cust.name || '').toLowerCase().includes(needle) ||
          String(cust.phone || '').toLowerCase().includes(needle) ||
          String(o.notes || '').toLowerCase().includes(needle)
        );
      });
    }

    return res.status(200).json({
      success: true,
      result: withMongoCompat(orders),
      message: 'Orders retrieved',
    });
  };

  methods.readOrder = async (req: Request, res: Response) => {
    const orderId = String(req.params.orderId);
    const order = await prisma.pOSOrder.findFirst({
      where: { id: orderId, removed: false },
      include: { table: true, items: true },
    });
    if (!order) {
      return res.status(404).json({ success: false, result: null, message: 'Order not found' });
    }
    return res.status(200).json({
      success: true,
      result: withMongoCompat(order),
      message: 'Order retrieved',
    });
  };

  methods.updateOrderStatus = async (req: Request, res: Response) => {
    const orderId = String(req.params.orderId);
    const { status, kitchenStatus } = req.body || {};

    const existing = await prisma.pOSOrder.findFirst({
      where: { id: orderId, removed: false },
    });
    if (!existing) {
      return res.status(404).json({ success: false, result: null, message: 'Order not found' });
    }

    const data: Record<string, any> = {};
    if (status) data.status = status;
    if (kitchenStatus) data.kitchenStatus = kitchenStatus;
    if (status === 'preparing') data.kitchenStatus = 'in_progress';
    if (status === 'ready') data.kitchenStatus = 'ready';
    if (status === 'served' || status === 'completed') data.kitchenStatus = 'served';

    const order = await prisma.pOSOrder.update({
      where: { id: orderId },
      data,
      include: { table: true, items: true },
    });

    if ((status === 'completed' || status === 'served') && order.tableId) {
      await prisma.pOSTable.update({
        where: { id: order.tableId },
        data: { status: 'cleaning', currentOrderId: null },
      });
    }

    return res.status(200).json({
      success: true,
      result: withMongoCompat(order),
      message: 'Order updated',
    });
  };

  methods.updateOrderItemStatus = async (req: Request, res: Response) => {
    const orderId = String(req.params.orderId); const itemId = String(req.params.itemId);
    const { prepStatus } = req.body || {};
    if (!['queued', 'preparing', 'ready', 'served'].includes(prepStatus)) {
      return res.status(400).json({ success: false, result: null, message: 'Invalid prep status' });
    }

    const order = await prisma.pOSOrder.findFirst({
      where: { id: orderId, removed: false },
      include: { items: true },
    });
    if (!order) {
      return res.status(404).json({ success: false, result: null, message: 'Order not found' });
    }

    const item = order.items.find((i) => i.id === itemId);
    if (!item) {
      return res.status(404).json({ success: false, result: null, message: 'Order item not found' });
    }

    await prisma.pOSOrderItem.update({
      where: { id: itemId },
      data: { prepStatus },
    });

    const updatedItems = await prisma.pOSOrderItem.findMany({ where: { posOrderId: orderId } });
    const statuses = updatedItems.map((i) => i.prepStatus);
    let nextKitchenStatus = order.kitchenStatus;
    if (statuses.every((s) => s === 'served')) nextKitchenStatus = 'served';
    else if (statuses.every((s) => s === 'ready' || s === 'served')) nextKitchenStatus = 'ready';
    else if (statuses.some((s) => ['preparing', 'ready', 'served'].includes(s)))
      nextKitchenStatus = 'in_progress';

    const updatedOrder = await prisma.pOSOrder.update({
      where: { id: orderId },
      data: { kitchenStatus: nextKitchenStatus },
      include: { table: true, items: true },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(updatedOrder),
      message: 'Item updated',
    });
  };

  methods.cancelOrder = async (req: Request, res: Response) => {
    const orderId = String(req.params.orderId);
    const existing = await prisma.pOSOrder.findFirst({ where: { id: orderId, removed: false } });
    if (!existing) {
      return res.status(404).json({ success: false, result: null, message: 'Order not found' });
    }

    const order = await prisma.pOSOrder.update({
      where: { id: orderId },
      data: { status: 'cancelled' },
      include: { table: true, items: true },
    });

    if (order.tableId) {
      await prisma.pOSTable.update({
        where: { id: order.tableId },
        data: { status: 'available', currentOrderId: null },
      });
    }

    return res.status(200).json({
      success: true,
      result: withMongoCompat(order),
      message: 'Order cancelled',
    });
  };

  methods.listTables = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const tables = await prisma.pOSTable.findMany({
      where: { posId: id, removed: false },
      orderBy: { number: 'asc' },
    });
    return res.status(200).json({
      success: true,
      result: withMongoCompat(tables),
      message: 'Tables retrieved',
    });
  };

  methods.createTable = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const adminId = getAdminId(req);
    const { name, number, seats, section, shape } = req.body || {};
    if (!name) {
      return res.status(400).json({ success: false, result: null, message: 'Table name is required' });
    }
    const table = await prisma.pOSTable.create({
      data: {
        posId: id,
        name,
        number: number ?? null,
        seats: Number(seats) || 2,
        section: section || 'Main Floor',
        shape: shape || 'square',
        createdById: adminId ?? null,
      },
    });
    return res.status(200).json({
      success: true,
      result: withMongoCompat(table),
      message: 'Table created',
    });
  };

  methods.updateTable = async (req: Request, res: Response) => {
    const tableId = String(req.params.tableId);
    const existing = await prisma.pOSTable.findFirst({ where: { id: tableId, removed: false } });
    if (!existing) {
      return res.status(404).json({ success: false, result: null, message: 'Table not found' });
    }

    const allowed = ['name', 'number', 'seats', 'section', 'status', 'shape', 'x', 'y', 'enabled'];
    const data: Record<string, any> = {};
    for (const key of allowed) {
      if (req.body && req.body[key] !== undefined) data[key] = req.body[key];
    }
    if (req.body?.currentOrder !== undefined) {
      data.currentOrderId = extractId(req.body.currentOrder);
    }
    if (data.status === 'available') {
      data.currentOrderId = null;
    }

    const table = await prisma.pOSTable.update({ where: { id: tableId }, data });
    return res.status(200).json({
      success: true,
      result: withMongoCompat(table),
      message: 'Table updated',
    });
  };

  methods.deleteTable = async (req: Request, res: Response) => {
    const tableId = String(req.params.tableId);
    const existing = await prisma.pOSTable.findFirst({ where: { id: tableId, removed: false } });
    if (!existing) {
      return res.status(404).json({ success: false, result: null, message: 'Table not found' });
    }
    const table = await prisma.pOSTable.update({
      where: { id: tableId },
      data: { removed: true },
    });
    return res.status(200).json({
      success: true,
      result: withMongoCompat(table),
      message: 'Table removed',
    });
  };

  methods.getKdsOrders = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const { station } = req.query as Record<string, string>;

    const orders = await prisma.pOSOrder.findMany({
      where: {
        posId: id,
        removed: false,
        status: { in: ['preparing', 'ready', 'open', 'served'] },
        kitchenStatus: { in: ['pending', 'in_progress', 'ready'] },
      },
      orderBy: { created: 'asc' },
      take: 100,
      include: { table: true, items: true },
    });

    const filtered =
      station && station !== 'all'
        ? orders
            .map((order) => ({
              ...order,
              items: order.items.filter((item) => item.station === station),
            }))
            .filter((order) => order.items.length > 0)
        : orders;

    return res.status(200).json({
      success: true,
      result: withMongoCompat(filtered),
      message: 'Kitchen orders retrieved',
    });
  };

  methods.listShifts = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const shifts = await prisma.pOSShift.findMany({
      where: { posId: id, removed: false },
      orderBy: { openedAt: 'desc' },
      take: 50,
      include: {
        openedBy: { select: { id: true, name: true } },
        closedBy: { select: { id: true, name: true } },
      },
    });
    return res.status(200).json({
      success: true,
      result: withMongoCompat(shifts),
      message: 'Shifts retrieved',
    });
  };

  methods.openShift = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const adminId = getAdminId(req);
    const { openingFloat = 0, notes = '' } = req.body || {};

    const existing = await prisma.pOSShift.findFirst({
      where: { posId: id, status: 'open', removed: false },
    });
    if (existing) {
      return res.status(200).json({
        success: true,
        result: withMongoCompat(existing),
        message: 'A shift is already open',
      });
    }

    const shift = await prisma.pOSShift.create({
      data: {
        posId: id,
        status: 'open',
        openedById: adminId ?? null,
        openedAt: new Date(),
        openingFloat: Number(openingFloat) || 0,
        expectedCash: Number(openingFloat) || 0,
        notes,
        createdById: adminId ?? null,
      },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(shift),
      message: 'Shift opened',
    });
  };

  methods.closeShift = async (req: Request, res: Response) => {
    const shiftId = String(req.params.shiftId);
    const adminId = getAdminId(req);
    const { closingCash = 0, notes } = req.body || {};

    const shift = await prisma.pOSShift.findFirst({
      where: { id: shiftId, removed: false, status: 'open' },
    });
    if (!shift) {
      return res.status(404).json({ success: false, result: null, message: 'Open shift not found' });
    }

    const orders = await prisma.pOSOrder.findMany({
      where: { shiftId: shift.id, removed: false, paymentStatus: 'paid', status: 'completed' },
    });

    let cashSales = 0;
    let cardSales = 0;
    let mobileSales = 0;
    let otherSales = 0;
    let tips = 0;
    let discounts = 0;
    let totalSales = 0;

    for (const order of orders) {
      tips = calculate.add(tips, order.tip || 0);
      discounts = calculate.add(discounts, order.discount || 0);
      totalSales = calculate.add(totalSales, order.total || 0);
      const payments = Array.isArray(order.payments) ? (order.payments as Array<any>) : [];
      for (const payment of payments) {
        const amount = Number(payment.amount) || 0;
        if (payment.method === 'cash') cashSales = calculate.add(cashSales, amount);
        else if (payment.method === 'card') cardSales = calculate.add(cardSales, amount);
        else if (payment.method === 'mobile') mobileSales = calculate.add(mobileSales, amount);
        else otherSales = calculate.add(otherSales, amount);
      }
    }

    const expectedCash = round2(calculate.add(shift.openingFloat || 0, cashSales));
    const updatedShift = await prisma.pOSShift.update({
      where: { id: shift.id },
      data: {
        status: 'closed',
        closedById: adminId ?? null,
        closedAt: new Date(),
        closingCash: Number(closingCash) || 0,
        expectedCash,
        difference: round2(calculate.sub(Number(closingCash) || 0, expectedCash)),
        totalSales: round2(totalSales),
        cashSales: round2(cashSales),
        cardSales: round2(cardSales),
        mobileSales: round2(mobileSales),
        otherSales: round2(otherSales),
        tips: round2(tips),
        discounts: round2(discounts),
        orders: orders.length,
        notes: notes !== undefined ? notes : shift.notes,
      },
    });

    return res.status(200).json({
      success: true,
      result: withMongoCompat(updatedShift),
      message: 'Shift closed',
    });
  };

  methods.getShiftReport = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const open = await prisma.pOSShift.findFirst({
      where: { posId: id, status: 'open', removed: false },
    });

    const live = {
      orders: 0,
      totalSales: 0,
      cashSales: 0,
      cardSales: 0,
      mobileSales: 0,
      tips: 0,
      discounts: 0,
    };

    if (open) {
      const orders = await prisma.pOSOrder.findMany({
        where: { shiftId: open.id, removed: false, paymentStatus: 'paid', status: 'completed' },
      });
      for (const order of orders) {
        live.orders += 1;
        live.totalSales = calculate.add(live.totalSales, order.total || 0);
        live.tips = calculate.add(live.tips, order.tip || 0);
        live.discounts = calculate.add(live.discounts, order.discount || 0);
        const payments = Array.isArray(order.payments) ? (order.payments as Array<any>) : [];
        for (const payment of payments) {
          const amount = Number(payment.amount) || 0;
          if (payment.method === 'cash') live.cashSales = calculate.add(live.cashSales, amount);
          else if (payment.method === 'card') live.cardSales = calculate.add(live.cardSales, amount);
          else if (payment.method === 'mobile') live.mobileSales = calculate.add(live.mobileSales, amount);
        }
      }
    }

    return res.status(200).json({
      success: true,
      result: { openShift: withMongoCompat(open), live },
      message: 'Shift report',
    });
  };

  methods.lookupCustomer = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const { q } = req.query as Record<string, string>;
    if (!q) {
      return res.status(200).json({
        success: true,
        result: { loyalty: null, client: null, recentOrders: [] },
        message: 'No query',
      });
    }

    const [loyalty, client] = await Promise.all([
      prisma.pOSLoyalty.findFirst({
        where: {
          posId: id,
          removed: false,
          OR: [
            { phone: { contains: q, mode: 'insensitive' } },
            { name: { contains: q, mode: 'insensitive' } },
          ],
        },
      }),
      prisma.client.findFirst({
        where: {
          removed: false,
          OR: [
            { phone: { contains: q, mode: 'insensitive' } },
            { name: { contains: q, mode: 'insensitive' } },
            { email: { contains: q, mode: 'insensitive' } },
          ],
        },
      }),
    ]);

    let recentOrders: any[] = [];
    const phone = loyalty?.phone || client?.phone;
    if (phone) {
      const completed = await prisma.pOSOrder.findMany({
        where: { posId: id, removed: false, status: 'completed' },
        orderBy: { created: 'desc' },
        take: 30,
        include: { items: true },
      });
      recentOrders = completed
        .filter((o) => ((o.customer || {}) as Record<string, any>).phone === phone)
        .slice(0, 5);
    }

    return res.status(200).json({
      success: true,
      result: {
        loyalty: withMongoCompat(loyalty),
        client: withMongoCompat(client),
        recentOrders: withMongoCompat(recentOrders),
      },
      message: 'Customer lookup',
    });
  };

  methods.processSale = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const body = req.body || {};
    const adminId = getAdminId(req);
    if (!adminId) {
      return res.status(401).json({ success: false, result: null, message: 'Unauthorized' });
    }

    const pos = await prisma.pOS.findFirst({ where: { id, removed: false } });
    if (!pos) {
      return res.status(404).json({ success: false, result: null, message: 'POS not found' });
    }

    try {
      let existingOrder: any = null;
      let items: any[] = [];
      let orderType = body.orderType || 'dine_in';
      let tableId = extractId(body.tableId);
      let customerName = body.customerName || 'Guest';
      let customerPhone = body.customerPhone || '';
      let customerId = body.customer;
      let notes = body.notes || '';

      if (body.orderId) {
        existingOrder = await prisma.pOSOrder.findFirst({
          where: { id: body.orderId, posId: id, removed: false },
          include: { items: true },
        });
        if (!existingOrder) {
          return res.status(404).json({ success: false, result: null, message: 'Order not found' });
        }
        items = existingOrder.items.map((item: any) => ({
          productId: item.productId,
          itemName: item.itemName,
          quantity: item.quantity,
          basePrice: item.basePrice,
          price: item.price,
          total: item.total,
          modifiers: item.modifiers || [],
          note: item.note || '',
          station: item.station || 'kitchen',
          prepStatus: item.prepStatus || 'served',
        }));
        orderType = existingOrder.orderType || orderType;
        tableId = existingOrder.tableId || tableId;
        const cust = (existingOrder.customer || {}) as Record<string, any>;
        customerName = cust.name || customerName;
        customerPhone = cust.phone || customerPhone;
        customerId = cust._id || cust.id || customerId;
        notes = existingOrder.notes || notes;
      } else {
        items = await resolveOrderItems(body.items || []);
      }

      if (items.length === 0) {
        return res.status(400).json({ success: false, result: null, message: 'No items in order' });
      }

      const totals = summarizeItems(items, pos, {
        taxRate: body.taxRate,
        serviceChargeRate: body.serviceChargeRate,
        discount: body.discount,
        tip: body.tip,
      });

      const paymentInput: { method?: string; amount?: number; ref?: string }[] =
        Array.isArray(body.payments) && body.payments.length > 0
          ? body.payments
          : [{ method: body.paymentMethod || 'cash', amount: totals.total, ref: '' }];

      const payments = paymentInput.map((p) => ({
        method: ['cash', 'card', 'mobile', 'other'].includes(String(p.method))
          ? String(p.method)
          : 'cash',
        amount: round2(Number(p.amount) || 0),
        ref: p.ref || '',
      }));
      const paidTotal = round2(payments.reduce((sum, p) => calculate.add(sum, p.amount), 0));
      const paymentStatus: 'paid' | 'partially' | 'unpaid' =
        paidTotal >= totals.total - 0.005 ? 'paid' : paidTotal > 0 ? 'partially' : 'unpaid';

      const cashTendered = Number(body.cashTendered) || 0;
      const cashPaid = payments
        .filter((p) => p.method === 'cash')
        .reduce((s, p) => calculate.add(s, p.amount), 0);
      const change = cashTendered > cashPaid ? round2(calculate.sub(cashTendered, cashPaid)) : 0;

      // Validate stock
      for (const item of items) {
        if (!item.productId) continue;
        const product = await prisma.product.findFirst({
          where: { id: item.productId, removed: false },
        });
        if (!product) throw new Error(`Product not found: ${item.itemName}`);
        if (product.trackStock && !product.allowBackorder) {
          const available = (product.stockQuantity || 0) - (product.reservedQuantity || 0);
          if (available < item.quantity) {
            throw new Error(`Insufficient stock for "${product.name}". Available: ${available}`);
          }
        }
      }

      const client = await resolveClient({ customer: customerId, customerName, customerPhone, adminId });
      const invoiceNumber = await nextNumber('last_invoice_number', () => Date.now() % 1000000);
      const currentYear = new Date().getFullYear();
      const cfg = (pos.config || {}) as Record<string, any>;
      const currency = cfg.currency || 'USD';

      const invoice = await prisma.invoice.create({
        data: {
          createdById: adminId,
          date: new Date(),
          expiredDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
          clientId: client?.id ?? null,
          isGuest: !client,
          taxRate: totals.taxRate,
          subTotal: totals.subTotal,
          taxTotal: totals.taxTotal,
          total: totals.total,
          credit: paidTotal,
          paymentStatus,
          currency,
          discount: totals.discount,
          status: 'sent',
          notes: `POS Sale (${orderType})${notes ? `: ${notes}` : ''}${totals.tip > 0 ? ` (Tip: ${totals.tip})` : ''}`,
          number: invoiceNumber,
          year: currentYear,
          items: {
            create: items.map((item) => {
              const modifierText = (item.modifiers || [])
                .map((m: any) => `${m.group}: ${m.option}`)
                .join(', ');
              const description = [modifierText, item.note].filter(Boolean).join(' • ');
              return {
                productId: item.productId,
                productSnapshot: { name: item.itemName, price: item.price },
                itemName: modifierText ? `${item.itemName} (${modifierText})` : item.itemName,
                description,
                quantity: item.quantity,
                price: item.price,
                total: item.total,
              };
            }),
          },
        },
        include: { client: true, items: true },
      });

      const deducted: { productId: string; quantity: number }[] = [];
      try {
        for (const item of items) {
          if (!item.productId) continue;
          await stockService.deductStock({
            productId: item.productId,
            quantity: item.quantity,
            reference: invoice.id,
            referenceModel: 'Invoice',
            notes: `POS Sale - ${pos.name}`,
            createdBy: adminId,
          });
          deducted.push({ productId: item.productId, quantity: item.quantity });
        }
      } catch (stockError) {
        for (const d of deducted) {
          await stockService.restoreStock({
            productId: d.productId,
            quantity: d.quantity,
            reference: invoice.id,
            referenceModel: 'Invoice',
            notes: 'POS sale rollback',
            createdBy: adminId,
          });
        }
        await prisma.invoice.update({ where: { id: invoice.id }, data: { removed: true } });
        throw stockError;
      }

      let paymentNumber = await nextNumber('last_payment_number', () => Date.now() % 1000000);
      for (const line of payments) {
        if (line.amount <= 0) continue;
        await prisma.payment.create({
          data: {
            createdById: adminId,
            number: paymentNumber++,
            clientId: client?.id ?? null,
            isGuest: !client,
            invoiceId: invoice.id,
            date: new Date(),
            amount: line.amount,
            currency,
            ref: line.ref || '',
            description: `POS ${line.method} payment`,
          },
        });
      }

      const openShift = await prisma.pOSShift.findFirst({
        where: { posId: id, status: 'open', removed: false },
      });

      let order;
      if (!existingOrder) {
        const orderNumber = await nextNumber('last_pos_order_number', () =>
          Math.floor(Date.now() / 1000) % 100000
        );
        order = await prisma.pOSOrder.create({
          data: {
            posId: id,
            orderNumber,
            orderType,
            tableId,
            customer: {
              _id: client?.id,
              name: customerName || client?.name || 'Guest',
              phone: customerPhone || client?.phone || '',
            },
            ...totals,
            currency,
            status: 'completed',
            kitchenStatus: 'served',
            payments,
            paidTotal,
            paymentStatus,
            invoiceId: invoice.id,
            shiftId: openShift?.id ?? null,
            notes,
            createdById: adminId,
            items: {
              create: items.map((item) => ({
                productId: item.productId,
                itemName: item.itemName,
                quantity: item.quantity,
                basePrice: item.basePrice,
                price: item.price,
                total: item.total,
                modifiers: item.modifiers,
                note: item.note,
                station: item.station,
                prepStatus: 'served',
              })),
            },
          },
          include: { table: true, items: true },
        });
      } else {
        order = await prisma.pOSOrder.update({
          where: { id: existingOrder.id },
          data: {
            status: 'completed',
            kitchenStatus: 'served',
            payments,
            paidTotal,
            paymentStatus,
            invoiceId: invoice.id,
            ...totals,
            currency,
          },
          include: { table: true, items: true },
        });
      }

      if (tableId) {
        await prisma.pOSTable.update({
          where: { id: tableId },
          data: { status: 'cleaning', currentOrderId: null },
        });
      }

      let loyalty: any = null;
      if (customerPhone) {
        const foundLoyalty = await prisma.pOSLoyalty.findFirst({
          where: { posId: id, removed: false, phone: customerPhone },
        });
        const favs = new Set<string>(foundLoyalty?.favoriteItems || []);
        for (const item of items) {
          if (item.itemName && favs.size < 12) favs.add(item.itemName);
        }
        const threshold = foundLoyalty?.rewardThreshold || 9;
        let nextStamps = (foundLoyalty?.stamps || 0) + 1;
        let rewardsAvailable = foundLoyalty?.rewardsAvailable || 0;
        let totalRewards = foundLoyalty?.totalRewards || 0;
        if (nextStamps >= threshold) {
          nextStamps -= threshold;
          rewardsAvailable += 1;
          totalRewards += 1;
        }

        if (foundLoyalty) {
          loyalty = await prisma.pOSLoyalty.update({
            where: { id: foundLoyalty.id },
            data: {
              name: customerName || foundLoyalty.name,
              stamps: nextStamps,
              rewardsAvailable,
              totalRewards,
              totalOrders: (foundLoyalty.totalOrders || 0) + 1,
              totalSpent: round2(calculate.add(foundLoyalty.totalSpent || 0, totals.total)),
              lastOrderAt: new Date(),
              favoriteItems: [...favs],
            },
          });
        } else {
          loyalty = await prisma.pOSLoyalty.create({
            data: {
              posId: id,
              name: customerName || 'POS Customer',
              phone: customerPhone,
              stamps: nextStamps,
              rewardsAvailable,
              totalRewards,
              totalOrders: 1,
              totalSpent: round2(totals.total),
              lastOrderAt: new Date(),
              favoriteItems: [...favs],
              createdById: adminId,
            },
          });
        }
      }

      return res.status(200).json({
        success: true,
        result: {
          invoice: withMongoCompat(invoice),
          order: withMongoCompat(order),
          change,
          paidTotal,
          paymentStatus,
          loyalty: withMongoCompat(loyalty),
        },
        message: 'Sale processed successfully',
      });
    } catch (error: unknown) {
      const err = error as { message?: string; status?: number };
      return res.status(err?.status || 500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to process sale',
      });
    }
  };

  methods.getAnalytics = async (req: Request, res: Response) => {
    const id = String(req.params.id);
    const { from, to } = req.query as Record<string, string>;

    const where: Record<string, any> = {
      posId: id,
      removed: false,
      status: 'completed',
    };
    if (from || to) {
      where.created = {};
      if (from) where.created.gte = new Date(from);
      if (to) where.created.lte = new Date(to);
    }

    const orders = await prisma.pOSOrder.findMany({
      where,
      include: { items: true },
    });

    let totalSales = 0;
    let totalTips = 0;
    let totalDiscounts = 0;
    const byPayment: Record<string, number> = { cash: 0, card: 0, mobile: 0, other: 0 };
    const byOrderType: Record<string, number> = { dine_in: 0, takeaway: 0, delivery: 0 };
    const byHour: Record<string, number> = {};
    const itemCounts: Record<string, { name: string; quantity: number; revenue: number }> = {};

    for (const order of orders) {
      totalSales = calculate.add(totalSales, order.total || 0);
      totalTips = calculate.add(totalTips, order.tip || 0);
      totalDiscounts = calculate.add(totalDiscounts, order.discount || 0);
      byOrderType[order.orderType || 'dine_in'] =
        (byOrderType[order.orderType || 'dine_in'] || 0) + 1;
      const hour = order.created ? new Date(order.created).getHours() : 0;
      byHour[String(hour)] = (byHour[String(hour)] || 0) + 1;

      const payments = Array.isArray(order.payments) ? (order.payments as Array<any>) : [];
      for (const payment of payments) {
        const key = payment.method || 'other';
        byPayment[key] = calculate.add(byPayment[key] || 0, payment.amount || 0);
      }
      for (const item of order.items) {
        const key = item.itemName || 'Item';
        if (!itemCounts[key]) itemCounts[key] = { name: key, quantity: 0, revenue: 0 };
        itemCounts[key].quantity += item.quantity || 0;
        itemCounts[key].revenue = calculate.add(itemCounts[key].revenue, item.total || 0);
      }
    }

    const topItems = Object.values(itemCounts)
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 10);

    const hourly = Array.from({ length: 24 }).map((_, hour) => ({
      hour,
      orders: byHour[String(hour)] || 0,
    }));

    return res.status(200).json({
      success: true,
      result: {
        orderCount: orders.length,
        totalSales: round2(totalSales),
        totalTips: round2(totalTips),
        totalDiscounts: round2(totalDiscounts),
        averageTicket: orders.length ? round2(calculate.divide(totalSales, orders.length)) : 0,
        byPayment,
        byOrderType,
        hourly,
        topItems,
      },
      message: 'POS analytics',
    });
  };

  return methods;
}

module.exports = modelController();
export {};
