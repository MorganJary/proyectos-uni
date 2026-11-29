#!/usr/bin/env bash
# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Prueba de humo tras desplegar. Uso: smoke.sh <api_url>
# ===== Cambio 9: Infraestructura alineada con el backend de César (B0 a B17) (dentro del Cambio 5) · Autor: Sebastián Bunzli · INICIO =====
# GET /salud (B4 de César): es pública; el resto de la API exige el JWT de Cognito y respondería 401.
# ===== Cambio 9: FIN =====
set -uo pipefail
API="${1:?falta la URL de la API}"
# ===== Cambio 8: Prueba de humo por versión y canario con versión vieja rota (dentro del Cambio 5) · Autor: Sebastián Bunzli · INICIO =====
# Con función y versión (smoke.sh <api_url> <funcion> <version>) prueba esa versión directo, antes del canario:
# el alias live sigue en la versión vieja hasta que el canario la promueva.
if [ $# -ge 3 ]; then
  exec bash "$(dirname "$0")/probar-version.sh" "$2" "$3"
fi
# ===== Cambio 8: FIN =====
for i in 1 2 3 4 5; do
  codigo=$(curl -s -o /dev/null -w '%{http_code}' "$API/salud" || echo 000)
  if [ "$codigo" = "200" ]; then echo "OK: /salud responde"; exit 0; fi
  echo "intento $i: HTTP $codigo"; sleep 5
done
echo "Smoke test fallido"; exit 1
# ===== Cambio 5: FIN =====
