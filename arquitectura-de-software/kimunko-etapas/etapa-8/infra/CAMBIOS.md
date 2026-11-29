> **Responsable:** Sebastián Bunzli (Seba) · rol Infraestructura. Índice de los cambios marcados en el código. Creado el 17-nov-2026.

# Cambios de infraestructura por bloque

Cada cambio está marcado en los archivos con una línea de inicio y otra de fin:

```
# ===== Cambio 3: S1 Ambientes dev y prod · Autor: Sebastián Bunzli · INICIO =====
...
# ===== Cambio 3: FIN =====
```

Los pasos de `deploy.yml` y de la acción que vienen del commit de César (1c57652) no llevan marca de Seba; se indica su origen en un comentario.

En JavaScript la marca usa `//` y en Markdown `<!-- -->`. Cuando un cambio posterior tocó líneas que ya existían, su bloque va anidado y lo indica: `(dentro del Cambio 1)`. Las marcas son solo comentarios: `terraform validate` y `terraform plan` dan lo mismo con y sin ellas.

| Cambio | Tarea | Fecha | Qué incluye | Archivos |
| --- | --- | --- | --- | --- |
| 1 | Base | 25-oct-2026 (commit a51d24f, PR #10) | Terraform con estado en S3, 3 tablas DynamoDB, Lambdas `api` y `proyector`, alias `live`, API Gateway HTTP, cola de fallidos, alarmas, canario, pipeline y scripts de empaquetado, estado y seed | `main.tf`, `variables.tf`, `outputs.tf`, `deploy.yml` (job `pruebas`), `build-lambda.sh`, `canary.sh`, `seed-quizzes.sh`, `bootstrap-estado.sh`, `.gitignore`, `CONTRATO.md` |
| 2 | S5 | 26-oct-2026 (incluido en a51d24f) | El bucket privado de PDFs se crea con un script (la SCP de Academy bloquea `aws_s3_bucket`); Terraform solo calcula su nombre | `crear-bucket-pdfs.sh`, `main.tf`, `outputs.tf`, `action.yml`, `CONTRATO.md` |
| 3 | S1 | 16-nov-2026 | Ambientes dev y prod sobre el modelo de releases de César (1c57652, 27-oct): un PR o push a main planifica dev; un tag vX.Y.Z libera en dev y después en prod con aprobación; la ejecución manual elige ambiente y apply o destroy. Nombres con el ambiente, `envs/*.tfvars`, acción compuesta `desplegar` (reúne también los pasos de César) y estado separado por ambiente | `envs/dev.tfvars`, `envs/prod.tfvars`, `action.yml`, `deploy.yml`, `main.tf`, `variables.tf`, `seed-quizzes.sh`, `CONTRATO.md` |
| 4 | S2 | 16-nov-2026 | Cognito: User Pool, grupos, app client, atributos custom y triggers de registro (desactivados hasta B6) | `cognito.tf`, `variables.tf`, `outputs.tf`, `envs/*.tfvars`, `CONTRATO.md` |
| 5 | S3 | 16 y 17-nov-2026 | Authorizer JWT, rutas públicas `GET /salud` y `GET /certificados/{folio}`, throttling, puente `sesion.js`, prueba de humo y canario con `/salud` | `main.tf`, `variables.tf`, `outputs.tf`, `envs/*.tfvars`, `sesion.js`, `smoke.sh`, `canary.sh`, `build-lambda.sh`, `action.yml`, `CONTRATO.md` |
| 6 | S4 | 17-nov-2026 | 7 tablas nuevas con índices, variables `TABLA_*` para las Lambdas, PITR y protección de borrado | `main.tf`, `cognito.tf`, `variables.tf`, `outputs.tf`, `envs/*.tfvars`, `DISENO-TABLAS.md`, `CONTRATO.md` |
| 7 | Avance | 17-nov-2026 | Estado de las tareas S y regla para no versionar el override de validación local | `AVANCE.md`, `.gitignore` |
| 8 | S9 | 17-nov-2026 | La prueba de humo prueba la versión nueva por su número antes del canario; el canario no da tráfico a una versión nueva que no responde, y si la versión de `live` ya está rota promueve la nueva sin canario; prueba de humo final del alias `live` | `probar-version.sh`, `smoke.sh`, `canary.sh`, `action.yml`, `AVANCE.md` |

## Verificación del 17-nov-2026
- `terraform fmt -check`, `terraform validate`: correctos.
- `terraform plan` de dev contra la cuenta del Learner Lab: **21 por crear, 3 por cambiar, 1 por destruir** (el que se destruye es el mapeo de Streams del proyector, que se vuelve a crear apuntando a la tabla nueva).
- `terraform apply` en dev: **21 creados, 3 cambiados, 1 destruido**, sin errores. Cognito y PITR funcionan con LabRole.
- Prueba de humo, seed del quiz e intento de quiz correctos después de promover la versión 5 de la Lambda al alias `live` (detalle en `AVANCE.md`).
- Las tablas DynamoDB, la cola de fallidos y la alarma 5xx del despliegue de octubre ya no existen en AWS (el lab las eliminó). Por eso el plan las crea de nuevo y no hay datos que perder. Las Lambdas `kimunko-dev-api` y `kimunko-dev-proyector` siguen existiendo y se actualizan en el lugar.
