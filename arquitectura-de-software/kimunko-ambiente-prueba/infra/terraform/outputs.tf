# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
output "api_url" {
  value = aws_apigatewayv2_api.http.api_endpoint
}

output "lambda_name" {
  value = aws_lambda_function.api.function_name
}

output "lambda_version" {
  value = aws_lambda_function.api.version
}

output "alarmas" {
  value = "${aws_cloudwatch_metric_alarm.lambda_errores.alarm_name} ${aws_cloudwatch_metric_alarm.api_5xx.alarm_name}"
}

output "tabla_quizzes" {
  value = aws_dynamodb_table.quizzes.name
}

output "tabla_eventos" {
  value = aws_dynamodb_table.eventos.name
}

output "tabla_progreso" {
  value = aws_dynamodb_table.progreso.name
}

# ===== Cambio 2: S5 Bucket privado de PDFs creado por script (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
output "bucket_pdfs" {
  value = local.bucket_pdfs
}
# ===== Cambio 2: FIN =====

output "cola_fallidos" {
  value = aws_sqs_queue.fallidos.url
}
# ===== Cambio 1: FIN =====

# ===== Cambio 4: S2 Cognito · Autor: Sebastián Bunzli · INICIO =====
# Datos para Vicente (login del frontend) y César (sesión desde los claims)
output "cognito_user_pool_id" {
  value = aws_cognito_user_pool.main.id
}

output "cognito_client_id" {
  value = aws_cognito_user_pool_client.web.id
}

output "cognito_issuer" {
  value = "https://${aws_cognito_user_pool.main.endpoint}"
}

output "cognito_jwks_url" {
  value = "https://${aws_cognito_user_pool.main.endpoint}/.well-known/jwks.json"
}
# ===== Cambio 4: FIN =====

# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
output "jwt_exigido" {
  value = var.exigir_jwt
}
# ===== Cambio 5: FIN =====

# ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado · Autor: Sebastián Bunzli · INICIO =====
output "tablas" {
  value = local.tablas_env
}
# ===== Cambio 6: FIN =====

# ===== Cambio 10: S8 Umbrales y alarmas del estado estable · Autor: Sebastián Bunzli · INICIO =====
# Las alarmas del estado estable, para metricas.yml (el canario sigue usando la salida "alarmas")
output "alarmas_estado_estable" {
  value = join(" ", [
    aws_cloudwatch_metric_alarm.api_5xx_pct.alarm_name,
    aws_cloudwatch_metric_alarm.api_latencia_p95.alarm_name,
    aws_cloudwatch_metric_alarm.proyector_iterator_age.alarm_name,
    aws_cloudwatch_metric_alarm.cola_fallidos.alarm_name,
  ])
}
# ===== Cambio 10: FIN =====
