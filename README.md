# IDURAR ERP/CRM — Fork con PostgreSQL (Prisma) + Easypanel

Fork de [idurar/idurar-erp-crm](https://github.com/idurar/idurar-erp-crm) donde **MongoDB / Mongoose** fue reemplazado completamente por **PostgreSQL** usando **Prisma ORM**, manteniendo intacto el frontend en **React + Vite + Ant Design + Redux** y dejando todo listo para despliegue en **VPS con Easypanel (Docker)**.

> **Licencia:** Este proyecto conserva la licencia **AGPL-3.0** (ver [`LICENSE`](./LICENSE)). Si despliegas una versión modificada en red para terceros, debes respetar los términos de copyleft de AGPL-3.0.

---

## Stack Tecnológico

- **Base de datos:** PostgreSQL 16 (nativo en Easypanel o Docker local)
- **ORM y migraciones:** Prisma ORM v6 (`backend/prisma/schema.prisma`)
- **Backend:** Node.js ≥ 20, Express 5, TypeScript, JWT, Pug + `html-pdf`
- **Frontend:** React 19, Vite 8, TypeScript, Ant Design 6, Redux Toolkit (sin cambios de UI)
- **Despliegue:** Docker multi-stage (`backend/Dockerfile`, `frontend/Dockerfile`) + `docker-compose.yml`

---

## Estructura del Repositorio

```text
.
├── backend/                  # API REST (Express + Prisma + PostgreSQL)
│   ├── prisma/
│   │   ├── migrations/       # Migración SQL inicial (0001_init)
│   │   ├── schema.prisma     # 20 entidades + 4 tablas hijas relacionales
│   │   └── seed.ts           # Seed idempotente (admin, settings, IVA, modo de pago)
│   ├── src/                  # Controladores, middlewares, rutas, servicios y config
│   └── Dockerfile            # Build multi-stage (node:22-slim + OpenSSL + fontconfig)
├── frontend/                 # SPA React + Vite + Ant Design + Redux
│   ├── nginx.conf            # Configuración Nginx con fallback SPA
│   └── Dockerfile            # Build multi-stage (node:22-alpine -> nginx:alpine)
├── shared/types/             # Tipos TypeScript compartidos (@shared/*)
├── docs/
│   ├── original/             # Documentación original de IDURAR (00..14)
│   ├── 00-idurar-analysis.md # Análisis técnico completo del repo origen
│   ├── POSTGRES_MIGRATION.md # Mapa Mongoose -> Prisma/PostgreSQL y guía de migraciones
│   └── DEPLOY_EASYPANEL.md   # Guía paso a paso para VPS con Easypanel
├── docker-compose.yml        # Entorno local completo (Postgres + Backend + Frontend)
├── .env.example              # Plantilla de variables de entorno (sin secretos reales)
└── LICENSE                   # AGPL-3.0
```

---

## Arranque rápido en local

### Opción A — Docker Compose (recomendado)
```bash
cp .env.example .env
# Ajusta POSTGRES_PASSWORD y JWT_SECRET en .env
docker compose up --build
```
- **Frontend:** `http://localhost:8080`
- **Backend API:** `http://localhost:8888`
- **Healthcheck:** `http://localhost:8888/api/health`

Para ejecutar el seed inicial una vez levantado el contenedor:
```bash
docker compose exec backend npm run prisma:seed
```

### Opción B — Desarrollo manual sin Docker
1. Levanta un PostgreSQL local y configura `backend/.env` con `DATABASE_URL` y `JWT_SECRET`.
2. Backend:
   ```bash
   cd backend
   npm install
   npx prisma migrate deploy
   npm run prisma:seed
   npm run dev
   ```
3. Frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

---

## Documentación

- [Análisis del repositorio origen (`docs/00-idurar-analysis.md`)](./docs/00-idurar-analysis.md)
- [Guía de migración MongoDB → PostgreSQL (`docs/POSTGRES_MIGRATION.md`)](./docs/POSTGRES_MIGRATION.md)
- [Guía de despliegue en Easypanel (`docs/DEPLOY_EASYPANEL.md`)](./docs/DEPLOY_EASYPANEL.md)
- [Documentación original de IDURAR (`docs/original/`)](./docs/original/)
