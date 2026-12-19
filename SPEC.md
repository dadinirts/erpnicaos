# SPEC.md — Sistema Web ERPNICAOS (Opción C)

> **Estado:** Borrador para aprobación (NO escribir código hasta que el usuario apruebe este documento).
> **Regla estricta:** Cero datos inventados. No existen tarifas, productos, números telefónicos ni clientes ficticios en el sistema; toda la información comercial es dinámica y administrable desde el Dashboard.

---

## 1. Visión y Objetivo Comercial

- **Marca:** `ERPNICAOS` *(configurable dinámicamente desde el Dashboard: nombre, logo, colores, contacto)*.
- **Mercado:** Nicaragua (soporte dual de moneda **NIO / C\$** y **USD / \$**).
- **Tipo de sistema:** **Opción C — Landing Comercial + Mini App Integrada** (Catálogo Digital + Cotizador NIO/USD con carrito + Mini CRM interno + Dashboard de configuración e importación).
- **Objetivo comercial #1:** Generar y calificar leads desde la Landing y el Catálogo Digital hacia **WhatsApp**, registrando automáticamente cada lead y cotización en el **Mini CRM interno**.

---

## 2. Arquitectura y Stack Técnico

- **Framework:** Next.js (App Router) + TypeScript.
- **Estilos:** Tailwind CSS con tokens semánticos y soporte **modo claro / oscuro**.
- **Backend / API:** Next.js Route Handlers (`app/api/**`).
- **Base de datos:**
  - **Desarrollo local:** SQLite (ej. mediante Prisma o Drizzle ORM).
  - **Producción:** Supabase (PostgreSQL), manteniendo el esquema relacional compatible para migración directa.
- **Importación de archivos:** Soporte para lectura y validación de **CSV** y **Excel (`.xlsx`)** desde el Dashboard (ej. SheetJS / `xlsx` o librería equivalente validada en el plan técnico).
- **Skills de diseño y calidad a aplicar al implementar:**
  - `ui-ux-pro-max`, `frontend-design`, `impeccable` (diseño visual, jerarquía, contraste y pulido).
  - `vercel-react-best-practices` (rendimiento React/Next.js y Server/Client Components).
  - `test-driven-development` + `webapp-testing` (pruebas unitarias y verificación E2E con Playwright).

---

## 3. Módulos y Requisitos Funcionales

### 3.1 Landing Comercial (`/`)
- Presentación de propuesta de valor de `ERPNICAOS` (textos e identidad editables desde Configuración).
- Acceso directo al **Catálogo Digital**, al **Cotizador NIO/USD** y al CTA principal hacia **WhatsApp** (habilitado dinámicamente solo cuando exista un número válido configurado en el Dashboard; si no está configurado, redirige al formulario de captura).
- Formulario de captura y calificación de lead conectado a la API y al Mini CRM interno.
- Diseño responsive mobile-first con soporte claro/oscuro.

### 3.2 Catálogo Digital Interactivo (`/catalogo`)
- Listado y búsqueda/filtrado por categoría, tipo (`producto` | `servicio`) y estado (`activo` | `inactivo`).
- Visualización de precios en **NIO** y **USD** usando el **tipo de cambio vigente** configurado en el Dashboard.
- Si el catálogo está vacío (estado inicial limpio sin datos inventados), muestra un estado vacío claro con enlace al Dashboard para cargar items.
- Acción **Agregar al cotizador / carrito**.

### 3.3 Cotizador NIO/USD con Carrito (`/cotizador` o drawer integrado)
- Selección de moneda de visualización/emisión (**NIO** o **USD**).
- Edición de cantidades y eliminación de ítems.
- Cálculo automático y transparente en servidor y cliente:
  - **Subtotal** por ítem y total.
  - **Descuentos opcionales:** porcentaje (`%`) o monto fijo (configurable en la cotización).
  - **IVA (Nicaragua 15%):** configurable **por producto/servicio** (`aplica_iva: boolean`, porcentaje configurable globalmente con valor inicial `15%`).
  - **Total dual:** equivalente en `NIO` y `USD` según el tipo de cambio editable.
- Captura de datos del lead (nombre, empresa, teléfono/WhatsApp, email opcional, ciudad opcional, notas).
- Al confirmar la cotización:
  1. Se guarda el **lead** y la **cotización** en base de datos (visible de inmediato en el Mini CRM).
  2. Se genera el enlace `https://wa.me/<numero_dinamico>?text=<mensaje_codificado>` con el resumen real de ítems, subtotal, descuento, IVA y total NIO/USD.
  3. Se dispara el adaptador de integración hacia **n8n** *(si hay webhook configurado; ver Sección 5)*.

### 3.4 Mini CRM Interno (`/admin/crm`)
- Pipeline de leads por etapas: `Nuevo` → `Contactado` → `Cotizado` → `Negociación` → `Ganado` / `Perdido`.
- Vista de detalle de lead: datos de contacto, historial de notas, cotizaciones asociadas y acceso directo a WhatsApp.
- Cambio de estado, búsqueda, filtros y actualización de notas.

### 3.5 Gestión de Catálogo e Importación (`/admin/catalogo`)
- **CRUD manual** de productos y servicios:
  - `sku` / código (opcional o único), `nombre`, `descripcion`, `tipo` (`producto` | `servicio`), `categoria`, `precio_base`, `moneda_base` (`NIO` | `USD`), `aplica_iva` (`boolean`), `activo` (`boolean`), `imagen_url` (opcional).
