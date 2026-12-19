# DEV_LOG.md — Registro de Cambios ERPNICAOS

> Bitácora técnica viva del proyecto **ERPNICAOS** (Sistema Web Opción C: Landing Comercial + Mini App Integrada con CRM, Catálogo Digital y Cotizador NIO/USD).
> Regla: Registrar cada cambio relevante con fecha, alcance, archivos afectados, estado y pendientes para mantener contexto completo entre sesiones.

---

## [2026-12-18] — Hardening de robustez y seguridad (Auditoría Fases 1–2)

- **Tipo:** Seguridad / Calidad / Robustez
- **Qué se hizo:**
  - **A1 (Auth administrativa):** Creación de `src/lib/auth.ts` (cookie `httpOnly` firmada con HMAC-SHA256 + soporte `Authorization: Bearer <ADMIN_TOKEN>`) y rutas `POST /api/auth/login` y `POST /api/auth/logout`. Protegidos `GET /api/leads`, `PATCH /api/leads/[id]`, `GET /api/quotes`, `POST/PATCH/DELETE /api/catalog*` y `PATCH /api/settings` (`401` sin sesión). `GET /api/settings` público ahora está sanitizado (no expone `n8n_webhook_url` ni `n8n_enabled`). `GET /api/catalog` público solo devuelve ítems activos.
  - **A2 (ESLint funcional):** Instalación de `eslint`, `eslint-config-next@15.3.0` y `@eslint/eslintrc` + `eslint.config.mjs`.
  - **A3 (Cotizaciones atómicas y número único):** `POST /api/quotes` ahora envuelve `leads` + `quotes` + `quote_items` en transacción SQLite (`BEGIN IMMEDIATE` / `COMMIT` / `ROLLBACK`) y genera `quote_number` único basado en ID (`COT-YYYY-NNNNNN`).
  - **M1 (Consistencia de redondeo):** `src/lib/pricing.ts` distribuye descuentos en centavos enteros (mayor resto) y calcula IVA/totales por línea garantizando `sum(line_total) === totalDisplay`.
  - **M2 + B5 (Validación estricta):** `src/lib/validation.ts` añade `.finite()` y límites máximos a todos los números y valida formato `.email()` cuando el correo no está vacío.
  - **M3 (Integración n8n robusta):** `src/lib/integrations/n8n.ts` limpia `setTimeout` en `finally`, redacta query params/credenciales en `n8n_logs.webhook_url` y las rutas esperan el resultado acotado (`await`, máximo 5s sin bloquear guardado).
  - **M4 (Códigos HTTP correctos):** `src/lib/http.ts` (`parseJsonBody`) devuelve `400` en JSON malformado; `PATCH /api/catalog/[id]` devuelve `409` en SKU duplicado.
  - **M5 (Requisito de Node):** `"engines": { "node": ">=22.5.0" }` declarado en `package.json` para `node:sqlite`.
  - **B2 (Tests de regresión y seguridad):** Añadidos `src/lib/validation.test.ts` y `src/app/api/hardening.test.ts`, además de regresión M1 en `src/lib/pricing.test.ts` (16 tests totales).
  - **B4 (`.gitignore`):** Añadidos `*.tsbuildinfo` y `next-env.d.ts`.
- **Pendientes dejados intencionalmente para Fase 3:**
  - **B1:** Aplicar dinámicamente `primary_color`, `secondary_color`, `logo_url` y `whatsapp_template` junto a `/admin/configuracion`.
  - **B3:** Validación/limpieza de ítems obsoletos en carrito `localStorage` junto al CRUD de `/admin/catalogo`.
- **Verificación:**
  - `npm run typecheck`: **0 errores**
  - `npm test`: **16/16 passed** (3 suites)
  - `npm run lint`: **0 errores, 0 warnings**
  - `npm run build`: **OK** (12 rutas)
- **Estado:** Completado y listo para Fase 3.

---

## [2026-12-18] — Fase 2 completada: Landing Comercial, Catálogo Digital y Cotizador NIO/USD

