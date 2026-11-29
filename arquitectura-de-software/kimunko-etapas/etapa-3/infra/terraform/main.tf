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
}
# ===== Cambio 1: FIN =====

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
  function_name    = "${local.name}-api"
  role             = data.aws_iam_role.lab.arn
  runtime          = "nodejs22.x"
  handler          = var.api_handler
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  timeout          = 10
  memory_size      = 256
  publish          = true # cada apply crea una versión nueva

  environment {
    variables = {
      TABLA_QUIZZES  = aws_dynamodb_table.quizzes.name
      TABLA_EVENTOS  = aws_dynamodb_table.eventos.name
      TABLA_PROGRESO = aws_dynamodb_table.progreso.name
      BUCKET_NAME    = local.bucket_pdfs
    }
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
    variables = {
      TABLA_QUIZZES  = aws_dynamodb_table.quizzes.name
      TABLA_EVENTOS  = aws_dynamodb_table.eventos.name
      TABLA_PROGRESO = aws_dynamodb_table.progreso.name
    }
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

# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
resource "aws_apigatewayv2_route" "default" {
  api_id    = aws_apigatewayv2_api.http.id
  route_key = "$default"
  target    = "integrations/${aws_apigatewayv2_integration.api.id}"
}
# ===== Cambio 1: FIN =====

# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.http.id
  name        = "$default"
  auto_deploy = true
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
