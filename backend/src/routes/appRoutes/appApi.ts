const express = require('express');
const { catchErrors } = require('@/handlers/errorHandlers');

import type { Request, Response } from 'express';

const router = express.Router();

const appControllers = require('@/controllers/appControllers');
const { routesList } = require('@/models/utils');

const routerApp = (
  entity: string,
  controller: Record<string, (req: Request, res: Response) => any>
) => {
  router.route(`/${entity}/create`).post(catchErrors(controller['create']));
  router.route(`/${entity}/read/:id`).get(catchErrors(controller['read']));
  router.route(`/${entity}/update/:id`).patch(catchErrors(controller['update']));
  router.route(`/${entity}/delete/:id`).delete(catchErrors(controller['delete']));
  router.route(`/${entity}/search`).get(catchErrors(controller['search']));
  router.route(`/${entity}/list`).get(catchErrors(controller['list']));
  router.route(`/${entity}/listAll`).get(catchErrors(controller['listAll']));
  router.route(`/${entity}/filter`).get(catchErrors(controller['filter']));
  router.route(`/${entity}/summary`).get(catchErrors(controller['summary']));

  if (entity === 'invoice' || entity === 'quote' || entity === 'payment') {
    router.route(`/${entity}/mail`).post(catchErrors(controller['mail']));
  }

  if (entity === 'quote') {
    router.route(`/${entity}/convert/:id`).get(catchErrors(controller['convert']));
  }
};

routesList.forEach(({ entity, controllerName }: { entity: string; controllerName: string }) => {
  const controller = appControllers[controllerName];
  routerApp(entity, controller);
});

// Product image management (local upload + cloud URL import)
const rateLimit = require('express-rate-limit');
const productImageController = require('@/controllers/appControllers/productController/image');
const productImageLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req: Request, res: Response) =>
    res.status(429).json({
      success: false,
      result: null,
      message: 'Too many product image operations. Please try again later.',
    }),
});
router.route('/product/upload-image').post(productImageLimiter, productImageController.uploadProductImage);
router.route('/product/import-image').post(productImageLimiter, productImageController.importProductImage);
router.route('/product/bulk-import').post(catchErrors(appControllers.productController.bulkImport));
router.route('/product/:id/duplicate').post(catchErrors(appControllers.productController.duplicate));
router.route('/product/:id/quick-stock').post(catchErrors(appControllers.productController.quickStock));

// CRM Pipeline, Lead Conversion, Client 360 & Activities
const crmController = require('@/controllers/appControllers/crmController');
router.route('/lead/:id/convert').post(catchErrors(crmController.convertLeadToClient));
router.route('/lead/:id/stage').patch(catchErrors(crmController.updateLeadStage));
router.route('/client/:id/profile360').get(catchErrors(crmController.getClientProfile360));
router.route('/crm/activities').get(catchErrors(crmController.listActivities)).post(catchErrors(crmController.createActivity));
router.route('/crm/activities/:id').patch(catchErrors(crmController.updateActivity)).delete(catchErrors(crmController.deleteActivity));

// Inventory overview
router.route('/inventorystock/overview').get(catchErrors(appControllers.inventoryStockController.overview));

// Custom routes for POS
const pos = appControllers.posController;
router.route('/pos').get(catchErrors(pos.list)).post(catchErrors(pos.create));
router.route('/pos/initialize-sample').post(catchErrors(pos.initializeSample));
router.route('/pos/:id/initialize-sample').post(catchErrors(pos.initializeSample));
router.route('/pos/:id/menu').get(catchErrors(pos.getMenu));
router.route('/pos/:id/process-sale').post(catchErrors(pos.processSale));

// Orders (hold / kitchen / status / cancel)
router.route('/pos/:id/orders').get(catchErrors(pos.listOrders)).post(catchErrors(pos.holdOrder));
router.route('/pos/:id/orders/kitchen').post(catchErrors(pos.createKitchenOrder));
router.route('/pos/:id/orders/:orderId').get(catchErrors(pos.readOrder));
router.route('/pos/:id/orders/:orderId/status').patch(catchErrors(pos.updateOrderStatus));
router.route('/pos/:id/orders/:orderId/items/:itemId').patch(catchErrors(pos.updateOrderItemStatus));
router.route('/pos/:id/orders/:orderId/cancel').post(catchErrors(pos.cancelOrder));

// Floor plan tables
router.route('/pos/:id/tables').get(catchErrors(pos.listTables)).post(catchErrors(pos.createTable));
router.route('/pos/:id/tables/:tableId').patch(catchErrors(pos.updateTable)).delete(catchErrors(pos.deleteTable));

// Kitchen display system
router.route('/pos/:id/kds').get(catchErrors(pos.getKdsOrders));

// Shifts / cash drawer
router.route('/pos/:id/shifts').get(catchErrors(pos.listShifts));
router.route('/pos/:id/shifts/open').post(catchErrors(pos.openShift));
router.route('/pos/:id/shifts/:shiftId/close').post(catchErrors(pos.closeShift));
router.route('/pos/:id/shift-report').get(catchErrors(pos.getShiftReport));

// Customer / loyalty + analytics
router.route('/pos/:id/customer-lookup').get(catchErrors(pos.lookupCustomer));
router.route('/pos/:id/analytics').get(catchErrors(pos.getAnalytics));

// Custom routes for SalesOrder
router.route('/salesorder/convert/:id').get(catchErrors(appControllers.salesOrderController.convert));
router.route('/salesorder/mail').post(catchErrors(appControllers.salesOrderController.mail));

module.exports = router;

export {};
