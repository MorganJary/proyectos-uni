#!/usr/bin/env bash
# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
# Prepara backend/ + dependencias de producción en infra/build/lambda SIN modificarlo.
# El zip lo genera Terraform (data.archive_file), así no hace falta el comando `zip` (Windows).
# Los handlers son los del propio backend: src/main/lambda/api.js y proyector.js.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
SALIDA="$RAIZ/infra/build"
STAGE="$SALIDA/lambda"
rm -rf "$SALIDA"
mkdir -p "$STAGE"

cp -r "$RAIZ/backend/src" "$RAIZ/backend/package.json" "$RAIZ/backend/package-lock.json" "$STAGE/"
# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
mkdir -p "$STAGE/aws"
cp "$RAIZ/infra/lambda/sesion.js" "$STAGE/aws/sesion.js"
# ===== Cambio 5: FIN =====
cd "$STAGE"
npm ci --omit=dev   # sin devDependencies (dynalite): no viajan a Lambda
echo "Listo: $(du -sh "$STAGE" | cut -f1) en $STAGE"
# ===== Cambio 1: FIN =====
