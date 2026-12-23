import express, { type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
const { catchErrors } = require('@/handlers/errorHandlers');
import {
  authenticateAgent,
  handleAgentIdempotency,
  requireAgentScope,
} from '@/middlewares/agentAuth';
import {
  adjustStockAction,
  convertQuoteAction,
  createEntityRecord,
  deleteEntityRecord,
  getAgentMe,
  getAgentSummary,
  getCapabilities,
  issueAgentToken,
  listEntityRecords,
  readEntityRecord,
  updateBrandSettingsAction,
  updateEntityRecord,
} from '@/controllers/agentControllers/agentApiController';

const router = express.Router();

const tokenLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) =>
    res.status(429).json({
      success: false,
      result: null,
      message: 'Too many token requests. Please try again later.',
    }),
});

// Public credential exchange -> short-lived JWT (15m)
router.post('/auth/token', tokenLimiter, catchErrors(issueAgentToken));

// All routes below require valid active Agent JWT + live DB check + audit logging
router.use(authenticateAgent);

router.get('/me', catchErrors(getAgentMe));
router.get('/capabilities', catchErrors(getCapabilities));
router.get('/summary', requireAgentScope('read:all'), catchErrors(getAgentSummary));

// Generic guarded entity endpoints
router.get('/entities/:entity', requireAgentScope('read:all'), catchErrors(listEntityRecords));
router.get('/entities/:entity/:id', requireAgentScope('read:all'), catchErrors(readEntityRecord));
router.post('/entities/:entity', handleAgentIdempotency, catchErrors(createEntityRecord));
router.patch('/entities/:entity/:id', handleAgentIdempotency, catchErrors(updateEntityRecord));
router.delete('/entities/:entity/:id', catchErrors(deleteEntityRecord));

// High-level admin actions for AI agents
router.post(
  '/actions/adjust-stock',
  requireAgentScope('write:catalog'),
  handleAgentIdempotency,
  catchErrors(adjustStockAction)
);
router.post(
  '/actions/convert-quote/:id',
  requireAgentScope('write:sales'),
  handleAgentIdempotency,
  catchErrors(convertQuoteAction)
);
router.patch(
  '/settings/brand',
  requireAgentScope('write:settings'),
  handleAgentIdempotency,
  catchErrors(updateBrandSettingsAction)
);

module.exports = router;
export {};
