import type { Request, Response } from 'express';
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const create = require('./create');
const summary = require('./summary');

function modelController() {
  const methods = createCRUDController('Lead');
  methods.create = (req: Request, res: Response) => create(null, req, res);
  methods.summary = (req: Request, res: Response) => summary(null, req, res);
  return methods;
}

module.exports = modelController();
export {};
