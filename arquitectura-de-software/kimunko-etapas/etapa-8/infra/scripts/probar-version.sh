#!/usr/bin/env bash
# ===== Cambio 8: Prueba de humo por versión y canario con versión vieja rota · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Invoca UNA versión concreta de la Lambda de la API, sin pasar por el alias live ni por API Gateway,
# con el mismo evento que mandaría API Gateway HTTP (payload 2.0). Sale con 0 si responde 200.
# Uso: probar-version.sh <funcion> <version>
# Primero GET /salud (B4 de César); si responde 404, la ruta de progreso con x-usuario-id.
set -uo pipefail
FN="${1:?falta el nombre de la función}"
VER="${2:?falta la versión}"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
cd "$TMP"   # rutas relativas: el aws.exe de Windows no entiende las rutas /tmp de Git Bash

# Devuelve el statusCode HTTP que responde la versión para una ruta GET (000 si la invocación falla)
codigo_de() {
  local ruta="$1"
  printf '{"version":"2.0","routeKey":"$default","rawPath":"%s","rawQueryString":"","headers":{"x-usuario-id":"smoke","host":"smoke"},"requestContext":{"http":{"method":"GET","path":"%s","protocol":"HTTP/1.1","sourceIp":"127.0.0.1","userAgent":"smoke"},"stage":"$default","requestId":"smoke","routeKey":"$default"},"isBase64Encoded":false}' \
    "$ruta" "$ruta" > evento.json
  local error
  error=$(aws lambda invoke --function-name "$FN" --qualifier "$VER" --cli-binary-format raw-in-base64-out \
    --payload fileb://evento.json salida.json --query FunctionError --output text 2>/dev/null) || { echo 000; return; }
  if [ "$error" != "None" ]; then echo 000; return; fi
  grep -o '"statusCode":[0-9]*' salida.json | head -1 | cut -d: -f2 || echo 000
}

for i in 1 2 3; do
  codigo=$(codigo_de /salud)
  if [ "$codigo" = "200" ]; then echo "OK: versión $VER responde /salud"; exit 0; fi
  if [ "$codigo" = "404" ]; then
    codigo=$(codigo_de /cursos/smoke/progreso)
    if [ "$codigo" = "200" ]; then echo "OK: versión $VER responde progreso (/salud aún no existe)"; exit 0; fi
  fi
  echo "versión $VER, intento $i: HTTP $codigo"; sleep 3
done
echo "La versión $VER de $FN no responde 200"; exit 1
# ===== Cambio 8: FIN =====