- **Importación masiva por CSV y Excel (`.xlsx`):**
  - Descarga de plantilla vacía de ejemplo (solo encabezados, sin datos falsos).
  - Carga de archivo → vista previa y validación fila por fila (campos requeridos, valores numéricos, moneda válida, `aplica_iva`) → reporte de errores antes de confirmar importación.
  - Opción de crear o actualizar registros por `sku`/código.

### 3.6 Configuración Dinámica del Sistema (`/admin/configuracion`)
- **Identidad de marca:** nombre comercial (`ERPNICAOS` por defecto), URL/carga de logo, colores de acento, datos de contacto y correo.
- **WhatsApp oficial dinámico:** número con código de país (ej. `505...`), vacío por defecto hasta que el usuario lo registre; plantilla de mensaje opcional.
- **Parámetros financieros:** tipo de cambio `NIO` por `1 USD` (editable; requerido para conversión dual), porcentaje de IVA configurable (default `15%`).
- **Integración n8n:** URL de webhook opcional (inactiva por defecto hasta definir contrato en Semana 4).

---

## 4. Modelo de Datos Inicial (Conceptual)

| Entidad | Campos principales |
| :--- | :--- |
| `settings` | `id`, `brand_name`, `logo_url`, `primary_color`, `secondary_color`, `contact_email`, `whatsapp_number`, `whatsapp_template`, `exchange_rate_nio_usd`, `default_iva_rate` (`0.15`), `n8n_webhook_url`, `n8n_enabled`, `updated_at` |
| `catalog_items` | `id`, `sku`, `name`, `description`, `type`, `category`, `base_price`, `base_currency`, `taxable` (`aplica_iva`), `active`, `image_url`, `created_at`, `updated_at` |
| `leads` | `id`, `name`, `company`, `phone`, `email`, `city`, `source`, `stage`, `notes`, `created_at`, `updated_at` |
| `quotes` | `id`, `quote_number`, `lead_id`, `display_currency`, `exchange_rate_used`, `subtotal`, `discount_type`, `discount_value`, `discount_amount`, `iva_rate`, `iva_amount`, `total_nio`, `total_usd`, `status`, `created_at` |
| `quote_items` | `id`, `quote_id`, `catalog_item_id`, `item_name_snapshot`, `unit_price`, `currency`, `quantity`, `taxable`, `line_subtotal`, `line_iva`, `line_total` |
| `users` / auth | Acceso protegido para `/admin/**` (autenticación simple segura para desarrollo y lista para Supabase Auth en producción). |

---

## 5. Integración con n8n (Semana 4)

- **Estado del contrato JSON:** **Por definir (TBD)** — el usuario definirá los campos exactos en la siguiente fase.
- **Preparación incluida en el MVP:**
  - Servicio desacoplado `lib/integrations/n8n.ts` que lee `n8n_webhook_url` y `n8n_enabled` desde `settings`.
  - Disparo asíncrono no bloqueante (un fallo o ausencia del webhook **nunca** impide guardar el lead/cotización ni abrir WhatsApp).
  - Registro básico de estado de envío para facilitar pruebas cuando se defina el payload en Semana 4.

---

## 6. Dirección Visual y UX

- **Estilo:** SaaS moderna B2B limpia, alto contraste, jerarquía clara y foco en conversión comercial.
- **Temas:** Modo claro y modo oscuro con tokens CSS coherentes.
- **Alineación regional:** Formatos numéricos claros para Nicaragua (`C$` para NIO y `USD` / `$` para dólares).
- **Accesibilidad:** Contraste WCAG AA, navegación por teclado y labels claros en formularios.

---

## 7. Fuera de Alcance del MVP (No incluido aún)

- Pasarela de pagos en línea (tarjetas, transferencia automatizada).
- Facturación electrónica fiscal DGI.
- Envío automático de mensajes por WhatsApp Business API (el MVP usa enlace `wa.me` dinámico; la automatización se integra en Semana 4 vía n8n).
- Datos de ejemplo inventados o catálogo precargado con tarifas ficticias.
- Contrato JSON definitivo de n8n (TBD).

---

## 8. Criterios de Aceptación para el MVP

1. El proyecto levanta localmente en Next.js (App Router + TypeScript + Tailwind) con SQLite funcionando sin errores.
2. El catálogo inicia **sin productos ni tarifas inventadas** y permite crear/editar/eliminar ítems manualmente e importar CSV y Excel (`.xlsx`) con validación.
3. El cotizador calcula correctamente subtotal, descuento (`%` o fijo), IVA (`15%` configurable por ítem) y totales duales `NIO / USD` según el tipo de cambio editable.
4. El número de WhatsApp es 100% dinámico desde Configuración y genera el enlace `wa.me` con el resumen exacto de la cotización.
5. Todo lead/cotización se guarda en base de datos y aparece en el Mini CRM con pipeline editable.
6. La capa para n8n existe, está desacoplada y no bloquea la operación mientras su URL/JSON estén pendientes.
7. Flujos críticos verificados con pruebas automatizadas y revisión visual con Playwright (`webapp-testing`).

---

## 9. Aprobación Requerida

Por favor confirma si apruebas este `SPEC.md` (o qué ajuste deseas hacer) antes de pasar a la fase de plan de implementación y código.
