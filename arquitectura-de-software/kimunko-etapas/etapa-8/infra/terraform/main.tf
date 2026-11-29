# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
terraform {
  required_version = ">= 1.10"
  required_providers {
    aws     = { source = "hashicorp/aws", version = "~> 5.0" }
    archive = { source = "hashicorp/archive", version = "~> 2.0" }
  }
  # Estado remoto: se configura con -backend-config en el workflow
  backend "s3" {}
}

provider "aws" {
  region = var.region
}

locals {
  name = "${var.project}-${var.env}"
}

data "aws_caller_identity" "actual" {}

# AWS Academy no permite crear roles IAM: se reutiliza LabRole
data "aws_iam_role" "lab" {
  name = "LabRole"
}

# ---------- DynamoDB: espejo de backend/src/infrastructure/dynamo/tablas.js ----------
# Si cambia tablas.js (claves, Streams), este bloque debe cambiar igual.
resource "aws_dynamodb_table" "eventos" {
  # ===== Cambio 3: S1 Ambientes dev y prod (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  name = "${local.name}-eventos"
  # ===== Cambio 3: FIN =====
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "streamId"
  range_key    = "secuencia"

  attribute {
    name = "streamId"
    type = "S"
  }
  attribute {
    name = "secuencia"
    type = "N"
  }

  # Streams avisa a la Lambda del proyector cada vez que se agrega un evento
  stream_enabled   = true
  stream_view_type = "NEW_IMAGE"

  # ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
  # ===== Cambio 6: FIN =====
}

resource "aws_dynamodb_table" "progreso" {
  # ===== Cambio 3: S1 Ambientes dev y prod (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  name = "${local.name}-progreso"
  # ===== Cambio 3: FIN =====
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "usuarioId"
  range_key    = "cursoId"

  attribute {
    name = "usuarioId"
    type = "S"
  }
  attribute {
    name = "cursoId"
    type = "S"
  }

  # ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
  # ===== Cambio 6: FIN =====
}

resource "aws_dynamodb_table" "quizzes" {
  # ===== Cambio 3: S1 Ambientes dev y prod (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  name = "${local.name}-quizzes"
  # ===== Cambio 3: FIN =====
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  # ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
  # ===== Cambio 6: FIN =====
}
# ===== Cambio 1: FIN =====

# ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado · Autor: Sebastián Bunzli · INICIO =====
# ---------- Tablas del resto de los módulos (S4): diseño y patrones de acceso en infra/DISENO-TABLAS.md ----------
resource "aws_dynamodb_table" "perfiles" {
  name         = "${local.name}-perfiles"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "usuarioId"

  attribute {
    name = "usuarioId"
    type = "S"
  }
  attribute {
    name = "rut"
    type = "S"
  }
  attribute {
    name = "estado"
    type = "S"
  }

  global_secondary_index {
    name            = "por-rut"
    hash_key        = "rut"
    projection_type = "ALL"
  }

  global_secondary_index {
    name            = "por-estado"
    hash_key        = "estado"
    range_key       = "usuarioId"
    projection_type = "ALL"
  }

  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
}

resource "aws_dynamodb_table" "sedes" {
  name         = "${local.name}-sedes"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }

  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
}

resource "aws_dynamodb_table" "eventos_institucionales" {
  name         = "${local.name}-eventos-institucionales"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }
  attribute {
    name = "mes"
    type = "S"
  }
  attribute {
    name = "inicio"
    type = "S"
  }

  global_secondary_index {
    name            = "por-mes"
    hash_key        = "mes"
    range_key       = "inicio"
    projection_type = "ALL"
  }

  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
}

resource "aws_dynamodb_table" "dias_administrativos" {
  name         = "${local.name}-dias-administrativos"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "id"

  attribute {
    name = "id"
    type = "S"
  }
  attribute {
    name = "usuarioId"
    type = "S"
  }
  attribute {
    name = "estado"
    type = "S"
  }
  attribute {
    name = "fecha"
    type = "S"
  }

  global_secondary_index {
    name            = "por-usuario"
    hash_key        = "usuarioId"
    range_key       = "fecha"
    projection_type = "ALL"
  }

  global_secondary_index {
    name            = "por-estado"
    hash_key        = "estado"
    range_key       = "fecha"
    projection_type = "ALL"
  }

  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
}

resource "aws_dynamodb_table" "tickets" {
  name         = "${local.name}-tickets"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "ticketId"
  range_key    = "sk"

  attribute {
    name = "ticketId"
    type = "S"
  }
  attribute {
    name = "sk"
    type = "S"
  }
  attribute {
    name = "usuarioId"
    type = "S"
  }
  attribute {
    name = "estado"
    type = "S"
  }
  attribute {
    name = "creadoEn"
    type = "S"
  }

  global_secondary_index {
    name            = "por-usuario"
    hash_key        = "usuarioId"
    range_key       = "creadoEn"
    projection_type = "ALL"
  }

  global_secondary_index {
    name            = "por-estado"
    hash_key        = "estado"
    range_key       = "creadoEn"
    projection_type = "ALL"
  }

  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
}

