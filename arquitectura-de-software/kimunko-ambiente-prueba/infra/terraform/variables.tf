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
  # ===== Cambio 3: S1 Ambientes dev y prod (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  description = "Ambiente: dev (se despliega solo) o prod (exige aprobación humana en el pipeline)"
  type        = string
  default     = "dev"

  validation {
    condition     = contains(["dev", "prod", "prueba"], var.env)
    error_message = "env debe ser dev o prod."
  }
  # ===== Cambio 3: FIN =====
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
  type    = string
  default = "src/main/lambda/proyector.handler"
}

variable "origenes_permitidos" {
  description = "Orígenes CORS (URL del frontend en Vercel)"
  type        = list(string)
  default     = ["*"]
}
# ===== Cambio 1: FIN =====

# ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado · Autor: Sebastián Bunzli · INICIO =====
variable "pitr" {
  description = "Recuperación a un punto en el tiempo (PITR) en las tablas DynamoDB. Si el Learner Lab lo bloquea, ponerlo en false y registrarlo como limitación."
  type        = bool
  default     = true
}

variable "proteger_borrado" {
  description = "Protección contra borrado de las tablas (activa en prod)"
  type        = bool
  default     = false
}
# ===== Cambio 6: FIN =====

# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
variable "exigir_jwt" {
  # ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 5) · Autor: Sebastián Bunzli · INICIO =====
  description = "API Gateway exige el token de Cognito (excepto rutas públicas). El backend ya lee la sesión de los claims (B3) y expone GET /salud (B4): sin el authorizer, toda ruta salvo /salud responde 401."
  type        = bool
  default     = true
  # ===== Cambio 9: FIN =====
}
# ===== Cambio 5: FIN =====

# ===== Cambio 4: S2 Cognito · Autor: Sebastián Bunzli · INICIO =====
# ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 4) · Autor: Sebastián Bunzli · INICIO =====
variable "habilitar_triggers_registro" {
  description = "Conecta las Lambdas de registro (pre sign-up, post confirmation, pre authentication) a Cognito. César ya entregó sus handlers (B6, src/main/lambda/cognito.js)."
  type        = bool
  default     = true
}

variable "handlers_registro" {
  description = "Handlers de los triggers del User Pool: los exporta backend/src/main/lambda/cognito.js (B6)"
  type        = map(string)
  default = {
    pre_sign_up        = "src/main/lambda/cognito.preSignUp"
    post_confirmation  = "src/main/lambda/cognito.postConfirmation"
    pre_authentication = "src/main/lambda/cognito.preAuthentication"
  }
}
# ===== Cambio 9: FIN =====
# ===== Cambio 4: FIN =====

# ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) · Autor: Sebastián Bunzli · INICIO =====
variable "frontend_url" {
  description = "Dirección del frontend (Amplify, S6). La API la usa en el QR de los certificados (FRONTEND_URL, B9). Vacía hasta publicar el frontend."
  type        = string
  default     = ""
}
# ===== Cambio 9: FIN =====
