# proyectos-universidad

Respaldo de los proyectos de la universidad de Sebastián Bunzli que no estaban en otro repositorio.
Los proyectos que ya tienen su propio repo (Azoth, NamNam, PokeMeta, REPO_ARQ_202603_16, vet-san-pablo, W2_Sebastian_Miguel, C1_Business) no se duplican aquí.

Los datos pesados (CSV de cientos de MB), los secretos (`.env`, `terraform.tfstate`, llaves `.pem`), `node_modules` y `.terraform` quedan fuera a propósito: ver `.gitignore`.

## Estructura

| Carpeta | Contenido |
|---|---|
| `arquitectura-de-software/kimunko-plataforma` | Plataforma KimünKo (frontend, backend, Supabase, infra, docs, video demo). Rama `feature/seba-infra` con los cambios 1–8 de infraestructura. Su historial git original está en `historial-git.bundle`. |
| `arquitectura-de-software/kimunko-etapas` | Etapas 2–8 de la infraestructura KimünKo y los scripts que las generan |
| `arquitectura-de-software/kimunko-ambiente-prueba` | Ambiente de prueba (Terraform, Cognito, canary, compuerta, métricas DORA) |
| `arquitectura-de-software/kimunko-entrega-infra` | Entrega de infraestructura (Terraform, workflow de deploy, scripts) |
| `arquitectura-de-software/patches` | Parches de infraestructura KimünKo |
| `bases-de-datos-nosql/mongo-replica-set-terraform` | Replica set de MongoDB en AWS con Terraform (Actividad 6) |
| `bases-de-datos-nosql/mongodb-aws-terraform` | MongoDB en EC2 con Terraform |
| `business-intelligence/GROUP_03_C3` | Proyecto BI consolidado (C1, W2, C2, W3, C3): notebooks, outputs, presentaciones |
| `business-intelligence/GROUP_03_W1` | W1: exploración de atenciones de urgencia 2024 (sin el CSV de 1,5 GB) |
| `business-intelligence/w2_grd` | Trabajo GRD: extracción, modelo C2 y sistema visual W3 (sin los datos procesados) |
| `metodos-numericos/sismos` | App y análisis de sismos 2012–2025 (CSN) |
| `metodos-numericos/pendulo-entregable2` | Entregable 2: período del péndulo por integración numérica, con videos del experimento |
| `analisis-de-datos/entornos-alimentarios` | Análisis de entornos alimentarios escolares 2024–2025 |
| `namnam/gacha-mvp-angular` | Módulo gacha en Angular para NamNam |
| `namnam/mockup-react` | Mockup React/Vite de NamNam con gacha |
| `namnam/patches` | Parches del módulo gacha / craft |
