# 00 — Análisis Técnico de `idurar-erp-crm`

> Análisis extraído directamente del repositorio oficial [idurar/idurar-erp-crm](https://github.com/idurar/idurar-erp-crm) previo a su importación y migración de **MongoDB / Mongoose** a **PostgreSQL / Prisma ORM**.

---

## 1. Licencia y cumplimiento legal

- **Archivo `LICENSE`:** **GNU Affero General Public License v3.0 (AGPL-3.0)**.
- **Implicación práctica clave:** Si este ERP/CRM modificado se despliega en red (SaaS o accesible por terceros a través de internet/VPS), la licencia AGPL-3.0 exige poner a disposición de los usuarios el código fuente modificado bajo la misma licencia AGPL-3.0.
- Para uso estrictamente interno, conservar el archivo `LICENSE` original y documentar la procedencia del fork.

---

## 2. Arquitectura y estructura del repositorio origen

| Carpeta | Propósito | Stack original |
| :--- | :--- | :--- |
| `backend/` | API REST, auth JWT, generación PDF (Pug + `html-pdf`), uploads y setup | Node.js ≥ 20.9, Express 5, TypeScript 7, Mongoose 8 |
| `frontend/` | SPA administrativa (CRM, facturación, cotizaciones, órdenes de venta, inventario, POS) | React 19, Vite 8, TypeScript 5.9, Ant Design 6, Redux Toolkit |
| `shared/types/` | Definiciones TypeScript compartidas (`@shared/*`) | `.d.ts` (API, auth, entities, enums, forms, settings) |
| `doc/` | 15 guías técnicas originales (`00-first-time-setup.md` .. `14-point-of-sale.md`) | Markdown |

*Nota:* Este fork conserva intacto `frontend/` (React + Ant Design + Redux) y `shared/types/`, copiando `doc/` hacia `docs/original/`.

---

## 3. Inventario de los 3 motores clave del backend

1. **Entity Convention Engine (`backend/src/models/utils/index.ts`)**
   - Descubre dinámicamente modelos en `models/appModels/*.ts` y genera `constrollersList`, `appModelsList`, `modelsFiles`, `entityList` y `routesList`.
   - Alimenta automáticamente la tabla de rutas REST en `backend/src/routes/appRoutes/appApi.ts`.
2. **CRUD Controller Factory (`backend/src/controllers/middlewaresControllers/createCRUDController/`)**
   - Expone **9 handlers estándar** para cada entidad: `create`, `read`, `update`, `delete` (soft delete `removed: true`), `list` (`paginatedList`), `listAll`, `search`, `filter` y `summary`.
   - En el origen consulta directamente `mongoose.model(modelName)` con `$or`, `$regex`, `.skip()`, `.limit()`, `.sort()` y `.populate()`.
3. **Controladores custom**
   - **Auth y Admin:** `createAuthMiddleware` (`login`, `logout`, `isValidAuthToken`, `forgetPassword`, `resetPassword`, `authUser`) + `createUserController` (`read`, `updateProfile`, `updatePassword`, `updateProfilePassword`).
   - **Settings:** `settingController` + `middlewares/settings/*` (settings clave-valor polimórficos y contadores correlativos `increaseBySettingKey`).
   - **Facturación / Cotizaciones / Órdenes / Pagos:** `invoiceController`, `quoteController` (con `/convert/:id`), `salesOrderController` (con `/convert/:id`), `paymentController`, envío de correo (`resend`).
   - **PDF / Descargas / Uploads:** `pdfController` + `handlers/downloadHandler/downloadPdf.ts` (Pug + `html-pdf`), `uploadMiddleware`, `coreDownloadRouter` (`/download`), `corePublicRouter` (`/public`).
   - **Inventario y POS:** `productController`, `productCategoryController`, `inventoryStockController`, `stockService.ts`, `posController` (menú, `process-sale`, órdenes/KDS, mesas, turnos/Z-report, fidelización y analytics).
   - **Dashboard Analytics:** `dashboardController` (`overview`, `revenue-chart`, `top-products`, `low-stock`, `inventory-valuation`, `payment-breakdown`, `top-customers`).

---

## 4. Inventario de entidades (20 modelos + 4 tablas hijas)

### Core Models (`coreModels/`, 4 entidades)
| Entidad | Campos clave | Relaciones / Notas |
| :--- | :--- | :--- |
| `Admin` | `email`, `name`, `surname`, `photo`, `role` (`owner`), `enabled`, `removed` | Cuenta única administradora |
| `AdminPassword` | `user`, `password`, `salt`, `emailToken`, `resetToken`, `resetTokenExpires`, `emailVerified`, `authType`, `sessionVersion`, `loggedSessions[]` | 1:1 con `Admin` (`unique`) |
| `Setting` | `settingCategory`, `settingKey`, `settingValue` (`Mixed` → `Json?`), `valueType`, `isPrivate`, `isCoreSetting`, `enabled`, `removed` | Clave-valor polimórfico |
| `Upload` | `modelName`, `fieldId`, `fileName`, `fileType` (enum), `isPublic`, `userID`, `isSecure`, `path`, `created`, `enabled`, `removed` | En origen tenía espacio accidental `'Upload '` |

### App Models (`appModels/`, 16 entidades)
| Entidad | Campos y relaciones principales | Subdocumentos / Tablas hijas |
| :--- | :--- | :--- |
| `Client` | `name`, `phone`, `country`, `address`, `email`, `createdBy`, `assigned` | — |
| `Lead` | `firstName`, `lastName`, `email`, `phone`, `company`, `jobTitle`, `address`, `country`, `status`, `notes`, `source`, `createdBy` | — |
| `ProductCategory` | `name`, `description`, `createdBy` | — |
| `Product` | `name`, `sku`, `image`, `description`, `category`, `price`, `costPrice`, `stockQuantity`, `reservedQuantity`, `minStock`, `unit`, `taxRate`, `trackStock`, `allowBackorder`, `station`, `prepTime`, `modifierGroups` (`Json`), `createdBy` | Virtual `availableQuantity` (`stockQuantity - reservedQuantity`) |
| `Taxes` | `taxName`, `taxValue`, `isDefault` | — |
| `PaymentMode` | `name`, `description`, `ref`, `isDefault` | — |
| `Invoice` | `number`, `year`, `content`, `recurring`, `date`, `expiredDate`, `isGuest`, `client`, `converted` (`Json`), `taxRate`, `subTotal`, `taxTotal`, `total`, `currency`, `credit`, `discount`, `paymentStatus`, `isOverdue`, `approved`, `notes`, `status`, `pdf`, `files` (`Json`), `createdBy` | `items[]` → **`InvoiceItem`** |
| `Quote` | `number`, `year`, `content`, `date`, `expiredDate`, `client`, `taxRate`, `subTotal`, `taxTotal`, `total`, `currency`, `discount`, `status`, `pdf`, `notes`, `createdBy` | `items[]` → **`QuoteItem`** |
| `SalesOrder` | `number`, `year`, `date`, `expiredDate`, `client`, `taxRate`, `subTotal`, `taxTotal`, `total`, `currency`, `discount`, `status`, `notes`, `convertedInvoice`, `createdBy` | `items[]` → **`SalesOrderItem`** |
| `Payment` | `number`, `isGuest`, `client`, `invoice`, `date`, `amount`, `currency`, `ref`, `description`, `createdBy` | FK a `Client` e `Invoice` |
| `InventoryStock` | `product`, `type` (`in`\|`out`\|`adjustment`), `quantity`, `unitCost`, `costTotal`, `reference`, `referenceModel`, `notes`, `createdBy` | Índices en `(product, created)` y `(referenceModel, reference)` |
| `POS` | `name`, `type`, `config` (`Json`), `categories` (`Json`), `createdBy` | — |
| `POSOrder` | `posId`, `orderNumber`, `orderType`, `table`, `customer` (`Json`), `subTotal`, `taxRate`, `taxTotal`, `serviceChargeRate`, `serviceCharge`, `discount`, `tip`, `total`, `currency`, `payments` (`Json`), `paidTotal`, `paymentStatus`, `status`, `kitchenStatus`, `invoice`, `shift`, `loyaltyApplied`, `notes`, `createdBy` | `items[]` → **`POSOrderItem`** |
| `POSTable` | `posId`, `name`, `number`, `seats`, `section`, `status`, `currentOrder`, `shape`, `x`, `y`, `createdBy` | FK opcional a `POSOrder` |
| `POSShift` | `posId`, `status`, `openedBy`, `closedBy`, `openedAt`, `closedAt`, `openingFloat`, `closingCash`, `expectedCash`, `difference`, `totalSales`, `cashSales`, `cardSales`, `mobileSales`, `otherSales`, `tips`, `discounts`, `orders`, `cashDrops`, `notes`, `createdBy` | — |
| `POSLoyalty` | `posId`, `name`, `phone`, `email`, `stamps`, `rewardThreshold`, `rewardsAvailable`, `totalRewards`, `totalOrders`, `totalSpent`, `lastOrderAt`, `favoriteItems[]`, `createdBy` | Índice compuesto `(posId, phone)` |

---

## 5. Superficie de Endpoints principales

- **Público / Auth (`coreAuth.ts`):** `GET /api/setup/status`, `POST /api/setup`, `POST /api/login`, `POST /api/forgetpassword`, `POST /api/resetpassword`, `POST /api/logout`.
- **Salud (agregado en este fork):** `GET /api/health` (`SELECT 1` contra PostgreSQL).
- **Core protegido (`coreApi.ts`):** `/api/admin/**`, `/api/setting/**`, `/api/dashboard/{overview,revenue-chart,top-products,low-stock,inventory-valuation,payment-breakdown,top-customers}`.
- **CRUD dinámico (`appApi.ts`):** Para cada entidad (`client`, `lead`, `product`, `productcategory`, `taxes`, `paymentmode`, `invoice`, `quote`, `salesorder`, `payment`, `inventorystock`, `pos`, `posorder`, `postable`, `posshift`, `posloyalty`): `create`, `read/:id`, `update/:id`, `delete/:id`, `search`, `list`, `listAll`, `filter`, `summary`.
  - Extras: `/invoice/mail`, `/quote/mail`, `/quote/convert/:id`, `/payment/mail`, `/salesorder/convert/:id`, `/salesorder/mail`.
- **POS custom:** `/api/pos/:id/{menu,process-sale,initialize-sample,orders,orders/kitchen,orders/:orderId,orders/:orderId/status,orders/:orderId/items/:itemId,orders/:orderId/cancel,tables,tables/:tableId,kds,shifts,shifts/open,shifts/:shiftId/close,shift-report,customer-lookup,analytics}`.
- **Archivos:** `/download/:entity/:filename` y `/public/**`.

---

## 6. Variables de entorno detectadas

- **Backend:** `PORT` (default `8888`), `DATABASE_URL` (antes `DATABASE`), `JWT_SECRET`, `NODE_ENV`, `CORS_ORIGIN`, `UPLOAD_DIR`, `RESEND_API`, `OPENAI_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `PUBLIC_SERVER_FILE`.
- **Frontend (build time):** `VITE_BACKEND_SERVER`, `VITE_FILE_BASE_URL`, `VITE_DEV_REMOTE`.

---

## 7. Dependencias MongoDB / Mongoose a eliminar y reemplazar

| Paquete eliminado | Reemplazo |
| :--- | :--- |
| `mongoose` | `prisma` + `@prisma/client` (PostgreSQL) |
| `mongoose-autopopulate` | `defaultInclude` en `src/models/prismaRegistry.ts` |
| `mongodb-memory-server` | PostgreSQL real (Docker local / Easypanel) |

Total de archivos en `backend/src` que referenciaban `mongoose` en el snapshot original: **71 archivos**.

---

## 8. Riesgos técnicos identificados y estrategia de mitigación

1. **`_id` vs `id` en frontend:** El frontend AntD/Redux espera `_id` en respuestas JSON y envía `client: "<id>"` o `client: { _id: "<id>" }`.
   - *Mitigación:* Serializer recursivo `withMongoCompat()` que añade `_id: row.id` en salidas y `normalizeRelationIds()` que mapea `{ client }` → `{ clientId }` en entradas.
2. **Queries MongoDB (`$regex`, `$or`, `$match`, `aggregate`):**
   - *Mitigación:* Reemplazar por Prisma `contains` con `mode: 'insensitive'`, `OR`, `where`, `groupBy`, y agregaciones calculadas en TypeScript dentro de `dashboardController`, `invoiceController/summary`, `paymentController/summary`, `clientController/summary`, `leadController/summary`, `productController/summary` y `posController/getAnalytics`.
3. **Subdocumentos embebidos (`items[]`):**
   - *Mitigación:* Tablas hijas reales (`InvoiceItem`, `QuoteItem`, `SalesOrderItem`, `POSOrderItem`) con `onDelete: Cascade`.
4. **Campo polimórfico `Setting.settingValue`:**
   - *Mitigación:* Tipo `Json?` en PostgreSQL.
5. **Virtual `Product.availableQuantity`:**
   - *Mitigación:* Calculado en el serializer (`withMongoCompat` / helper de producto) como `stockQuantity - reservedQuantity`.
6. **Bug menor en modelo `Upload`:** El snapshot original registraba `mongoose.model('Upload ', ...)` con espacio al final; se corrige a `Upload` en Prisma.
7. **Generación PDF (`html-pdf` / PhantomJS) en Docker:** `node:22-alpine` no incluye librerías glibc que PhantomJS suele necesitar. Se documentará e implementará `node:22-slim` o nota explícita en `docs/DEPLOY_EASYPANEL.md` si aplica.
8. **Archivos subidos y PDFs en contenedor:** Centralizar en `UPLOAD_DIR` (`/app/uploads`) para montar un volumen persistente en Easypanel.
