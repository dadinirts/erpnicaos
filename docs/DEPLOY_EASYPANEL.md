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
     npx prisma migrate deploy && node dist/server.js
     ```
9. Haz clic en **Deploy**.
10. **Seed inicial (solo la primera vez):** abre la consola (*Shell*) del servicio Backend en Easypanel y ejecuta:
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

## 4. Checklist de verificación post-despliegue

- [ ] `https://api.tudominio.com/api/health` responde `HTTP 200` con `{ "status": "ok", "database": "connected" }`.
- [ ] `https://erp.tudominio.com` carga la pantalla de login sin errores de CORS ni consola.
- [ ] Recargar una ruta interna (ej. `/customer` o `/invoice`) funciona correctamente (fallback SPA de Nginx).
- [ ] Iniciar sesión con `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
- [ ] Crear un **Cliente** de prueba y verificar que persiste tras refrescar.
- [ ] Crear un **Producto** y una **Factura** con ese cliente.
- [ ] Descargar el **PDF** de la factura y confirmar que el archivo se guarda en `/app/uploads/download/invoice/`.
- [ ] Hacer un **Redeploy** de prueba en Easypanel y confirmar que los datos (PostgreSQL) y PDFs (`/app/uploads`) siguen intactos.
