import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const EXCLUDED_INVOICE_STATUSES = ['draft', 'cancelled', 'refunded'];

const dashboardController = {
  getOverview: async (_req: Request, res: Response) => {
    try {
      const now = new Date();
      const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
      const startOfWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const startOfYear = new Date(now.getFullYear(), 0, 1);

      const [
        thisMonthInvoices,
        lastMonthInvoices,
        thisWeekInvoices,
        thisYearInvoices,
        outstandingInvoices,
        products,
        totalCustomers,
        newCustomersThisMonth,
        totalSalesOrders,
        pendingSalesOrders,
        totalQuotes,
        pendingQuotes,
        recentInvoices,
        recentPayments,
      ] = await Promise.all([
        prisma.invoice.aggregate({
          where: {
            removed: false,
            created: { gte: startOfMonth },
            status: { notIn: EXCLUDED_INVOICE_STATUSES },
          },
          _sum: { total: true },
          _count: { _all: true },
        }),
        prisma.invoice.aggregate({
          where: {
            removed: false,
            created: { gte: startOfLastMonth, lte: endOfLastMonth },
            status: { notIn: EXCLUDED_INVOICE_STATUSES },
          },
          _sum: { total: true },
          _count: { _all: true },
        }),
        prisma.invoice.aggregate({
          where: {
            removed: false,
            created: { gte: startOfWeek },
            status: { notIn: EXCLUDED_INVOICE_STATUSES },
          },
          _sum: { total: true },
          _count: { _all: true },
        }),
        prisma.invoice.aggregate({
          where: {
            removed: false,
            created: { gte: startOfYear },
            status: { notIn: EXCLUDED_INVOICE_STATUSES },
          },
          _sum: { total: true },
          _count: { _all: true },
        }),
        prisma.invoice.findMany({
          where: {
            removed: false,
            paymentStatus: { in: ['unpaid', 'partially'] },
          },
          select: { total: true, credit: true, expiredDate: true },
        }),
        prisma.product.findMany({
          where: { removed: false, enabled: true },
          select: {
            stockQuantity: true,
            reservedQuantity: true,
            minStock: true,
            trackStock: true,
          },
        }),
        prisma.client.count({ where: { removed: false } }),
        prisma.client.count({ where: { removed: false, created: { gte: startOfMonth } } }),
        prisma.salesOrder.count({ where: { removed: false } }),
        prisma.salesOrder.count({
          where: { removed: false, status: { in: ['draft', 'pending'] } },
        }),
        prisma.quote.count({ where: { removed: false } }),
        prisma.quote.count({
          where: { removed: false, status: { in: ['draft', 'pending', 'sent'] } },
        }),
        prisma.invoice.findMany({
          where: { removed: false },
          orderBy: { created: 'desc' },
          take: 5,
          select: {
            id: true,
            number: true,
            total: true,
            paymentStatus: true,
            status: true,
            created: true,
            client: { select: { id: true, name: true } },
          },
        }),
        prisma.payment.findMany({
          where: { removed: false },
          orderBy: { created: 'desc' },
          take: 5,
          select: {
            id: true,
            number: true,
            amount: true,
            ref: true,
            created: true,
            client: { select: { id: true, name: true } },
          },
        }),
      ]);

      let outstandingAmount = 0;
      let overdueAmount = 0;
      let overdueCount = 0;
      for (const inv of outstandingInvoices) {
        const balance = Number(inv.total || 0) - Number(inv.credit || 0);
        outstandingAmount += balance;
        if (inv.expiredDate < now) {
          overdueAmount += balance;
          overdueCount++;
        }
      }

      let lowStockProducts = 0;
      let outOfStockProducts = 0;
      for (const p of products) {
        if (!p.trackStock) continue;
        const available = Number(p.stockQuantity || 0) - Number(p.reservedQuantity || 0);
        if (available <= Number(p.minStock || 0)) lowStockProducts++;
        if (available === 0) outOfStockProducts++;
      }

      const currentMonthRevenue = thisMonthInvoices._sum.total || 0;
      const lastMonthRevenue = lastMonthInvoices._sum.total || 0;
      const revenueChange =
        lastMonthRevenue > 0
          ? (((currentMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100).toFixed(1)
          : currentMonthRevenue > 0
          ? 100
          : 0;

      return res.status(200).json({
        success: true,
        result: {
          revenue: {
            thisMonth: currentMonthRevenue,
            lastMonth: lastMonthRevenue,
            thisWeek: thisWeekInvoices._sum.total || 0,
            thisYear: thisYearInvoices._sum.total || 0,
            changePercent: Number(revenueChange),
          },
          invoices: {
            thisMonth: thisMonthInvoices._count._all || 0,
            thisWeek: thisWeekInvoices._count._all || 0,
          },
          outstanding: {
            amount: outstandingAmount,
            count: outstandingInvoices.length,
          },
          overdue: {
            amount: overdueAmount,
            count: overdueCount,
          },
          products: {
            total: products.length,
            lowStock: lowStockProducts,
            outOfStock: outOfStockProducts,
          },
          customers: {
            total: totalCustomers,
            newThisMonth: newCustomersThisMonth,
          },
          salesOrders: {
            total: totalSalesOrders,
            pending: pendingSalesOrders,
          },
          quotes: {
            total: totalQuotes,
            pending: pendingQuotes,
          },
          recentActivity: {
            invoices: withMongoCompat(recentInvoices),
            payments: withMongoCompat(recentPayments),
          },
        },
        message: 'Dashboard overview retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get dashboard overview',
      });
    }
  },

  getRevenueChart: async (_req: Request, res: Response) => {
    try {
      const now = new Date();
      const labels: string[] = [];
      const data: number[] = [];

      for (let i = 11; i >= 0; i--) {
        const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        labels.push(start.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }));

        const agg = await prisma.invoice.aggregate({
          where: {
            removed: false,
            created: { gte: start, lt: end },
            status: { notIn: EXCLUDED_INVOICE_STATUSES },
          },
          _sum: { total: true },
        });
        data.push(agg._sum.total || 0);
      }

      return res.status(200).json({
        success: true,
        result: { labels, data },
        message: 'Revenue chart data retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get revenue chart',
      });
    }
  },

  getTopProducts: async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 10;
      const days = parseInt(req.query.days as string, 10) || 30;
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const items = await prisma.invoiceItem.findMany({
        where: {
          productId: { not: null },
          invoice: {
            removed: false,
            created: { gte: startDate },
            status: { notIn: EXCLUDED_INVOICE_STATUSES },
          },
        },
        include: { product: true },
      });

      const grouped = new Map<
        string,
        {
          _id: string;
          name: string;
          totalQuantity: number;
          totalRevenue: number;
          orderCount: number;
          sku?: string | null;
          stockQuantity?: number;
          availableQuantity?: number;
        }
      >();

      for (const item of items) {
        if (!item.productId) continue;
        const curr = grouped.get(item.productId) || {
          _id: item.productId,
          name: item.itemName,
          totalQuantity: 0,
          totalRevenue: 0,
          orderCount: 0,
          sku: item.product?.sku ?? null,
          stockQuantity: item.product?.stockQuantity ?? 0,
          availableQuantity:
            (item.product?.stockQuantity ?? 0) - (item.product?.reservedQuantity ?? 0),
        };
        curr.totalQuantity += Number(item.quantity || 0);
        curr.totalRevenue += Number(item.total || 0);
        curr.orderCount += 1;
        grouped.set(item.productId, curr);
      }

      const topProducts = [...grouped.values()]
        .sort((a, b) => b.totalQuantity - a.totalQuantity)
        .slice(0, limit);

      return res.status(200).json({
        success: true,
        result: topProducts,
        message: 'Top products retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get top products',
      });
    }
  },

  getLowStockAlerts: async (_req: Request, res: Response) => {
    try {
      const products = await prisma.product.findMany({
        where: { removed: false, enabled: true, trackStock: true },
        include: { category: { select: { name: true } } },
      });

      const lowStock = products
        .map((p) => {
          const availableQuantity = Number(p.stockQuantity || 0) - Number(p.reservedQuantity || 0);
          return {
            _id: p.id,
            id: p.id,
            name: p.name,
            sku: p.sku,
            stockQuantity: p.stockQuantity,
            reservedQuantity: p.reservedQuantity,
            availableQuantity,
            minStock: p.minStock,
            unit: p.unit,
            price: p.price,
            costPrice: p.costPrice,
            category: p.category?.name ?? null,
          };
        })
        .filter((p) => p.availableQuantity <= Number(p.minStock || 0))
        .sort((a, b) => a.availableQuantity - b.availableQuantity);

      const outOfStock = lowStock.filter((p) => p.availableQuantity === 0);
      const critical = lowStock.filter(
        (p) => p.availableQuantity > 0 && p.availableQuantity <= Number(p.minStock || 0) * 0.5
      );
      const warning = lowStock.filter(
        (p) =>
          p.availableQuantity > Number(p.minStock || 0) * 0.5 &&
          p.availableQuantity <= Number(p.minStock || 0)
      );

      return res.status(200).json({
        success: true,
        result: {
          summary: {
            total: lowStock.length,
            outOfStock: outOfStock.length,
            critical: critical.length,
            warning: warning.length,
          },
          outOfStock,
          critical,
          warning,
        },
        message: 'Low stock alerts retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get low stock alerts',
      });
    }
  },

  getInventoryValuation: async (_req: Request, res: Response) => {
    try {
      const products = await prisma.product.findMany({
        where: { removed: false, enabled: true, trackStock: true },
        include: { category: { select: { name: true } } },
      });

      let totalCostValue = 0;
      let totalRetailValue = 0;
      const byCategory: Record<string, { costValue: number; retailValue: number; count: number }> =
        {};

      const mapped = products.map((p) => {
        const costValue = Number(p.stockQuantity || 0) * Number(p.costPrice || 0);
        const retailValue = Number(p.stockQuantity || 0) * Number(p.price || 0);
        totalCostValue += costValue;
        totalRetailValue += retailValue;

        const catName = p.category?.name || 'Uncategorized';
        if (!byCategory[catName]) {
          byCategory[catName] = { costValue: 0, retailValue: 0, count: 0 };
        }
        byCategory[catName].costValue += costValue;
        byCategory[catName].retailValue += retailValue;
        byCategory[catName].count += 1;

        return {
          _id: p.id,
          id: p.id,
          name: p.name,
          sku: p.sku,
          stockQuantity: p.stockQuantity,
          costPrice: p.costPrice,
          price: p.price,
          costValue,
          retailValue,
          category: catName,
        };
      });

      return res.status(200).json({
        success: true,
        result: {
          summary: {
            totalProducts: products.length,
            totalCostValue,
            totalRetailValue,
            potentialProfit: totalRetailValue - totalCostValue,
            marginPercent:
              totalRetailValue > 0
                ? (((totalRetailValue - totalCostValue) / totalRetailValue) * 100).toFixed(1)
                : 0,
          },
          byCategory,
          products: mapped,
        },
        message: 'Inventory valuation retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get inventory valuation',
      });
    }
  },

  getPaymentBreakdown: async (req: Request, res: Response) => {
    try {
      const days = parseInt(req.query.days as string, 10) || 30;
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const payments = await prisma.payment.findMany({
        where: { removed: false, created: { gte: startDate } },
        select: { amount: true, ref: true, description: true },
      });

      const grouped = new Map<string, { total: number; count: number }>();
      let grandTotal = 0;

      for (const p of payments) {
        const key = p.ref || 'Unknown';
        const curr = grouped.get(key) || { total: 0, count: 0 };
        curr.total += Number(p.amount || 0);
        curr.count += 1;
        grandTotal += Number(p.amount || 0);
        grouped.set(key, curr);
      }

      const breakdown = [...grouped.entries()]
        .map(([method, stats]) => ({
          method,
          amount: stats.total,
          count: stats.count,
          percentage: grandTotal > 0 ? ((stats.total / grandTotal) * 100).toFixed(1) : 0,
        }))
        .sort((a, b) => b.amount - a.amount);

      return res.status(200).json({
        success: true,
        result: {
          total: grandTotal,
          breakdown,
        },
        message: 'Payment breakdown retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get payment breakdown',
      });
    }
  },

  getTopCustomers: async (req: Request, res: Response) => {
    try {
      const limit = parseInt(req.query.limit as string, 10) || 10;
      const days = parseInt(req.query.days as string, 10) || 365;
      const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

      const invoices = await prisma.invoice.findMany({
        where: {
          removed: false,
          created: { gte: startDate },
          status: { notIn: EXCLUDED_INVOICE_STATUSES },
          clientId: { not: null },
        },
        include: { client: { select: { name: true, email: true, phone: true } } },
      });

      const grouped = new Map<
        string,
        {
          _id: string;
          name?: string | null;
          email?: string | null;
          phone?: string | null;
          totalSpent: number;
          orderCount: number;
          lastOrder: Date;
        }
      >();

      for (const inv of invoices) {
        if (!inv.clientId) continue;
        const curr = grouped.get(inv.clientId) || {
          _id: inv.clientId,
          name: inv.client?.name ?? null,
          email: inv.client?.email ?? null,
          phone: inv.client?.phone ?? null,
          totalSpent: 0,
          orderCount: 0,
          lastOrder: inv.created,
        };
        curr.totalSpent += Number(inv.total || 0);
        curr.orderCount += 1;
        if (inv.created > curr.lastOrder) curr.lastOrder = inv.created;
        grouped.set(inv.clientId, curr);
      }

      const topCustomers = [...grouped.values()]
        .sort((a, b) => b.totalSpent - a.totalSpent)
        .slice(0, limit);

      return res.status(200).json({
        success: true,
        result: topCustomers,
        message: 'Top customers retrieved',
      });
    } catch (error: unknown) {
      const err = error as { message?: string };
      return res.status(500).json({
        success: false,
        result: null,
        message: err?.message || 'Failed to get top customers',
      });
    }
  },
};

module.exports = dashboardController;
export {};
