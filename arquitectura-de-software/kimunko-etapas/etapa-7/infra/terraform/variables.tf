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
    condition     = contains(["dev", "prod"], var.env)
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

# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
variable "api_handler_jwt" {
  description = "Handler de la API cuando exigir_jwt = true (wrapper que traduce el token a x-usuario-id)"
  type        = string
  default     = "aws/sesion.handler"
}
# ===== Cambio 5: FIN =====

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
  description = "Si es true, API Gateway exige el token de Cognito (excepto rutas públicas). Activar solo cuando el backend ya lea la sesión de los claims (B3) y exponga GET /salud (B4)."
  type        = bool
  default     = false
}
# ===== Cambio 5: FIN =====

# ===== Cambio 4: S2 Cognito · Autor: Sebastián Bunzli · INICIO =====
variable "habilitar_triggers_registro" {
  description = "Conecta las Lambdas de registro (pre sign-up, post confirmation, pre authentication) a Cognito. Activar solo cuando César entregue B6: sin los handlers, el registro fallaría."
  type        = bool
  default     = false
}

variable "handlers_registro" {
  description = "Handlers de las Lambdas de registro (propuesta; se confirman con César en B6)"
  type        = map(string)
  default = {
    pre_sign_up        = "src/main/lambda/registro.preSignUp"
    post_confirmation  = "src/main/lambda/registro.postConfirmation"
    pre_authentication = "src/main/lambda/registro.preAuthentication"
  }
}
# ===== Cambio 4: FIN =====
