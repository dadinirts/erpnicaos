# API Segura para Agentes de IA — CACAO ERP (`/api/agent/v1`)

Esta API permite que agentes de IA (n8n, OpenClaw, scripts propios, MCP servers) lean y operen **CACAO ERP** a nivel administrativo bajo una arquitectura **Defense in Depth**.

---

## 1. Medidas de seguridad implementadas

| Capa | Implementación |
| :--- | :--- |
| **Identidad dedicada** | Credenciales `AgentCredential` (`clientId` `ag_...` + `clientSecret` `sk_cacao_...` almacenado solo como hash `bcryptjs`). |
| **JWT de corta duración** | `POST /api/agent/v1/auth/token` emite un JWT de **15 minutos** (`iss: cacao-erp`, `aud: agent-api`, `type: agent`, `jti`, `tokenVersion`). |
| **Variable opcional de secreto** | Puedes definir `AGENT_JWT_SECRET` en Easypanel para aislar la firma de tokens de IA del `JWT_SECRET` de usuarios humanos (si no se define, usa `JWT_SECRET`). |
| **Kill Switch instantáneo** | Cada petición valida `enabled`, `revokedAt`, `expiresAt` y `tokenVersion` en PostgreSQL. Pausar, rotar o revocar corta el acceso al instante. |
| **Permisos por Scopes** | Mínimo privilegio granular (`read:all`, `write:crm`, `write:catalog`, `write:sales`, `write:finance`, `write:settings`, `admin:delete`). |
| **Tablas prohibidas** | El agente nunca puede acceder a `Admin`, `AdminPassword`, `AgentCredential` ni `AgentAuditLog`. |
| **Allowlist de IPs** | Lista opcional de IPs autorizadas por agente (`allowedIps`). |
| **Rate limit por agente** | Límite por minuto configurable por credencial (default `60 req/min`) + límite estricto en `/auth/token` (`20 / 15 min`). |
| **Idempotencia** | Cabecera `Idempotency-Key` en `POST`/`PATCH` (TTL 24h en PostgreSQL) para evitar duplicados en reintentos. |
| **Dry-Run** | Agrega `?dryRun=true` o `"dryRun": true` para validar permisos y parámetros sin modificar la BD. |
| **Confirmación en borrados** | `DELETE` exige simultáneamente el scope `admin:delete` **y** la cabecera `X-Confirm-Action: true`. |
| **Auditoría inmutable** | Cada llamada se registra en `AgentAuditLog` con agente, método, ruta, estado HTTP, IP, latencia y payload sanitizado (secretos redactados). |

---

## 2. Crear un agente desde Administración

1. Inicia sesión como **Owner / Admin**.
2. Ve a **Settings → Agentes IA**.
3. Haz clic en **Crear Agente**, define nombre, scopes y límite por minuto.
4. Copia el **`clientId`** y el **`clientSecret`** *(solo se muestra una vez)*.

---

## 3. Flujo de autenticación JWT

### Paso 1 — Obtener JWT (válido 15 minutos)
```bash
curl -X POST "https://experimental-erpnicaos-backend.c40czx.easypanel.host/api/agent/v1/auth/token" \
  -H "Content-Type: application/json" \
  -d '{"clientId":"ag_xxx","clientSecret":"sk_cacao_xxx"}'
```

Respuesta:
```json
{
  "success": true,
  "result": {
    "accessToken": "eyJ...",
    "tokenType": "Bearer",
    "expiresIn": 900,
    "scopes": ["read:all", "write:crm", "write:catalog", "write:sales", "write:finance", "write:settings"]
  }
}
```

### Paso 2 — Llamar endpoints con `Authorization: Bearer <accessToken>`
```bash
curl "https://experimental-erpnicaos-backend.c40czx.easypanel.host/api/agent/v1/capabilities" \
  -H "Authorization: Bearer <accessToken>"
```

---

## 4. Endpoints disponibles (`/api/agent/v1`)

| Método | Ruta | Scope | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/token` | Público (rate-limited) | Intercambia `clientId` + `clientSecret` por JWT (15m) |
| `GET` | `/me` | Token válido | Identidad y scopes activos del agente |
| `GET` | `/capabilities` | Token válido | Catálogo JSON auto-descriptivo para el agente |
| `GET` | `/summary` | `read:all` | Conteos, ingresos, pendientes y alertas de bajo stock |
| `GET` | `/entities/:entity` | `read:all` | Listar / buscar (`?q=`, `?page=`, `?items=`, `?filter=`, `?equal=`) |
| `GET` | `/entities/:entity/:id` | `read:all` | Leer registro por ID |
| `POST` | `/entities/:entity` | Scope de escritura | Crear registro (soporta `Idempotency-Key` y `dryRun=true`) |
| `PATCH` | `/entities/:entity/:id` | Scope de escritura | Actualizar registro (soporta `Idempotency-Key` y `dryRun=true`) |
| `DELETE` | `/entities/:entity/:id` | `admin:delete` + `X-Confirm-Action: true` | Soft-delete seguro |
| `POST` | `/actions/adjust-stock` | `write:catalog` | Ajuste de inventario (`in`, `out`, `adjustment`) con trazabilidad |
| `POST` | `/actions/convert-quote/:id` | `write:sales` | Convierte cotización en factura |
| `PATCH` | `/settings/brand` | `write:settings` | Actualiza identidad de marca (`company_name`, `company_tagline`, `company_primary_color`, etc.) |

### Entidades permitidas
- **CRM (`write:crm`):** `client`, `lead`
- **Catálogo (`write:catalog`):** `product`, `productcategory`, `inventorystock`
- **Ventas (`write:sales`):** `quote`, `salesorder`
- **Finanzas (`write:finance`):** `invoice`, `payment`, `taxes`, `paymentmode`
- **Configuración (`write:settings`):** `setting` *(solo claves no privadas)*
