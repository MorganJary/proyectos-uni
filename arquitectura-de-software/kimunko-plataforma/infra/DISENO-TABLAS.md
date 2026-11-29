<!-- ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado · Autor: Sebastián Bunzli · INICIO ===== -->
> **Responsable:** Sebastián (Seba) · rol Infraestructura. Tarea S4 del Plan de acción v4. Creado el 17-nov-2026.

# Diseño de las tablas nuevas (S4)

Para César: estas 7 tablas ya están en `infra/terraform/main.tf`. Para que el backend las use, hay que añadirlas a `src/infrastructure/dynamo/tablas.js` con las mismas claves e índices (Terraform es el espejo de `tablas.js`). Todas son `PAY_PER_REQUEST`. El nombre real llega por variable de entorno `TABLA_*`.

| Tabla (`kimunko-<env>-…`) | Variable | Clave (hash / rango) | Índices (GSI) | Para qué |
| --- | --- | --- | --- | --- |
| perfiles | `TABLA_PERFILES` | `usuarioId` | `por-rut` (rut) · `por-estado` (estado / usuarioId) | Perfil y estado de aprobación del usuario; buscar por RUT; bandeja de pendientes |
| sedes | `TABLA_SEDES` | `id` | — | Hualpén, Coyhaique y las que se añadan |
| eventos_institucionales | `TABLA_EVENTOS_INSTITUCIONALES` | `id` | `por-mes` (mes / inicio) | Calendario: listar un mes ordenado por fecha |
| dias_administrativos | `TABLA_DIAS_ADMINISTRATIVOS` | `id` | `por-usuario` (usuarioId / fecha) · `por-estado` (estado / fecha) | Solicitudes del trabajador y bandeja del admin |
| tickets | `TABLA_TICKETS` | `ticketId` / `sk` | `por-usuario` (usuarioId / creadoEn) · `por-estado` (estado / creadoEn) | Ticket (`sk = "META"`) y sus mensajes (`sk = "MSG#<fecha>"`) en una sola consulta |
| suscripciones_push | `TABLA_SUSCRIPCIONES_PUSH` | `usuarioId` / `endpointId` | — | Un usuario, varios dispositivos |
| configuracion | `TABLA_CONFIGURACION` | `clave` | — | Parámetros editables por el admin |

## Patrones de acceso que cubren
- Usuario por id → `perfiles` (GetItem). Usuario por RUT → `por-rut`. Pendientes de aprobar → `por-estado` con `estado = "pendiente"`.
- Eventos de un mes → `por-mes` con `mes = "2026-11"`.
- Mis días administrativos → `por-usuario`; pendientes para el admin → `por-estado`.
- Un ticket con sus mensajes → Query por `ticketId`; mis tickets → `por-usuario`; tickets abiertos → `por-estado`.
- Dispositivos de un usuario → Query por `usuarioId`.

## Variables de entorno que recibe el backend
`TABLA_QUIZZES`, `TABLA_EVENTOS`, `TABLA_PROGRESO`, `TABLA_PERFILES`, `TABLA_SEDES`, `TABLA_EVENTOS_INSTITUCIONALES`, `TABLA_DIAS_ADMINISTRATIVOS`, `TABLA_TICKETS`, `TABLA_SUSCRIPCIONES_PUSH`, `TABLA_CONFIGURACION`, más `BUCKET_NAME`.

## Si César prefiere otro diseño
Basta decirlo: se cambia en `main.tf` y se vuelve a desplegar. Las tablas nacen vacías, así que mientras no haya datos reales el cambio no cuesta nada.
<!-- ===== Cambio 6: FIN ===== -->
