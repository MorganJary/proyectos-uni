# ===== Cambio 3: S1 Ambientes dev y prod · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 3) · Autor: Sebastián Bunzli · INICIO =====
# Tarea S1 (Plan v4): ambiente de desarrollo. Se libera con un tag vX.Y.Z o a mano (Actions > Run workflow).
# ===== Cambio 9: FIN =====
env = "prueba"
# ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 3) · Autor: Sebastián Bunzli · INICIO =====
pitr             = true
proteger_borrado = false
# ===== Cambio 6: FIN =====
# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión (dentro del Cambio 3) · Autor: Sebastián Bunzli · INICIO =====
# ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 5) · Autor: Sebastián Bunzli · INICIO =====
exigir_jwt = true # César entregó B3 (sesión desde los claims) y B4 (/salud)
# ===== Cambio 9: FIN =====
# ===== Cambio 5: FIN =====
# ===== Cambio 4: S2 Cognito (dentro del Cambio 3) · Autor: Sebastián Bunzli · INICIO =====
# ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 4) · Autor: Sebastián Bunzli · INICIO =====
habilitar_triggers_registro = true # César entregó B6 (src/main/lambda/cognito.js)
# ===== Cambio 9: FIN =====
# ===== Cambio 4: FIN =====
# ===== Cambio 3: FIN =====
