// Static entity convention registry backed by Prisma/PostgreSQL.
const appModelNames = [
  'Taxes',
  'SalesOrder',
  'Quote',
  'ProductCategory',
  'Product',
  'POSTable',
  'POSShift',
  'POSOrder',
  'POSLoyalty',
  'POS',
  'PaymentMode',
  'Payment',
  'Lead',
  'Invoice',
  'InventoryStock',
  'Client',
];

const coreModelNames = ['Admin', 'AdminPassword', 'Setting', 'Upload'];

const modelsFiles = [...coreModelNames, ...appModelNames];

const constrollersList: string[] = [];
const appModelsList: string[] = [];
const entityList: string[] = [];
const routesList: Array<{ entity: string; modelName: string; controllerName: string }> = [];

for (const fileName of appModelNames) {
  const firstChar = fileName.charAt(0);
  const modelName = fileName.replace(firstChar, firstChar.toUpperCase());
  const lowerFirst =
    fileName === fileName.toUpperCase()
      ? fileName.toLowerCase()
      : fileName.replace(firstChar, firstChar.toLowerCase());
  const entity = fileName.toLowerCase();
  const controllerName = `${lowerFirst}Controller`;

  constrollersList.push(controllerName);
  appModelsList.push(modelName);
  entityList.push(entity);
  routesList.push({ entity, modelName, controllerName });
}

module.exports = { constrollersList, appModelsList, modelsFiles, entityList, routesList };
export { constrollersList, appModelsList, modelsFiles, entityList, routesList };
