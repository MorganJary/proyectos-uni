<!-- ===== Cambio 7: Registro de avance y validación local · Autor: Sebastián Bunzli · INICIO ===== -->
> **Responsable:** Sebastián (Seba) · rol Infraestructura. Estado de las tareas S del Plan de acción v4. Actualizado el 17-nov-2026.

# Avance de las tareas S (DevOps e infraestructura)

Estados: **Hecho** (probado en AWS), **Escrito** (código listo, sin probar en AWS), **Parcial**, **Pendiente**.

| Tarea | Qué es | Estado | Evidencia o siguiente paso |
| --- | --- | --- | --- |
| S0 | Factibilidad: Cognito y Amplify con LabRole en el Learner Lab | Parcial | Cognito y PITR **funcionan** con LabRole (apply del 17-nov sin errores). Falta probar Amplify |
| S1 | Ambientes dev y prod | Parcial | dev desplegado en AWS el 17-nov con estado `kimunko/dev.tfstate`. Falta: desplegar prod, environment `prod` con revisor y `main` protegida (requieren administrador del repo) |
| S2 | Cognito en Terraform | Hecho | Pool `kimunko-dev-usuarios`, grupos admin / profesor / trabajador y app client creados en AWS. Triggers de registro desactivados hasta B6 de César |
| S3 | Authorizer JWT en API Gateway | Parcial | Authorizer, rutas públicas y throttling creados en AWS, con `exigir_jwt = false`. Con `exigir_jwt = true` el handler pasa a `aws/sesion.js` (puente que convierte el claim `sub` en `x-usuario-id`, sin tocar los controladores). Falta `GET /salud` (B4) para activarlo |
| S4 | Tablas nuevas | Hecho | Las 10 tablas existen en AWS con PITR activo (7 nuevas, ver `DISENO-TABLAS.md`). Probado: intento de quiz → evento → Streams → proyector → progreso, cola de fallidos vacía. Falta que César las agregue a `tablas.js` |
| S5 | S3 privado con URLs prefirmadas | Hecho | Bucket por script (la SCP de Academy bloquea el recurso de Terraform). Falta CORS por origen del frontend |
| S6 | Frontend en Amplify | Pendiente | Depende de S0 y del `amplify.yml` de Vicente (F13) |
| S7 | Seed | Pendiente | Hoy solo hay un quiz de demostración (`seed-quizzes.sh`) |
| S8 | Umbrales y alarmas | Parcial | 2 alarmas (errores de Lambda y 5xx del API). Faltan: archivo único de umbrales, p95, IteratorAge y cola de fallidos |
| S9 | Canario con compuerta | Parcial | Canario con rollback probado en AWS (versión sana promovida, versión rota revertida). Faltan: compuerta por sede, volumen mínimo y p95 |
| S10 | Caos (CE-01 a CE-04) | Pendiente | |
| S11 | Métricas y DORA | Pendiente | |
| S12 | DevSecOps | Pendiente | |
| S13 | Push | Pendiente | |
| S14 | Retiro de Vercel y sección del caos | Pendiente | |

## Hallazgo del despliegue del 17-nov: la prueba de humo corre contra la versión vieja
Terraform publica una versión nueva de la Lambda, pero el alias `live` lo mueve solo el canario, y en la acción `desplegar` la prueba de humo corre **antes** del canario. Si la versión vieja quedó rota (como ahora: apuntaba a tablas sin el ambiente en el nombre, que ya no existían), la prueba de humo falla y el canario la mantendría, porque el 90 % del tráfico sigue yendo a la versión rota.
- Esta vez se resolvió a mano: se probó la versión 5 invocándola directo (respuesta 200) y se promovió con `aws lambda update-alias`.
- Propuesta: que `smoke.sh` pruebe la versión nueva por su número (`aws lambda invoke --qualifier`) antes del canario, y que vuelva a probar el alias `live` después de promoverla.
<!-- ===== Cambio 7: FIN ===== -->
