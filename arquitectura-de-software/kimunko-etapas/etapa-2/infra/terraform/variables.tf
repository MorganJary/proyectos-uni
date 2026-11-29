# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
variable "region" {
  type    = string
  default = "us-east-1"
}

variable "project" {
  type    = string
  default = "kimunko"
}

variable "env" {
  type    = string
  default = "dev"
}

variable "lambda_dir" {
  description = "Carpeta preparada por infra/scripts/build-lambda.sh (backend + dependencias de producción)"
  type        = string
  default     = "../build/lambda"
}

variable "api_handler" {
  type    = string
  default = "src/main/lambda/api.handler"
}
# ===== Cambio 1: FIN =====

# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
variable "proyector_handler" {
  type        = string
  default     = "src/main/lambda/proyector.handler"
}

variable "origenes_permitidos" {
  description = "Orígenes CORS (URL del frontend en Vercel)"
  type        = list(string)
  default     = ["*"]
}
# ===== Cambio 1: FIN =====
