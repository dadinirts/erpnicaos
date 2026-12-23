import type { Request, Response } from 'express';
import { prisma } from '@/config/prisma';
import { withMongoCompat } from '@/utils/serialize';

const paginatedList = async (req: Request, res: Response) => {
  const query = req.query as Record<string, string | undefined>;
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.max(1, parseInt(query.items ?? '10', 10) || 10);
  const skip = (page - 1) * limit;

  const allowedSort = new Set(['created', 'updated', 'number', 'year', 'date', 'total', 'status', 'paymentStatus']);
  const sortBy = allowedSort.has(query.sortBy || '') ? String(query.sortBy) : 'created';
  const sortDir = String(query.sortValue) === '1' ? 'asc' : 'desc';

  const where: Record<string, any> = { removed: false };
  if (query.filter && query.equal !== undefined) {
    const key = query.filter === 'client' ? 'clientId' : query.filter;
    if (['clientId', 'status', 'paymentStatus', 'year', 'currency'].includes(key)) {
      where[key] = key === 'year' ? Number(query.equal) : query.equal;
    }
  }

  const q = String(query.q ?? '').trim();
  if (q && query.fields) {
    const allowedSearch = new Set(['content', 'notes', 'status', 'paymentStatus', 'currency']);
    const fieldsArray = query.fields.split(',').map((s) => s.trim()).filter((s) => allowedSearch.has(s));
    if (fieldsArray.length > 0) {
      where.OR = fieldsArray.map((f) => ({ [f]: { contains: q, mode: 'insensitive' } }));
    }
  }

  const [rows, count] = await Promise.all([
    prisma.invoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortBy]: sortDir },
      include: {
        client: true,
        createdBy: { select: { id: true, name: true } },
        items: { include: { product: true } },
        payments: { where: { removed: false } },
      },
    }),
    prisma.invoice.count({ where }),
  ]);

  const pages = Math.ceil(count / limit);
  const pagination = { page, pages, count };

  if (count > 0) {
    return res.status(200).json({
      success: true,
      result: withMongoCompat(rows),
      pagination,
      message: 'Successfully found all documents',
    });
  }

  return res.status(203).json({
    success: true,
    result: [],
    pagination,
    message: 'Collection is Empty',
  });
};

module.exports = paginatedList;
export {};
