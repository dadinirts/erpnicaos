import type { Request, Response } from 'express';
const createCRUDController = require('@/controllers/middlewaresControllers/createCRUDController');
const summary = require('./summary');

function modelController() {
  const methods = createCRUDController('Client');
  methods.summary = (req: Request, res: Response) => summary(null, req, res);
  return methods;
}

module.exports = modelController();
export {};
