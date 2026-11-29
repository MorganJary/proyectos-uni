#!/usr/bin/env bash
# ===== Cambio 2: S5 Bucket privado de PDFs creado por script · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
# Crea (de forma idempotente) el bucket de PDFs con URLs prefirmadas, fuera de Terraform.
# Motivo: en AWS Academy una SCP bloquea s3:GetBucketObjectLockConfiguration, que el recurso aws_s3_bucket lee siempre.
# Uso: crear-bucket-pdfs.sh        (mismo nombre que calcula Terraform: kimunko-dev-pdfs-<cuenta>)
# Para borrarlo al terminar: aws s3 rb "s3://<bucket>" --force
set -euo pipefail
REGION="${AWS_DEFAULT_REGION:-us-east-1}"
NOMBRE="${PROYECTO:-kimunko}-${ENTORNO:-dev}"
ORIGEN="${ORIGEN:-*}"   # origen CORS: la URL del frontend cuando se conozca
CUENTA=$(aws sts get-caller-identity --query Account --output text)
BUCKET="${NOMBRE}-pdfs-${CUENTA}"

if aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  echo "El bucket $BUCKET ya existe."
elif [ "$REGION" = "us-east-1" ]; then
  aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" >/dev/null
else
  aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" \
    --create-bucket-configuration "LocationConstraint=$REGION" >/dev/null
fi

aws s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
# ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 2) · Autor: Sebastián Bunzli · INICIO =====
# CONTRATO.md (B8 de César): el frontend sube y baja con URLs prefirmadas. CORS con PUT y GET, la cabecera
# content-type y ETag expuesta. ORIGEN debe ser el dominio de Amplify cuando exista (S6).
aws s3api put-bucket-cors --bucket "$BUCKET" --cors-configuration \
  "{\"CORSRules\":[{\"AllowedMethods\":[\"GET\",\"PUT\"],\"AllowedOrigins\":[\"$ORIGEN\"],\"AllowedHeaders\":[\"content-type\"],\"ExposeHeaders\":[\"ETag\"],\"MaxAgeSeconds\":3000}]}"
# ===== Cambio 9: FIN =====
echo "Listo: $BUCKET (privado, con CORS)."
# ===== Cambio 2: FIN =====
