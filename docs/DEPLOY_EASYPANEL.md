# Guía de Despliegue en VPS con Easypanel

Esta guía explica paso a paso cómo desplegar el sistema **IDURAR ERP/CRM (PostgreSQL + Prisma)** en **Easypanel** usando la arquitectura recomendada de **2 servicios (Backend + Frontend) + servicio nativo de PostgreSQL**.

---

## 1. Crear servicio PostgreSQL en Easypanel

1. En tu proyecto de Easypanel, haz clic en **+ Service → Postgres**.
2. Nombre recomendado: `postgres` (o `idurar-db`).
3. Crea la base de datos `idurar` (o usa la predeterminada) y copia la **URL de conexión interna** que te muestra Easypanel. Ejemplo:
   ```text
   postgresql://postgres:TU_CLAVE_SEGURA@postgres:5432/idurar?schema=public
   ```

---

## 2. Crear servicio Backend (API Express + Prisma)

1. Haz clic en **+ Service → App**.
2. Conecta este repositorio de GitHub (rama `main`).
3. **Build:**
   - Selecciona **Dockerfile**.
   - **Build Path (context):** `/` *(raíz del repositorio, necesario para incluir `shared/` y `backend/`)*.
   - **Dockerfile Path:** `backend/Dockerfile`.
4. **Networking / Puerto:**
   - Puerto del contenedor: **`8888`**.
   - Asigna tu dominio de API con SSL (ejemplo: `https://api.tudominio.com`).
5. **Variables de entorno (pégalas exactamente):**
   ```env
   NODE_ENV=production
   PORT=8888
   DATABASE_URL=postgresql://postgres:TU_CLAVE_SEGURA@postgres:5432/idurar?schema=public
   JWT_SECRET=REEMPLAZA_POR_UN_SECRETO_ALEATORIO_DE_32+_CARACTERES
   CORS_ORIGIN=https://erp.tudominio.com
   UPLOAD_DIR=/app/uploads

   # Credenciales iniciales para seed / setup
   ADMIN_NAME=Admin
   ADMIN_SURNAME=Principal
   ADMIN_EMAIL=admin@tudominio.com
   ADMIN_PASSWORD=REEMPLAZA_POR_CLAVE_SEGURA
   COMPANY_NAME=ERPNICAOS
   DEFAULT_CURRENCY=USD

   # Opcionales
   RESEND_API=
   OPENAI_API_KEY=
   ```
6. **Volumen persistente (obligatorio para uploads y PDFs):**
   - Tipo: **Volume Mount**.
   - Mount Path: **`/app/uploads`**.
7. **Healthcheck:**
   - Path: **`/api/health`** (puerto `8888`).
   - El endpoint ejecuta `SELECT 1` contra PostgreSQL y devuelve `200 OK` cuando la API y la base de datos están operativas.
8. **Comando de inicio:**
   - Ya viene definido en `backend/Dockerfile`:
     ```sh
     npx prisma migrate resolve --rolled-back 0001_init || true; npx prisma migrate deploy && npm run prisma:seed && node dist/server.js
     ```
   - En cada arranque se aplican las migraciones pendientes y se ejecuta el seed idempotente (no duplica el admin ni la configuración).
9. Haz clic en **Deploy**.
10. **Seed inicial:** ya se ejecuta automáticamente en el arranque del contenedor; no requieres hacer nada manual. Si necesitas re-ejecutarlo, abre la consola (*Shell*) del servicio Backend y corre:
    ```bash
    npm run prisma:seed
    ```
    *(Alternativamente puedes completar el asistente `/setup` desde el navegador.)*

---

## 3. Crear servicio Frontend (React + Vite + Nginx)

1. Haz clic en **+ Service → App**.
2. Conecta el mismo repositorio de GitHub (rama `main`).
3. **Build:**
   - Selecciona **Dockerfile**.
   - **Build Path (context):** `frontend`.
   - **Dockerfile Path:** `frontend/Dockerfile`.
   - **Build Args (OBLIGATORIO antes de construir):**
     ```env
     VITE_BACKEND_SERVER=https://api.tudominio.com/
     VITE_FILE_BASE_URL=https://api.tudominio.com/
     ```
     *(Nota: Vite incrusta estas variables durante el build; incluye la barra `/` final. Si cambias el dominio de la API, debes reconstruir el servicio Frontend.)*
