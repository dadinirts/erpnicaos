<div align="center">

<img src="./docs/assets/banner.png" alt="CACAO ERP — Plataforma Open Source ERP, CRM, POS, Inventario y API para Agentes IA" width="100%" />

<br />

[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL--3.0-10B981?style=for-the-badge&logo=gnu&logoColor=white)](./LICENSE)
[![Open Source](https://img.shields.io/badge/Open%20Source-100%25%20Free-0052A5?style=for-the-badge)](./NOTICE)
[![Owner](https://img.shields.io/badge/Maintainer-Dadinirt-8B4513?style=for-the-badge&logo=github&logoColor=white)](https://github.com/dadinirts)

![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Prisma 6](https://img.shields.io/badge/Prisma-6-2D3748?style=flat-square&logo=prisma&logoColor=white)
![Express 5](https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0B1E3D)
![Ant Design 6](https://img.shields.io/badge/Ant%20Design-6-1677FF?style=flat-square&logo=antdesign&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)
![PWA Ready](https://img.shields.io/badge/PWA-Instalable-5A0FC8?style=flat-square&logo=pwa&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Easypanel%20Ready-2496ED?style=flat-square&logo=docker&logoColor=white)

<p>
  <strong>CACAO ERP</strong> es una plataforma empresarial integral <strong>Open Source</strong> (ERP, CRM, Punto de Venta, Inventario/Kardex, PWA Móvil y API segura para Agentes de IA) desarrollada y mantenida por <strong>Dadinirt</strong> sobre <strong>PostgreSQL + Prisma ORM + React 19 + Ant Design 6</strong>.
</p>

<p>
  <a href="#-características-principales">Características</a> ·
  <a href="#-capturas-del-sistema">Pantallazos</a> ·
  <a href="#-arquitectura">Arquitectura</a> ·
  <a href="#-inicio-rápido">Inicio rápido</a> ·
  <a href="#-api-para-agentes-ia">Agentes IA</a> ·
  <a href="#-documentación">Documentación</a> ·
  <a href="#-licencia-open-source-agpl-30">Licencia AGPL-3.0</a>
</p>

</div>

---

## ✨ Características Principales

Sin bloqueos comerciales, sin paywalls y sin licencias por usuario. Todo listo para desplegar en tu propio servidor o VPS con Docker / Easypanel.

| Módulo | Capacidades clave |
| :--- | :--- |
| **📊 Dashboard Ejecutivo** | Métricas en tiempo real, tendencia de ingresos, alertas de facturación, productos bajos en stock y actividad reciente con tema **Light / Dark** y paleta **`Ctrl+K`**. |
| **🧾 Facturación, Cotizaciones y PDF** | Emisión de facturas, cotizaciones con conversión **1-clic a factura**, órdenes de venta multilínea, pagos parciales, envío real por correo (`Resend` + PDF adjunto) e impuestos configurables. |
| **🛒 Punto de Venta (POS + KDS)** | Catálogo táctil con fotos, ofertas y categorías, pedidos *Dine-in / Takeaway / Delivery*, **pantalla de cocina (KDS)**, gestión de **mesas**, apertura/cierre de **turnos** y reportes. |
| **📦 Catálogo estilo WooCommerce** | Precios regulares y de oferta con cálculo automático de margen, galería multimedia (subida local o importación por URL con anti-SSRF), atributos, duplicado, stock rápido e importación/exportación **CSV**. |
| **🤝 CRM Pipeline & Cliente 360°** | Tablero **Kanban de 7 etapas** + vista tabla, línea de tiempo de actividades, acceso rápido a WhatsApp/correo/teléfono, conversión **1-clic de Lead a Cliente** y **Perfil 360°** con KPIs financieros reales. |
| **🏭 Inventario & Kardex** | Valoración al costo y a la venta, ganancia potencial, alertas de reposición, conteo físico, ajustes trazables, movimientos históricos (Kardex) y exportación CSV. |
| **📱 PWA Instalable & Móvil** | Instalable en escritorio y móvil con *Service Worker*, pantalla *offline*, barra de navegación inferior nativa, safe-area insets (`100dvh`) y formularios adaptativos. |
| **🤖 API Segura para Agentes IA** | Endpoints `/api/agent/v1/*` con autenticación en 2 pasos (JWT de 15 min), permisos por *scopes*, *rate limit*, lista de IPs, `Idempotency-Key`, modo `dryRun`, **Kill Switch** y auditoría inmutable. |

---

## 📸 Capturas del Sistema

> Capturas reales tomadas directamente del entorno en producción de **CACAO ERP**.

### Dashboard Ejecutivo
<p align="center">
  <img src="./docs/screenshots/02-dashboard.png" alt="Dashboard Ejecutivo de CACAO ERP" width="100%" />
</p>

### Galería de Módulos

<table>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/03-pos.png" alt="Punto de Venta POS con catálogo visual y ofertas" width="100%" />
      <br />
      <sub><strong>Punto de Venta (POS)</strong> — Catálogo con fotos, ofertas, categorías, mesas, turnos y cocina (KDS)</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/04-products.png" alt="Catálogo de Productos estilo WooCommerce" width="100%" />
      <br />
      <sub><strong>Catálogo de Productos</strong> — Estilo WooCommerce con precios de oferta, stock, import/export CSV y acciones rápidas</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/06-inventory.png" alt="Centro de Inventario y Kardex" width="100%" />
      <br />
      <sub><strong>Inventario &amp; Kardex</strong> — Valoración al costo/venta, margen potencial, niveles visuales y movimientos</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/05-crm-pipeline.png" alt="Pipeline CRM Kanban" width="100%" />
      <br />
      <sub><strong>CRM Pipeline &amp; Leads</strong> — Embudo Kanban de 7 etapas, actividades y conversión directa a cliente</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <img src="./docs/screenshots/07-agent-api.png" alt="Panel de Seguridad y Auditoría para Agentes IA" width="100%" />
      <br />
      <sub><strong>API de Agentes IA</strong> — Credenciales JWT, scopes granulares, Kill Switch y auditoría en vivo</sub>
    </td>
    <td align="center" width="50%">
      <img src="./docs/screenshots/01-login.png" alt="Pantalla de inicio de sesión de CACAO ERP" width="100%" />
      <br />
      <sub><strong>Acceso Split-Screen</strong> — Marca personalizable pre-login desde Configuración de Empresa</sub>
    </td>
  </tr>
</table>

### Experiencia Móvil & PWA Instalable
<p align="center">
  <img src="./docs/screenshots/08-mobile-pwa.png" alt="Vista móvil PWA de CACAO ERP con barra inferior e instalación" width="300" />
  <br />
  <sub><strong>PWA Móvil</strong> — Prompt nativo de instalación, navegación inferior táctil y diseño responsivo completo</sub>
</p>

---

## 🏗️ Arquitectura

```mermaid
flowchart LR
    U["Web / PWA Móvil"] --> N["Nginx + React 19 (Ant Design 6)"]
    A["Agentes IA / Automatización"] -->|JWT 15m + Scopes| API["Express 5 + TypeScript"]
    N -->|REST + Bearer / Cookies| API
    API --> P["Prisma ORM 6"]
    P --> DB[("PostgreSQL 16")]
    API --> FS[("Volumen /app/uploads\nImágenes y PDFs")]
    API --> M["Resend Email\nPDF Adjunto"]
```

---

## 🧰 Stack Tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Base de datos** | PostgreSQL 16 (nativo en Easypanel o contenedor Docker) |
| **ORM & Migraciones** | Prisma ORM v6 (`backend/prisma/schema.prisma`, migraciones `0001`–`0004`) |
| **Backend** | Node.js ≥ 20.9, Express 5, TypeScript, JWT, `bcryptjs`, Pug, `Resend`, `express-rate-limit` |
| **Frontend** | React 19, Vite 8, TypeScript, Ant Design 6, Redux Toolkit, Recharts |
| **PWA** | Web App Manifest, Service Worker (sin cachear `/api/*`), fallback `offline.html`, iconos maskable |
| **Despliegue** | Docker multi-stage (`backend/Dockerfile`, `frontend/Dockerfile`) + `docker-compose.yml` + Easypanel |

---

## 📂 Estructura del Repositorio

```text
.
├── backend/                     # API REST (Express 5 + Prisma 6 + PostgreSQL)
│   ├── prisma/
│   │   ├── migrations/          # 0001_init, 0002_sale_price, 0003_agent_api, 0004_full_erp_crm
│   │   ├── schema.prisma        # Esquema relacional completo + tablas de Agentes IA y CRM
│   │   └── seed.ts              # Seed idempotente (admin, settings, impuestos, métodos de pago)
│   ├── scripts/                 # Utilidades de build y carga de datos demo
│   ├── src/                     # Controladores, middlewares, rutas (/api y /api/agent/v1), servicios
│   └── Dockerfile               # Multi-stage (Node + OpenSSL + fontconfig)
├── frontend/                    # SPA + PWA (React 19 + Vite 8 + Ant Design 6 + Redux)
│   ├── public/                  # manifest.webmanifest, sw.js, offline.html, favicon.svg, icons/
│   ├── src/                     # Módulos UI, POS, CRM, Inventario, Command Palette, Agentes IA
│   ├── nginx.conf               # SPA fallback + headers PWA
│   └── Dockerfile               # Multi-stage (Node -> Nginx Alpine)
├── shared/types/                # Tipos TypeScript compartidos (@shared/*)
├── docs/
│   ├── assets/banner.png        # Banner oficial del repositorio (CACAO ERP + Dadinirt)
│   ├── screenshots/             # Pantallazos reales de producción
│   ├── AGENT_API.md             # Especificación de seguridad y uso de /api/agent/v1
│   ├── DEPLOY_EASYPANEL.md      # Guía paso a paso para VPS con Easypanel
│   ├── POSTGRES_MIGRATION.md    # Mapa MongoDB/Mongoose -> PostgreSQL/Prisma
│   ├── PRODUCT_MANAGEMENT.md    # Gestión de productos e imágenes (local + nube)
│   ├── 00-idurar-analysis.md    # Análisis técnico del repo base
│   └── original/                # Documentación histórica upstream
├── docker-compose.yml           # Entorno local completo (Postgres + Backend + Frontend)
├── .env.example                 # Variables de entorno de referencia (sin secretos)
├── NOTICE                       # Titularidad Dadinirt, resumen de mejoras y atribución upstream
└── LICENSE                      # Texto oficial completo GNU AGPL-3.0
```

---

## 🚀 Inicio Rápido

### Opción A — Docker Compose (Recomendado)

```bash
git clone https://github.com/dadinirts/cacaco-erp.git
cd cacaco-erp
cp .env.example .env
# Ajusta POSTGRES_PASSWORD, JWT_SECRET, ADMIN_EMAIL y ADMIN_PASSWORD en .env
docker compose up --build
```

- **Frontend / PWA:** `http://localhost:8080`
- **Backend API:** `http://localhost:8888`
- **Healthcheck:** `http://localhost:8888/api/health`

Las migraciones (`prisma migrate deploy`) y el *seed* inicial idempotente corren automáticamente al iniciar el backend. Para cargar datos demo de catálogo:

```bash
docker compose exec backend npm run seed:demo
```

### Opción B — Desarrollo Local (Sin Docker)

1. Configura `DATABASE_URL` y `JWT_SECRET` en `backend/.env` apuntando a tu PostgreSQL 16 local.
2. **Backend:**
   ```bash
   cd backend
   npm install
   npx prisma migrate deploy
   npm run prisma:seed
   npm run dev
   ```
3. **Frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## 🤖 API para Agentes IA (`/api/agent/v1`)

**CACAO ERP** incluye una API dedicada para integrar asistentes y automatizaciones con controles de seguridad de grado administrativo:

- **Autenticación en 2 pasos:** `POST /api/agent/v1/auth/token` intercambia `clientId` + `clientSecret` (almacenado con hash) por un **JWT de 15 minutos**.
- **Principio de menor privilegio:** permisos granulares por *scope* (`read:all`, `write:crm`, `write:catalog`, `write:sales`, `write:inventory`, `admin:delete`, etc.).
- **Protección operativa:** *rate limiting* por agente, lista blanca de IPs, `Idempotency-Key`, modo de simulación `?dryRun=true`, cabecera `X-Confirm-Action: true` obligatoria para `DELETE`.
- **Control instantáneo:** **Kill Switch** por agente y registro inmutable de auditoría visible desde **Settings → Agentes IA**.

Consulta la guía completa en [`docs/AGENT_API.md`](./docs/AGENT_API.md).

---

## 📚 Documentación

| Documento | Descripción |
| :--- | :--- |
| [`docs/AGENT_API.md`](./docs/AGENT_API.md) | Endpoints, scopes JWT, seguridad y ejemplos para Agentes IA |
| [`docs/DEPLOY_EASYPANEL.md`](./docs/DEPLOY_EASYPANEL.md) | Despliegue en producción con Docker y Easypanel |
| [`docs/POSTGRES_MIGRATION.md`](./docs/POSTGRES_MIGRATION.md) | Migración completa de MongoDB/Mongoose a PostgreSQL + Prisma |
| [`docs/PRODUCT_MANAGEMENT.md`](./docs/PRODUCT_MANAGEMENT.md) | Catálogo estilo WooCommerce, precios de oferta y carga de imágenes |
| [`docs/00-idurar-analysis.md`](./docs/00-idurar-analysis.md) | Análisis técnico de la base upstream original |
| [`NOTICE`](./NOTICE) | Aviso legal de titularidad **Dadinirt**, mejoras propias y atribución |

---

## 🧪 Comandos de Verificación

```bash
# Backend
cd backend && npm run typecheck && npm run build

# Frontend
cd frontend && npm run typecheck && npm run build && npm test
```

---

## ⚖️ Licencia Open Source (AGPL-3.0)

**CACAO ERP** — **Copyright © 2026 [Dadinirt](https://github.com/dadinirts)**

Este proyecto es **software libre y de código abierto (Open Source)**, publicado bajo la licencia **[GNU Affero General Public License v3.0 (AGPL-3.0)](./LICENSE)**. **Dadinirt** es el titular y mantenedor del código fuente y las extensiones de **CACAO ERP**.

| ✅ Permitido | 📋 Condiciones | ⚠️ Aviso |
| :--- | :--- | :--- |
| Uso comercial y privado | Mantener los avisos de copyright y licencia ([`LICENSE`](./LICENSE) y [`NOTICE`](./NOTICE)) | Sin garantía expresa o implícita |
| Estudio, modificación y *fork* | Documentar modificaciones realizadas | Los trabajos derivados deben usar **AGPL-3.0** |
| Distribución y *self-hosting* | **Cláusula de red (§13):** si operas una versión modificada en servidor/SaaS para terceros, debes ofrecer el código fuente completo a tus usuarios | Atribución upstream conservada |

> **Atribución upstream:** la estructura inicial del proyecto deriva de [`idurar/idurar-erp-crm`](https://github.com/idurar/idurar-erp-crm) (licenciado originalmente bajo GNU AGPL-3.0). Consulta [`NOTICE`](./NOTICE) para el detalle de titularidad, resumen de cambios propios de **Dadinirt** y avisos legales completos.

---

<div align="center">
  <a href="https://github.com/dadinirts">
    <img src="./docs/assets/dadinirt-badge.png" alt="Dadinirt" height="44" />
  </a>
  <br /><br />
  <sub>Hecho con 💙 y cacao por <a href="https://github.com/dadinirts"><strong>Dadinirt</strong></a> · Licencia <a href="./LICENSE"><strong>GNU AGPL-3.0</strong></a></sub>
</div>
