<!-- ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO ===== -->
> **Responsable:** Sebastián (Seba) · rol Infraestructura. Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.

# Contrato infra ↔ backend

La infraestructura NO modifica `backend/`. Empaqueta `backend/` tal cual (`infra/scripts/build-lambda.sh`)
y usa los handlers del propio backend. Para que siga enchufando, el backend debe mantener:

1. `src/main/lambda/api.js` y `src/main/lambda/proyector.js` exportan `handler`.
2. `src/infrastructure/dynamo/tablas.js` es la fuente de verdad de las tablas. **`infra/terraform/main.tf`
   es su espejo**: si cambian claves, nombres o Streams en `tablas.js`, cambian también en Terraform.
3. Nombres de tabla por variables de entorno `TABLA_QUIZZES`, `TABLA_EVENTOS`, `TABLA_PROGRESO`
   (Terraform las define; `AWS_REGION` la pone Lambda).
4. El proyector responde `batchItemFailures` (Terraform activa `ReportBatchItemFailures`).
5. `GET /cursos/:cursoId/progreso` con la cabecera `x-usuario-id` responde 200 aunque no haya datos:
   es la ruta que usan el smoke test y el canario.
6. `npm test` corre sin red ni credenciales (usa dynalite local).

## Qué pone la infra
<!-- ===== Cambio 3: S1 Ambientes dev y prod (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO ===== -->
Tablas `kimunko-<ambiente>-eventos` (Streams), `-progreso` y `-quizzes`; Lambda `api` con alias `live`;
<!-- ===== Cambio 3: FIN ===== -->
<!-- ===== Cambio 2: S5 Bucket privado de PDFs creado por script (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO ===== -->
Lambda `proyector`; API Gateway HTTP; bucket S3 de PDFs (creado por `crear-bucket-pdfs.sh`, no por Terraform: una SCP de Academy bloquea la lectura que hace `aws_s3_bucket`); alarmas de CloudWatch; pipeline con canario.
<!-- ===== Cambio 2: FIN ===== -->

## Secrets del repositorio
`AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_SESSION_TOKEN` (cambian en cada sesión del lab) y `TF_STATE_BUCKET`.

## Notas
- `infra/.gitignore` ignora `infra/build/`, `.terraform/`, estados y `tfplan`.
- Las tablas nacen vacías: `infra/scripts/seed-quizzes.sh` siembra un quiz de demostración.
- Hoy el usuario llega en la cabecera `x-usuario-id` (falsificable). Antes de exponer la API, un authorizer en
  API Gateway debe ser quien la ponga (con Supabase Auth, validando su JWT).
- No hay índice para "avance de todos los usuarios de un curso" (reportes del admin): sería un GSI sobre
  `kimunko-progreso` por `cursoId`; se agrega en `tablas.js` y en Terraform a la vez cuando se necesite.
<!-- ===== Cambio 1: FIN ===== -->

## Cambios del 16-nov (S1 a S3)
<!-- ===== Cambio 3: S1 Ambientes dev y prod · Autor: Sebastián Bunzli · INICIO ===== -->
- **Ambientes:** los recursos llevan el ambiente en el nombre (`kimunko-dev-...`, `kimunko-prod-...`). Los nombres de tabla llegan por las variables `TABLA_*`; el `nombre` de `tablas.js` solo vale para ejecución local y pruebas.
<!-- ===== Cambio 3: FIN ===== -->
<!-- ===== Cambio 4: S2 Cognito · Autor: Sebastián Bunzli · INICIO ===== -->
- **Cognito:** Terraform entrega `cognito_user_pool_id`, `cognito_client_id`, `cognito_issuer` y `cognito_jwks_url` (outputs) para el login del frontend.
<!-- ===== Cambio 4: FIN ===== -->
<!-- ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO ===== -->
- **JWT:** con `exigir_jwt = true`, API Gateway rechaza lo que no traiga token y entrega los claims al backend en `requestContext.authorizer.jwt.claims`. Rutas públicas: `GET /salud` y `GET /certificados/{folio}`. **No se activa hasta que el backend entregue B3 (sesión desde claims) y B4 (`GET /salud`).**
<!-- ===== Cambio 5: FIN ===== -->
<!-- ===== Cambio 4: S2 Cognito · Autor: Sebastián Bunzli · INICIO ===== -->
- **Lambdas de registro (B6):** handlers propuestos `src/main/lambda/registro.preSignUp`, `registro.postConfirmation` y `registro.preAuthentication` (variable `handlers_registro`). Se conectan con `habilitar_triggers_registro = true` cuando existan.
<!-- ===== Cambio 4: FIN ===== -->
<!-- ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO ===== -->
- **Prueba de humo y canario:** usan `GET /salud` si responde 200; si no, la ruta de progreso con `x-usuario-id`.
<!-- ===== Cambio 5: FIN ===== -->

## Cambios del 17-nov (S3 y S4)
<!-- ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado · Autor: Sebastián Bunzli · INICIO ===== -->
- **Variables de tabla:** ahora son diez (`TABLA_QUIZZES`, `_EVENTOS`, `_PROGRESO`, `_PERFILES`, `_SEDES`, `_EVENTOS_INSTITUCIONALES`, `_DIAS_ADMINISTRATIVOS`, `_TICKETS`, `_SUSCRIPCIONES_PUSH`, `_CONFIGURACION`). Diseño en `DISENO-TABLAS.md`.
<!-- ===== Cambio 6: FIN ===== -->
<!-- ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO ===== -->
- **Puente de sesión:** `infra/lambda/sesion.js` se empaqueta como `aws/sesion.js`. Borra cualquier `x-usuario-id` del cliente, lo reemplaza por el `sub` del token y llama al handler de `api.js`. Solo se usa con `exigir_jwt = true`. Cuando César lea los claims en los controladores (B3), se puede quitar.
<!-- ===== Cambio 5: FIN ===== -->
<!-- ===== Cambio 3: S1 Ambientes dev y prod · Autor: Sebastián Bunzli · INICIO ===== -->
- **Nombres:** las tablas llevan el ambiente (`kimunko-dev-quizzes`). Si ya existían con otro nombre, Terraform las reemplaza.
<!-- ===== Cambio 3: FIN ===== -->
