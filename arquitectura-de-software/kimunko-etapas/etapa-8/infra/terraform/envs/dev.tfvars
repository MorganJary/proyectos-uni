# ===== Cambio 3: S1 Ambientes dev y prod · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Tarea S1 (Plan v4): ambiente de desarrollo. Se despliega solo al fusionar a main.
env = "dev"
# ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 3) · Autor: Sebastián Bunzli · INICIO =====
pitr             = true
proteger_borrado = false
# ===== Cambio 6: FIN =====
# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión (dentro del Cambio 3) · Autor: Sebastián Bunzli · INICIO =====
exigir_jwt = false # activar cuando César entregue B3 (sesión desde claims) y B4 (/salud)
# ===== Cambio 5: FIN =====
# ===== Cambio 4: S2 Cognito (dentro del Cambio 3) · Autor: Sebastián Bunzli · INICIO =====
habilitar_triggers_registro = false # activar cuando César entregue B6 (Lambdas de registro)
# ===== Cambio 4: FIN =====
# ===== Cambio 3: FIN =====
