# Migración de MongoDB/Mongoose a PostgreSQL (Prisma ORM)

Este documento detalla la traducción completa de los modelos, controladores y servicios de `idurar-erp-crm` desde MongoDB/Mongoose hacia PostgreSQL con Prisma ORM v6.

---

## 1. Estrategia de compatibilidad con el frontend (`_id` vs `id`)

Para **no reescribir el frontend** (React + Ant Design + Redux), el backend mantiene compatibilidad total mediante [`backend/src/utils/serialize.ts`](../backend/src/utils/serialize.ts):

- **Salidas JSON (`withMongoCompat`):** recorre objetos y arreglos recursivamente añadiendo `_id: row.id` junto a `id: row.id`, y calcula el virtual `Product.availableQuantity = stockQuantity - reservedQuantity`.
- **Entradas JSON (`normalizePayload` + `extractId`):** acepta referencias en formato string o `{ _id: "..." }` (ej. `client`, `category`, `product`, `invoice`) y las convierte a sus llaves foráneas reales (`clientId`, `categoryId`, `productId`, `invoiceId`).
- **Claves primarias:** `String @id @default(cuid())` en todas las tablas.
- **Soft deletes:** `removed Boolean @default(false)` conservado en todas las entidades.

---

## 2. Mapa de equivalencias Mongoose → Prisma/PostgreSQL

### Modelos Core (4/4 migrados)
| Modelo Mongoose | Tabla Prisma / PostgreSQL | Notas |
| :--- | :--- | :--- |
| `Admin` | `Admin` | `email` único; `role` por defecto `"owner"` |
| `AdminPassword` | `AdminPassword` | FK 1:1 `userId` → `Admin` (`onDelete: Cascade`), `loggedSessions String[]` |
| `Setting` | `Setting` | `settingKey` único, `settingValue Json?` |
| `Upload ` (con espacio) | `Upload` | Corregido el nombre sin espacio |

### Modelos App (16/16 migrados)
| Modelo Mongoose | Tabla Prisma / PostgreSQL | Relaciones principales |
| :--- | :--- | :--- |
| `Client` | `Client` | `createdById`, `assignedId` → `Admin` |
| `Lead` | `Lead` | `createdById` → `Admin` |
| `ProductCategory` | `ProductCategory` | `createdById` → `Admin` |
| `Product` | `Product` | `categoryId` → `ProductCategory`, `modifierGroups Json?` |
| `Taxes` | `Taxes` | `taxValue Float`, `isDefault Boolean` |
| `PaymentMode` | `PaymentMode` | `isDefault Boolean` |
| `Invoice` | `Invoice` | `clientId` → `Client`, `converted Json?`, `files Json?`, hija `InvoiceItem` |
| `Quote` | `Quote` | `clientId` → `Client`, hija `QuoteItem` |
| `SalesOrder` | `SalesOrder` | `clientId` → `Client`, `convertedInvoiceId` → `Invoice`, hija `SalesOrderItem` |
| `Payment` | `Payment` | `clientId` → `Client`, `invoiceId` → `Invoice` |
| `InventoryStock` | `InventoryStock` | `productId` → `Product`, índices `(productId, created)` y `(referenceModel, reference)` |
| `POS` | `POS` | `config Json?`, `categories Json?` |
| `POSOrder` | `POSOrder` | `posId` → `POS`, `tableId` → `POSTable`, `invoiceId` → `Invoice`, `shiftId` → `POSShift`, hija `POSOrderItem` |
| `POSTable` | `POSTable` | `posId` → `POS`, `currentOrderId` → `POSOrder` |
| `POSShift` | `POSShift` | `posId` → `POS`, `openedById` / `closedById` → `Admin` |
| `POSLoyalty` | `POSLoyalty` | `posId` → `POS`, índice `(posId, phone)`, `favoriteItems String[]` |