- **Tipo:** Implementación / Frontend Comercial
- **Qué se hizo:**
  - **Navegación global y carrito persistente:** `src/components/cart-provider.tsx` (`localStorage`) + `src/components/navbar.tsx` con badge de cantidad y menú móvil responsive.
  - **Landing Comercial (`/`):** hero orientado a conversión con marca dinámica desde `settings`, CTA condicional de WhatsApp (solo enlaza `wa.me` cuando hay número real configurado), estado operativo real desde SQLite y formulario de captura/calificación (`src/components/lead-form.tsx`) conectado a `POST /api/leads`.
  - **Catálogo Digital (`/catalogo`):** búsqueda en vivo, filtros por tipo (`producto` | `servicio`) y categoría, selector de moneda `NIO / USD`, estado vacío limpio cuando no hay ítems (cero datos inventados) y botón para agregar al cotizador.
  - **Cotizador NIO/USD con carrito (`/cotizador`):** edición de cantidades, cambio de moneda, descuentos opcionales (`%` o monto fijo), cálculo en vivo con `calculateQuoteTotals` e IVA 15% por ítem, confirmación autoritativa vía `POST /api/quotes` y enlace dinámico `wa.me` con el resumen exacto.
  - **Despliegue local en vivo:** servidor de desarrollo activo en `http://localhost:3000`.
- **Verificación:**
  - `npm test`: **8/8 passed**
  - `npm run typecheck`: **0 errores**
  - `npm run build`: **OK** (`/`, `/catalogo`, `/cotizador` y APIs compiladas)
- **Archivos principales:** `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/catalogo/page.tsx`, `src/app/cotizador/page.tsx`, `src/components/cart-provider.tsx`, `src/components/navbar.tsx`, `src/components/lead-form.tsx`, `src/components/catalog-client.tsx`, `src/components/quoter-client.tsx`.
- **Estado:** Completada y corriendo localmente en `http://localhost:3000`.

---

## [2026-12-18] — Fase 1 completada: Base técnica Next.js + SQLite + TDD + API Routes

- **Tipo:** Implementación / Backend & Base Frontend
- **Qué se hizo:**
  - Scaffold de **Next.js 15 (App Router) + TypeScript + Tailwind CSS v4** sin tocar `.agents/` ni docs.
  - Configuración de base de datos local con **SQLite nativo (`node:sqlite`, `DatabaseSync`)** en `data/erpnicaos.db` (excluida en `.gitignore`), con esquema relacional compatible con Supabase/PostgreSQL: `settings`, `catalog_items`, `leads`, `quotes`, `quote_items` y `n8n_logs`.
  - Regla **cero datos inventados** respetada: `catalog_items`, `leads` y `quotes` inician vacíos; `whatsapp_number` y `exchange_rate_nio_usd` inician sin valores ficticios (`''` / `null`).
  - Motor financiero puro en `src/lib/pricing.ts` desarrollado con TDD (`src/lib/pricing.test.ts` — 8/8 tests pasando): subtotal, descuentos (`%` o monto fijo), IVA 15% por ítem y conversión dual `NIO / USD`.
  - Constructor dinámico de WhatsApp (`src/lib/integrations/whatsapp.ts`) y adaptador desacoplado no bloqueante para n8n (`src/lib/integrations/n8n.ts`).
  - API Routes REST con validación Zod: `/api/settings`, `/api/catalog`, `/api/catalog/[id]`, `/api/leads`, `/api/leads/[id]`, `/api/quotes`.
  - Shell UI inicial (`src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`) con soporte modo claro/oscuro y métricas reales desde SQLite.
- **Verificación:**
  - `npm test`: **8/8 passed** (`vitest run`)
  - `npm run typecheck`: **0 errores** (`tsc --noEmit`)
  - `npm run build`: **OK** (compilación de producción completa en Next.js 15.5.31)
- **Archivos principales:** `package.json`, `tsconfig.json`, `next.config.ts`, `postcss.config.mjs`, `vitest.config.ts`, `src/types/domain.ts`, `src/lib/db.ts`, `src/lib/validation.ts`, `src/lib/pricing.ts`, `src/lib/pricing.test.ts`, `src/lib/integrations/*`, `src/app/api/**`, `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`.
- **Estado:** Completada y lista para iniciar Fase 2.

---

## [2026-12-18] — Inicialización de documentación viva (`DEV_LOG.md` y `ROADMAP.md`)

