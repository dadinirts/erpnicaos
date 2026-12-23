import type { Request, Response } from 'express';
import { getModelConfig } from '@/models/prismaRegistry';

const create = require('./create');
const read = require('./read');
const update = require('./update');
const remove = require('./remove');
const search = require('./search');
const filter = require('./filter');
const summary = require('./summary');
const listAll = require('./listAll');
const paginatedList = require('./paginatedList');

const createCRUDController = (modelName: string) => {
  const config = getModelConfig(modelName);
  return {
    create: (req: Request, res: Response) => create(config, req, res),
    read: (req: Request, res: Response) => read(config, req, res),
    update: (req: Request, res: Response) => update(config, req, res),
    delete: (req: Request, res: Response) => remove(config, req, res),
    list: (req: Request, res: Response) => paginatedList(config, req, res),
    listAll: (req: Request, res: Response) => listAll(config, req, res),
    search: (req: Request, res: Response) => search(config, req, res),
    filter: (req: Request, res: Response) => filter(config, req, res),
    summary: (req: Request, res: Response) => summary(config, req, res),
  };
};

module.exports = createCRUDController;
export default createCRUDController;
