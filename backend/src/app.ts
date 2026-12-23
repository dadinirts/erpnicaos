const express = require('express');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');

import type { Request, Response } from 'express';

const coreAuthRouter = require('./routes/coreRoutes/coreAuth');
const coreApiRouter = require('./routes/coreRoutes/coreApi');
const coreDownloadRouter = require('./routes/coreRoutes/coreDownloadRouter');
const corePublicRouter = require('./routes/coreRoutes/corePublicRouter');
const adminAuth = require('./controllers/coreControllers/adminAuth');
const { requireDatabase, checkDatabaseHealth } = require('./config/database');
const { createCorsOptions } = require('./config/cors');
const { createTrustProxySetting } = require('./config/trustProxy');
const errorHandlers = require('./handlers/errorHandlers');
const erpApiRouter = require('./routes/appRoutes/appApi');
const agentApiRouter = require('./routes/agentRoutes/agentApi');

const app = express();

app.set('trust proxy', createTrustProxySetting());
app.use(cors(createCorsOptions()));
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(compression());

// Root service status endpoint so opening the backend URL directly returns 200 JSON
app.get('/', (_req: Request, res: Response) => {
  return res.status(200).json({
    success: true,
    service: 'CACAO ERP API',
    version: '1.0.0',
    health: '/api/health',
  });
});

// Public healthcheck endpoint for Docker / Easypanel (Express + PostgreSQL SELECT 1)
app.get('/api/health', async (_req: Request, res: Response) => {
  const dbOk = await checkDatabaseHealth();
  const status = dbOk ? 200 : 503;
  return res.status(status).json({
    status: dbOk ? 'ok' : 'error',
    database: dbOk ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// AI Agent API (dedicated JWT + Scopes + Audit + Kill Switch)
app.use('/api/agent/v1', requireDatabase, agentApiRouter);

// API Routes
app.use('/api', coreAuthRouter);
app.use('/api', requireDatabase, adminAuth.isValidAuthToken, coreApiRouter);
app.use('/api', requireDatabase, adminAuth.isValidAuthToken, erpApiRouter);
app.use('/download', coreDownloadRouter);
app.use('/public', corePublicRouter);

// 404 & production error handler
app.use(errorHandlers.notFound);
app.use(errorHandlers.productionErrors);

module.exports = app;
export {};