- **Tipo:** Documentación
- **Qué se hizo:**
  - Creación de `DEV_LOG.md` para llevar trazabilidad exacta de cada cambio realizado.
  - Creación de `ROADMAP.md` con fases, hitos y estado real (hecho, en curso y por hacer).
- **Archivos:** `DEV_LOG.md`, `ROADMAP.md`
- **Estado:** Completado en local (pendiente confirmación de `git push` según permisos del token).

---

## [2026-12-18] — Especificación funcional cerrada vía `/grill-me` (`SPEC.md`)

- **Tipo:** Arquitectura / Especificación
- **Qué se hizo:**
  - Entrevista de 8 preguntas para cerrar el alcance exacto del MVP.
  - Creación de `SPEC.md` con la regla estricta de **cero datos inventados**.
- **Decisiones clave registradas:**
  - **Objetivo #1:** Generar y calificar leads hacia WhatsApp y registrarlos en el Mini CRM interno.
  - **Módulos MVP:** Landing Comercial + Catálogo Digital + Cotizador NIO/USD con carrito + Mini CRM (pipeline) + Dashboard de administración.
  - **Catálogo real:** Gestión manual + importación masiva CSV y Excel (`.xlsx`) con validación (inicia vacío).
  - **Finanzas:** IVA 15% configurable por producto/servicio, descuentos opcionales (`%` o monto fijo) y tipo de cambio NIO/USD editable desde el Dashboard.
  - **WhatsApp:** Número `+505` dinámico desde Configuración (enlace `wa.me` con resumen prellenado).
  - **n8n (Semana 4):** Contrato JSON marcado como `TBD`; adaptador desacoplado y webhook configurable.
  - **Identidad visual:** `ERPNICAOS` (configurable desde Dashboard), estética SaaS B2B limpia, modo claro/oscuro.
  - **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS + API Routes + SQLite (local) / Supabase (producción).
- **Archivos:** `SPEC.md`
- **Estado:** Esperando aprobación explícita del usuario antes de escribir código.

---

## [2026-12-18] — Creación del repositorio remoto en GitHub e inicialización de Git

- **Tipo:** Infraestructura / Git
- **Qué se hizo:**
  - Validación del fine-grained token de GitHub para la cuenta `dadinirts` (sin imprimir ni guardar el token en Git).
  - Creación del repositorio privado en GitHub: `https://github.com/dadinirts/erpnicaos`.
  - `git init -b main` en el workspace, creación de `.gitignore` seguro (bloquea `.env*`, `*token*.txt`, claves, `node_modules/`, builds).
  - Primer commit local `efc8b43` (`chore: initial setup with local skills and secure .gitignore`) con 324 archivos.
  - Configuración limpia de remoto `origin` (`https://github.com/dadinirts/erpnicaos.git`, sin credenciales incrustadas).
- **Resolución:**
  - Permiso `Contents: Read and write` habilitado en el token.
  - `git push -u origin main` ejecutado con éxito (`efc8b43` y `1954b84` publicados en `origin/main` sin guardar el token en `.git/config`).
- **Archivos:** `.gitignore`, `.git/` (local)
- **Estado:** Completado y sincronizado con GitHub.

---

## [2026-12-18] — Instalación local de Skills del proyecto (únicamente en este workspace)

- **Tipo:** Entorno de desarrollo / Skills
- **Qué se hizo:**
  - Verificación de skills globales y locales (ninguna de las solicitadas estaba instalada).
  - Instalación estrictamente local en `.agents/skills/` (sin modificar configuración global):
    - `ui-ux-pro-max` (`nextlevelbuilder/ui-ux-pro-max-skill`)
    - `frontend-design` (`anthropics/skills`)
    - `impeccable` (`pbakaus/impeccable`)
    - `webapp-testing` (`anthropics/skills`)
    - `vercel-react-best-practices` (`vercel-labs/agent-skills`)
    - `superpowers` (15 skills SDD + TDD desde `obra/superpowers`)
- **Pendiente relacionado:** Carpeta `Insumos_Empresa/` (Book de Creatividad / diagnóstico Sesión 1) no existe aún en el workspace; por regla de cero datos inventados no se creó `.agents/skills/marca-[empresa]/SKILL.md`.
- **Archivos:** `.agents/skills/**`
- **Estado:** Completado y verificado.
