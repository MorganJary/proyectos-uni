#!/usr/bin/env bash
# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
# Crea (una sola vez) el bucket S3 del estado de Terraform.
# Uso: ./bootstrap-estado.sh [region]   -> imprime el nombre para el secret TF_STATE_BUCKET
set -euo pipefail
REGION="${1:-us-east-1}"
CUENTA=$(aws sts get-caller-identity --query Account --output text)
BUCKET="kimunko-tfstate-${CUENTA}"

if aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  echo "El bucket ya existe."
else
  if [ "$REGION" = "us-east-1" ]; then
    aws s3api create-bucket --bucket "$BUCKET" --region "$REGION"
  else
    aws s3api create-bucket --bucket "$BUCKET" --region "$REGION" \
      --create-bucket-configuration "LocationConstraint=$REGION"
  fi
  aws s3api put-bucket-versioning --bucket "$BUCKET" \
    --versioning-configuration Status=Enabled
fi
echo "TF_STATE_BUCKET=$BUCKET"
# ===== Cambio 1: FIN =====