resource "aws_dynamodb_table" "suscripciones_push" {
  name         = "${local.name}-suscripciones-push"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "usuarioId"
  range_key    = "endpointId"

  attribute {
    name = "usuarioId"
    type = "S"
  }
  attribute {
    name = "endpointId"
    type = "S"
  }

  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
}

resource "aws_dynamodb_table" "configuracion" {
  name         = "${local.name}-configuracion"
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "clave"

  attribute {
    name = "clave"
    type = "S"
  }

  deletion_protection_enabled = var.proteger_borrado
  point_in_time_recovery {
    enabled = var.pitr
  }
}

# Nombres de todas las tablas para las Lambdas (el backend los lee como TABLA_*)
locals {
  tablas_env = {
    TABLA_QUIZZES                 = aws_dynamodb_table.quizzes.name
    TABLA_EVENTOS                 = aws_dynamodb_table.eventos.name
    TABLA_PROGRESO                = aws_dynamodb_table.progreso.name
    TABLA_PERFILES                = aws_dynamodb_table.perfiles.name
    TABLA_SEDES                   = aws_dynamodb_table.sedes.name
    TABLA_EVENTOS_INSTITUCIONALES = aws_dynamodb_table.eventos_institucionales.name
    TABLA_DIAS_ADMINISTRATIVOS    = aws_dynamodb_table.dias_administrativos.name
    TABLA_TICKETS                 = aws_dynamodb_table.tickets.name
    TABLA_SUSCRIPCIONES_PUSH      = aws_dynamodb_table.suscripciones_push.name
    TABLA_CONFIGURACION           = aws_dynamodb_table.configuracion.name
  }
}
# ===== Cambio 6: FIN =====

# ===== Cambio 2: S5 Bucket privado de PDFs creado por script · Autor: Sebastián Bunzli · INICIO =====
# ---------- S3 para PDFs: el bucket NO lo crea Terraform ----------
# En AWS Academy una política de la organización (SCP) bloquea s3:GetBucketObjectLockConfiguration, que el recurso
# aws_s3_bucket lee siempre: el apply falla aunque el bucket se cree. Lo crea infra/scripts/crear-bucket-pdfs.sh
# (idempotente, también corre en el workflow) y aquí solo se calcula su nombre para pasárselo a las Lambdas.
locals {
  bucket_pdfs = "${local.name}-pdfs-${data.aws_caller_identity.actual.account_id}"
}
# ===== Cambio 2: FIN =====

# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# ---------- Cola de fallidos del proyector ----------
resource "aws_sqs_queue" "fallidos" {
  name                      = "${local.name}-proyector-fallidos"
  message_retention_seconds = 1209600
}

# ---------- Paquete: Terraform comprime la carpeta que deja build-lambda.sh (sin depender de `zip`) ----------
data "archive_file" "lambda" {
  type        = "zip"
  source_dir  = var.lambda_dir
  output_path = "${path.module}/../build/lambda.zip"
}

# ---------- Lambda API (con alias live para el canario) ----------
resource "aws_lambda_function" "api" {
  function_name = "${local.name}-api"
  role          = data.aws_iam_role.lab.arn
  runtime       = "nodejs22.x"
  # ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  # Con JWT exigido, el wrapper aws/sesion.js pone el sub del token en x-usuario-id
  handler = var.exigir_jwt ? var.api_handler_jwt : var.api_handler
  # ===== Cambio 5: FIN =====
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  timeout          = 10
  memory_size      = 256
  publish          = true # cada apply crea una versión nueva

  environment {
    # ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
    variables = merge(local.tablas_env, { BUCKET_NAME = local.bucket_pdfs })
    # ===== Cambio 6: FIN =====
  }
}

# El alias lo mueve scripts/canary.sh, no Terraform
resource "aws_lambda_alias" "live" {
  name             = "live"
  function_name    = aws_lambda_function.api.function_name
  function_version = aws_lambda_function.api.version

  lifecycle {
    ignore_changes = [function_version, routing_config]
  }
}

# ---------- Lambda proyector (DynamoDB Streams) ----------
resource "aws_lambda_function" "proyector" {
  function_name    = "${local.name}-proyector"
  role             = data.aws_iam_role.lab.arn
  runtime          = "nodejs22.x"
  handler          = var.proyector_handler
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  timeout          = 30
  memory_size      = 256

  environment {
    # ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
    variables = local.tablas_env
    # ===== Cambio 6: FIN =====
  }
}