4. **Networking / Puerto:**
   - Puerto del contenedor: **`80`**.
   - Asigna tu dominio principal con SSL (ejemplo: `https://erp.tudominio.com`).
5. Haz clic en **Deploy**.

---

## 4. Despliegue en vivo actual (Proyecto `experimental`)

| Servicio | Estado | URL pública / Host |
| :--- | :--- | :--- |
| **`erpnicaos-db`** | Activo (`postgres:16-alpine`) | `experimental_erpnicaos-db:5432` *(red interna)* |
| **`erpnicaos-backend`** | **Healthy (`HTTP 200`)** | `https://experimental-erpnicaos-backend.c40czx.easypanel.host` |
| **`erpnicaos-backend` Health** | **Healthy (`HTTP 200`)** | `https://experimental-erpnicaos-backend.c40czx.easypanel.host/api/health` |
| **`erpnicaos-frontend`** | **Healthy (`HTTP 200`)** | `https://experimental-erpnicaos-frontend.c40czx.easypanel.host` |

### Notas reales aplicadas durante el despliegue en VPS
- **Auto-seed y migraciones:** `backend/Dockerfile` ejecuta `npx prisma migrate resolve --rolled-back 0001_init >/dev/null 2>&1 || true; npx prisma migrate deploy && npm run prisma:seed && node dist/server.js`.
- **Generación de PDF:** `pdfController` busca `chromium` (`--headless=new --no-sandbox`); se instaló `chromium` en la etapa `runner` (`node:22-slim`). Validado generando PDFs reales (`32 KB`, `application/pdf`).
- **Assets opcionales:** `backend/scripts/copy-assets.mjs` ignora `src/public` si no existe en Git (crea `dist/public` vacío).
- **Emails de admin locales:** `login.ts`, `forgetPassword.ts` y `setup.ts` usan `tlds: { allow: false }` en Joi para permitir dominios internos como `.local`.
- **Nginx Healthcheck:** `frontend/nginx.conf` escucha IPv4 + IPv6 (`listen 80; listen [::]:80;`) y `frontend/Dockerfile` consulta `http://127.0.0.1:80/`.
- **Build Args en Easypanel:** Easypanel pasa automáticamente las variables de entorno del servicio como `--build-arg` en `docker buildx build`, por lo que Vite incrusta `VITE_BACKEND_SERVER` y `VITE_FILE_BASE_URL` en el build.

---

## 5. Checklist de verificación post-despliegue (verificado en vivo)

- [x] `https://experimental-erpnicaos-backend.c40czx.easypanel.host/api/health` responde `HTTP 200` con `{ "status": "ok", "database": "connected" }`.
- [x] `https://experimental-erpnicaos-frontend.c40czx.easypanel.host` carga la pantalla de login sin errores de CORS ni consola.
- [x] Recargar una ruta interna (`/invoice`) devuelve `HTTP 200` (fallback SPA de Nginx).
- [x] Iniciar sesión con `ADMIN_EMAIL` / `ADMIN_PASSWORD` emite JWT válido (`56` settings seedeados).
- [x] Crear **Cliente** de prueba (`_id === id`) y verificar persistencia.
- [x] Crear **Categoría** + **Producto** con stock y **Factura** (verifica descuento automático de stock `10 → 8`).
- [x] Registrar **Pago** y confirmar cambio automático de `paymentStatus` a `paid`.
- [x] Descargar **PDF** real de factura (`HTTP 200`, `application/pdf`, `32,366 bytes`) guardado en `/app/uploads/download/invoice/`.
- [ ] *(Recomendado para el usuario)* Cambiar `ADMIN_EMAIL` / `ADMIN_PASSWORD` desde la pestaña **Environment** de `erpnicaos-backend` (y opcionalmente asignar subdominios propios `erp.dadinirt.com` / `api-erp.dadinirt.com`).
