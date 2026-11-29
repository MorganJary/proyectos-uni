# ===== Cambio 4: S2 Cognito · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Tarea S2 del Plan de acción v4 (16-nov-2026): Cognito en Terraform. Creado el 16-nov-2026.
#
# Login por email, grupos admin / profesor / trabajador y atributos custom:sede, custom:area y custom:rut.
# El app client no tiene secreto: lo usa el servidor de Next (formularios propios, no la página de Cognito).

resource "aws_cognito_user_pool" "main" {
  name                     = "${local.name}-usuarios"
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  # El plan pide clave de 8 caracteres
  password_policy {
    minimum_length    = 8
    require_lowercase = false
    require_numbers   = false
    require_symbols   = false
    require_uppercase = false
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }

  schema {
    name                = "sede"
    attribute_data_type = "String"
    mutable             = true
    required            = false
    string_attribute_constraints {
      min_length = 0
      max_length = 64
    }
  }

  schema {
    name                = "area"
    attribute_data_type = "String"
    mutable             = true
    required            = false
    string_attribute_constraints {
      min_length = 0
      max_length = 128
    }
  }

  schema {
    name                = "rut"
    attribute_data_type = "String"
    mutable             = true
    required            = false
    string_attribute_constraints {
      min_length = 0
      max_length = 16
    }
  }

  # ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 4) · Autor: Sebastián Bunzli · INICIO =====
  # Triggers de registro (B6 de César, src/main/lambda/cognito.js): activos con habilitar_triggers_registro = true
  # ===== Cambio 9: FIN =====
  dynamic "lambda_config" {
    for_each = var.habilitar_triggers_registro ? [1] : []
    content {
      pre_sign_up        = aws_lambda_function.registro["pre_sign_up"].arn
      post_confirmation  = aws_lambda_function.registro["post_confirmation"].arn
      pre_authentication = aws_lambda_function.registro["pre_authentication"].arn
    }
  }

  lifecycle {
    # Cognito no permite cambiar el esquema de atributos custom una vez creado: evita reemplazos por diferencias espurias
    ignore_changes = [schema]
  }
}

resource "aws_cognito_user_group" "grupos" {
  for_each     = toset(["admin", "profesor", "trabajador"])
  name         = each.key
  user_pool_id = aws_cognito_user_pool.main.id
}

resource "aws_cognito_user_pool_client" "web" {
  name            = "${local.name}-web"
  user_pool_id    = aws_cognito_user_pool.main.id
  generate_secret = false

  explicit_auth_flows = [
    "ALLOW_USER_PASSWORD_AUTH",
    "ALLOW_USER_SRP_AUTH",
    "ALLOW_REFRESH_TOKEN_AUTH",
  ]
  prevent_user_existence_errors = "ENABLED"

  # El registro envía nombre, fecha de nacimiento y RUT; sede y área las fija el admin al aprobar
  read_attributes = [
    "email",
    "email_verified",
    "name",
    "birthdate",
    "custom:sede",
    "custom:area",
    "custom:rut",
  ]
  write_attributes = [
    "email",
    "name",
    "birthdate",
    "custom:rut",
  ]

  id_token_validity      = 60
  access_token_validity  = 60
  refresh_token_validity = 30
  token_validity_units {
    id_token      = "minutes"
    access_token  = "minutes"
    refresh_token = "days"
  }
}

# ---------- Lambdas de registro: solo si habilitar_triggers_registro = true ----------
resource "aws_lambda_function" "registro" {
  for_each         = var.habilitar_triggers_registro ? var.handlers_registro : {}
  function_name    = "${local.name}-registro-${replace(each.key, "_", "-")}"
  role             = data.aws_iam_role.lab.arn
  runtime          = "nodejs22.x"
  handler          = each.value
  filename         = data.archive_file.lambda.output_path
  source_code_hash = data.archive_file.lambda.output_base64sha256
  timeout          = 10
  memory_size      = 256

  environment {
    # ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 4) · Autor: Sebastián Bunzli · INICIO =====
    variables = local.tablas_env
    # ===== Cambio 6: FIN =====
  }
}

resource "aws_lambda_permission" "cognito_registro" {
  for_each      = var.habilitar_triggers_registro ? var.handlers_registro : {}
  statement_id  = "AllowCognito"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.registro[each.key].function_name
  principal     = "cognito-idp.amazonaws.com"
  source_arn    = aws_cognito_user_pool.main.arn
}
# ===== Cambio 4: FIN =====