resource "aws_lambda_event_source_mapping" "proyector" {
  event_source_arn               = aws_dynamodb_table.eventos.stream_arn
  function_name                  = aws_lambda_function.proyector.arn
  starting_position              = "LATEST"
  batch_size                     = 100
  maximum_retry_attempts         = 3
  bisect_batch_on_function_error = true
  function_response_types        = ["ReportBatchItemFailures"]

  # El event store es append-only: al proyector solo le interesan los INSERT
  filter_criteria {
    filter {
      pattern = jsonencode({ eventName = ["INSERT"] })
    }
  }

  destination_config {
    on_failure {
      destination_arn = aws_sqs_queue.fallidos.arn
    }
  }
}

# ---------- API Gateway HTTP apuntando al alias live ----------
resource "aws_apigatewayv2_api" "http" {
  name          = "${local.name}-api"
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = var.origenes_permitidos
    allow_methods = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    allow_headers = ["*"]
  }
}

resource "aws_apigatewayv2_integration" "api" {
  api_id                 = aws_apigatewayv2_api.http.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_alias.live.invoke_arn
  payload_format_version = "2.0"
}
# ===== Cambio 1: FIN =====

# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
# Validador de tokens de Cognito: emisor del User Pool y audiencia del app client (se envía el ID token)
resource "aws_apigatewayv2_authorizer" "cognito" {
  api_id           = aws_apigatewayv2_api.http.id
  authorizer_type  = "JWT"
  name             = "${local.name}-cognito"
  identity_sources = ["$request.header.Authorization"]

  jwt_configuration {
    audience = [aws_cognito_user_pool_client.web.id]
    issuer   = "https://${aws_cognito_user_pool.main.endpoint}"
  }
}

# Todo lo demás exige JWT cuando exigir_jwt = true; mientras tanto la API sigue abierta (como hasta ahora)
# ===== Cambio 5: FIN =====
# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
resource "aws_apigatewayv2_route" "default" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "$default"
  target    = "integrations/${aws_apigatewayv2_integration.api.id}"
  # ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  authorization_type = var.exigir_jwt ? "JWT" : "NONE"
  authorizer_id      = var.exigir_jwt ? aws_apigatewayv2_authorizer.cognito.id : null
  # ===== Cambio 5: FIN =====
}
# ===== Cambio 1: FIN =====

# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
# Rutas públicas (sin token): prueba de salud y verificación de certificados por folio/QR
resource "aws_apigatewayv2_route" "salud" {
  api_id             = aws_apigatewayv2_api.http.id
  route_key          = "GET /salud"
  target             = "integrations/${aws_apigatewayv2_integration.api.id}"
  authorization_type = "NONE"
}

resource "aws_apigatewayv2_route" "certificado_publico" {
  api_id             = aws_apigatewayv2_api.http.id
  route_key          = "GET /certificados/{folio}"
  target             = "integrations/${aws_apigatewayv2_integration.api.id}"
  authorization_type = "NONE"
}
# ===== Cambio 5: FIN =====

# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.http.id
  name        = "$default"
  auto_deploy = true

  # ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
  default_route_settings {
    throttling_burst_limit = 200
    throttling_rate_limit  = 100
  }

  # Las rutas públicas tienen un límite más bajo (throttling)
  route_settings {
    route_key              = "GET /salud"
    throttling_burst_limit = 20
    throttling_rate_limit  = 10
  }
  route_settings {
    route_key              = "GET /certificados/{folio}"
    throttling_burst_limit = 20
    throttling_rate_limit  = 10
  }

  depends_on = [aws_apigatewayv2_route.salud, aws_apigatewayv2_route.certificado_publico]
  # ===== Cambio 5: FIN =====
}

resource "aws_lambda_permission" "apigw" {
  statement_id  = "AllowAPIGateway"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.api.function_name
  qualifier     = aws_lambda_alias.live.name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.http.execution_arn}/*/*"
}

# ---------- Alarmas que decide el canario ----------
resource "aws_cloudwatch_metric_alarm" "lambda_errores" {
  alarm_name          = "${local.name}-lambda-errores"
  namespace           = "AWS/Lambda"
  metric_name         = "Errors"
  statistic           = "Sum"
  period              = 60
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  dimensions = {
    FunctionName = aws_lambda_function.api.function_name
    Resource     = "${aws_lambda_function.api.function_name}:${aws_lambda_alias.live.name}"
  }
}

resource "aws_cloudwatch_metric_alarm" "api_5xx" {
  alarm_name          = "${local.name}-api-5xx"
  namespace           = "AWS/ApiGateway"
  metric_name         = "5xx"
  statistic           = "Sum"
  period              = 60
  evaluation_periods  = 1
  threshold           = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  treat_missing_data  = "notBreaching"
  dimensions = {
    ApiId = aws_apigatewayv2_api.http.id
  }
}
# ===== Cambio 1: FIN =====
