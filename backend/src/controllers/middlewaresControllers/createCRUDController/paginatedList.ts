import type { Request, Response } from 'express';
import type { ModelConfig } from '@/models/prismaRegistry';
import { withMongoCompat } from '@/utils/serialize';

const coerceFilterValue = (raw: unknown): unknown => {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return raw;
};

const paginatedList = async (config: ModelConfig, req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.max(1, parseInt(String(req.query.items ?? '10'), 10) || 10);
  const skip = (page - 1) * limit;

  const requestedSort = String(req.query.sortBy || config.defaultSortField || 'created');
  const sortField =
    config.allowedFields.has(requestedSort) || requestedSort === 'created' || requestedSort === 'updated'
      ? requestedSort
      : config.defaultSortField;
  const sortDirRaw = req.query.sortValue;
  const sortDir = String(sortDirRaw) === '1' || String(sortDirRaw).toLowerCase() === 'asc' ? 'asc' : 'desc';

  const filter = req.query.filter as string | undefined;
  const equal = req.query.equal;

  const where: Record<string, unknown> = { removed: false };

  if (filter && equal !== undefined) {
    if (typeof equal === 'object') {
      return res.status(400).json({
        success: false,
        result: [],
        message: 'Invalid filter value',
      });
    }
    const mappedField = config.relationMap[filter] || filter;
    if (config.allowedFields.has(mappedField)) {
      where[mappedField] = coerceFilterValue(equal);
    }
  }

  const q = String(req.query.q ?? '').trim();
  const fieldsArray = req.query.fields
    ? String(req.query.fields)
        .split(',')
        .map((f) => f.trim())
        .filter((f) => config.allowedFields.has(f))
    : [];

  if (fieldsArray.length > 0 && q.length > 0) {
    where.OR = fieldsArray.map((field) => ({
      [field]: { contains: q, mode: 'insensitive' },
    }));
  }

  const [rows, count] = await Promise.all([
    config.delegate.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [sortField]: sortDir },
      include: config.defaultInclude,
    }),
    config.delegate.count({ where }),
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
