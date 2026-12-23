import type { Request, Response } from 'express';
import { sendDocumentEmail } from '@/services/documentMailService';

const mail = async (req: Request, res: Response) => {
  return sendDocumentEmail({
    entity: 'invoice',
    id: req.body?.id,
    res,
  });
};

module.exports = mail;
export {};
