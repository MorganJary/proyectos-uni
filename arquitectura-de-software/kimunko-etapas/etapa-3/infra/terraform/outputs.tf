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
