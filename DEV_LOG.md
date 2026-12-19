# DEV_LOG.md — Registro de Cambios ERPNICAOS

> Bitácora técnica viva del proyecto **ERPNICAOS** (Sistema Web Opción C: Landing Comercial + Mini App Integrada con CRM, Catálogo Digital y Cotizador NIO/USD).
> Regla: Registrar cada cambio relevante con fecha, alcance, archivos afectados, estado y pendientes para mantener contexto completo entre sesiones.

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
- **Incidencia detectada:**
  - El `git push -u origin main` devolvió `403: Write access to repository not granted` porque el fine-grained PAT requiere el permiso `Contents: Read and write` (además de `Administration: Read and write`).
- **Archivos:** `.gitignore`, `.git/` (local)
- **Estado:** Repo creado; pendiente de `git push` cuando el token tenga `Contents: Read and write`.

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
