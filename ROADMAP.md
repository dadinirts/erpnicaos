# ROADMAP.md — Hoja de Ruta ERPNICAOS

> Plan de evolución del **Sistema Web ERPNICAOS (Opción C: Landing Comercial + Mini App Integrada CRM + Catálogo Digital)**.
> Este documento muestra qué ya se hizo, qué está en curso y qué sigue.

---

## Fase 0 — Preparación, Skills y Especificación *(Completada)*
- [x] Instalación local (solo para este proyecto) de skills: `ui-ux-pro-max`, `frontend-design`, `impeccable`, `webapp-testing`, `vercel-react-best-practices` y suite `superpowers` (15 skills SDD + TDD).
- [x] Inicialización de Git local (`main`), `.gitignore` seguro y commit inicial `efc8b43`.
- [x] Creación del repositorio privado en GitHub: `dadinirts/erpnicaos`.
- [x] Entrevista `/grill-me` y redacción de `SPEC.md` (con regla de cero datos inventados).
- [x] Creación de documentación viva: `DEV_LOG.md` y `ROADMAP.md`.

## Bloqueo / Aprobación actual *(Completada)*
- [x] Confirmar permiso **`Contents: Read and write`** en el token de GitHub y completar `git push -u origin main`.
- [x] Aprobación final de `SPEC.md` por parte del usuario antes de escribir código.
- [ ] *(Opcional)* Cargar `Insumos_Empresa/` si se desea crear `.agents/skills/marca-[empresa]/SKILL.md` con guía de marca oficial.

---

## Fase 1 — Base Técnica y Modelo de Datos (MVP) *(Completada)*
- [x] Scaffold de Next.js (App Router) + TypeScript + Tailwind CSS (tokens claro/oscuro).
- [x] Configuración de SQLite nativo (`node:sqlite`) con esquema compatible con Supabase/PostgreSQL:
  - `settings` (marca, WhatsApp dinámico, tipo de cambio NIO/USD, IVA 15%, webhook n8n)
  - `catalog_items` (productos/servicios reales)
  - `leads` (pipeline CRM)
  - `quotes` y `quote_items` (cotizaciones duales NIO/USD)
  - `n8n_logs` (registro de eventos para Semana 4)
- [x] API Routes base (`/api/settings`, `/api/catalog`, `/api/catalog/[id]`, `/api/leads`, `/api/leads/[id]`, `/api/quotes`).
- [x] Tests unitarios de lógica financiera (subtotal, descuento `%`/fijo, IVA 15% por ítem, conversión NIO/USD) — 8/8 pasando.
- [ ] Autenticación básica para `/admin/**` *(movida al inicio de Fase 3 junto al dashboard administrativo)*.

---

## Fase 2 — Landing Comercial, Catálogo y Cotizador *(Completada)*
- [x] **Landing Comercial (`/`)**: hero orientado a conversión, propuesta de valor con marca dinámica, acceso a catálogo/cotizador, CTA WhatsApp dinámico y formulario de captura conectado a `/api/leads`.
- [x] **Catálogo Digital (`/catalogo`)**: búsqueda, filtros por tipo/categoría, precios duales NIO/USD, estado vacío limpio cuando no hay ítems cargados.
- [x] **Cotizador NIO/USD con carrito (`/cotizador`)**: cantidades, moneda display, descuentos opcionales, IVA configurable por ítem, captura de lead, guardado automático en CRM y generación de enlace `wa.me` con resumen exacto.

---

## Hardening Fases 1–2 *(Completado)*
- [x] Auth administrativa (`ADMIN_TOKEN` / cookie httpOnly firmada) y sanitización de `GET /api/settings` público (**A1**).
- [x] ESLint configurado con `eslint-config-next` pasando limpio (**A2**).
- [x] Cotizaciones en transacción atómica SQLite con `quote_number` único `COT-YYYY-NNNNNN` (**A3**).
- [x] Consistencia de redondeo en centavos enteros (**M1**), `.finite()` + email (**M2/B5**), n8n con `finally` + URL redactada (**M3**), HTTP `400`/`409` (**M4**), `engines >=22.5.0` (**M5**), tests de API (**B2**) y `.gitignore` (**B4**).

---

## Fase 3 — Dashboard Administrativo, Importación y Mini CRM
- [ ] **Gestión de Catálogo (`/admin/catalogo`)**: CRUD manual + importación masiva **CSV** y **Excel (`.xlsx`)** con descarga de plantilla vacía y validación fila por fila.
- [ ] **Mini CRM (`/admin/crm`)**: pipeline (`Nuevo` → `Contactado` → `Cotizado` → `Negociación` → `Ganado` / `Perdido`), detalle de lead, notas y cotizaciones vinculadas.
- [ ] **Configuración (`/admin/configuracion`)**: identidad de marca (`ERPNICAOS`), logo/colores, número WhatsApp `+505` dinámico, tipo de cambio NIO/USD, IVA y configuración de webhook n8n.

---

## Fase 4 — QA, Auditoría Visual y Seguridad
- [ ] Pruebas E2E con Playwright (`webapp-testing`) sobre flujo completo: importación → catálogo → cotizador → CRM → WhatsApp link.
- [ ] Auditoría visual y de accesibilidad con `impeccable` (contraste claro/oscuro, responsive móvil/desktop).
- [ ] Revisión de rendimiento con `vercel-react-best-practices`.

---

## Fase 5 — Producción (Supabase) e Integración n8n (Semana 4)
- [ ] Migración de esquema local SQLite → Supabase (PostgreSQL + Auth).
- [ ] Definición del **contrato JSON final para n8n** (actualmente `TBD`).
- [ ] Conexión real del adaptador `lib/integrations/n8n.ts` al webhook productivo con logs de estado.
- [ ] Despliegue productivo y verificación post-lanzamiento.

---

## Leyenda de estado
- `[x]` Completado
- `[ ]` Pendiente
