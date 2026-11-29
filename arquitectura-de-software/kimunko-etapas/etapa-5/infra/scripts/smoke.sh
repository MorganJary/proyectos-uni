#!/usr/bin/env bash
# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Prueba de humo tras desplegar. Uso: smoke.sh <api_url>
# Primero GET /salud (B4 de César). Si el backend aún no la expone (404), usa la ruta de progreso,
# válida mientras exigir_jwt = false. Con JWT activo, /salud es obligatoria.
set -uo pipefail
API="${1:?falta la URL de la API}"
for i in 1 2 3 4 5; do
  codigo=$(curl -s -o /dev/null -w '%{http_code}' "$API/salud" || echo 000)
  if [ "$codigo" = "200" ]; then echo "OK: /salud responde"; exit 0; fi
  if [ "$codigo" = "404" ]; then
    if curl -fsS -H 'x-usuario-id: smoke' "$API/cursos/smoke/progreso" >/dev/null; then
      echo "OK: /salud aún no existe; progreso responde"; exit 0
    fi
  fi
  echo "intento $i: HTTP $codigo"; sleep 5
done
echo "Smoke test fallido"; exit 1
# ===== Cambio 5: FIN =====