### Tablas hijas relacionales (4/4 creadas)
Los arreglos embebidos de líneas comerciales se normalizaron en tablas reales con `onDelete: Cascade`:
- `InvoiceItem` (`invoiceId` → `Invoice`, `productId` → `Product?`)
- `QuoteItem` (`quoteId` → `Quote`, `productId` → `Product?`)
- `SalesOrderItem` (`salesOrderId` → `SalesOrder`, `productId` → `Product?`)
- `POSOrderItem` (`posOrderId` → `POSOrder`, `productId` → `Product?`, `modifiers Json?`)

---

## 3. Motores clave migrados

1. **Cliente singleton:** `backend/src/config/prisma.ts` y `backend/src/config/database.ts` (ahora usa `DATABASE_URL` con `postgresql://` o `postgres://`).
2. **Registro de modelos:** `backend/src/models/prismaRegistry.ts` reemplaza `mongoose-autopopulate` y valida campos permitidos para ordenamiento, búsqueda y filtrado.
3. **CRUD Factory (9 handlers):** `backend/src/controllers/middlewaresControllers/createCRUDController/*` reescrito sobre Prisma (`contains` con `mode: 'insensitive'` en lugar de `$regex`).
4. **Controladores custom:** Auth/Users, Settings (`increaseBySettingKey` transaccional), Dashboard (7 endpoints analíticos), `stockService`, Invoices, Quotes, SalesOrders (incluyendo conversión a factura), Payments, InventoryStock y POS completo (menú, `process-sale`, KDS, mesas, turnos/Z-report, fidelización y analytics).
5. **Healthcheck:** `GET /api/health` en `backend/src/app.ts` ejecuta `SELECT 1` contra PostgreSQL.

---

## 4. Migraciones y Seed

### Migración inicial incluida
- Archivo: `backend/prisma/migrations/0001_init/migration.sql` (786 líneas SQL generadas con `prisma migrate diff`).
- Se aplica automáticamente en Docker/Easypanel al iniciar el backend mediante:
  ```bash
  npx prisma migrate deploy
  ```

### Crear nuevas migraciones en desarrollo
```bash
cd backend
npx prisma migrate dev --name descripcion_del_cambio
```

### Ejecutar el seed inicial (idempotente)
```bash
cd backend
npm run prisma:seed
```
Crea el usuario admin (si no existe, leyendo `ADMIN_EMAIL` y `ADMIN_PASSWORD`), carga `src/setup/defaultSettings/*.json`, un impuesto inicial (`IVA 15%`) y un modo de pago predeterminado.

---

## 5. Verificación real en runtime con PostgreSQL (Easypanel)

Todos los puntos fueron validados en vivo contra `postgres:16-alpine` en Easypanel (`experimental`):
1. **Generación PDF (Chromium):** `pdfController` usa headless **Chromium** directamente (no PhantomJS). Se añadió `chromium` a `backend/Dockerfile` (`node:22-slim`) y se verificó descarga real (`HTTP 200`, `application/pdf`, `32,366 bytes`).
2. **Migración inicial sin BOM UTF-8:** se eliminó el BOM UTF-8 que PowerShell 5.1 había escrito en `prisma/migrations/0001_init/migration.sql` para que PostgreSQL la ejecute sin errores.
3. **Seed idempotente automático:** `CMD` en `backend/Dockerfile` ejecuta `prisma migrate deploy && npm run prisma:seed && node dist/server.js` (seedeados `56` settings, admin inicial, `IVA 15%` y modo de pago).
4. **Reset / Login con TLDs internos:** `tlds: { allow: false }` en Joi (`login.ts`, `forgetPassword.ts`, `setup.ts`) y `userId` adaptado a `cuid()`.
5. **CORS en producción:** `CORS_ORIGIN` configurado al dominio exacto del frontend (`https://experimental-erpnicaos-frontend.c40czx.easypanel.host`), validado en navegador con `GET /api/setup/status` (`HTTP 200`, sin errores de CORS ni consola).
