#!/usr/bin/env bash
# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
# Canario con alias de Lambda: manda PESO del tráfico a la versión nueva,
# genera carga, vigila las alarmas y promueve o revierte.
# Uso: canary.sh <funcion> <version_nueva> <api_url> "<alarma1 alarma2>"
set -euo pipefail

FN="$1"; NEW="$2"; API_URL="$3"; ALARMAS="$4"
ALIAS="live"
PESO="${PESO:-0.1}"       # 10% a la versión nueva
ESPERA="${ESPERA:-180}"   # segundos de observación
# ===== Cambio 5: S3 Authorizer JWT, rutas públicas y puente de sesión (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
# Ruta de carga: /salud si el backend ya la expone; si no, la ruta de progreso (recorre Express y DynamoDB)
if [ -z "${RUTA:-}" ]; then
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "${API_URL}/salud")" = "200" ]; then
    RUTA="/salud"
  else
    RUTA="/cursos/canario/progreso"
  fi
fi
# ===== Cambio 5: FIN =====

OLD=$(aws lambda get-alias --function-name "$FN" --name "$ALIAS" \
      --query FunctionVersion --output text)

if [ "$OLD" = "$NEW" ]; then
  echo "El alias ya apunta a la versión $NEW (sin versión anterior distinta: primer despliegue o ya promovida). Nada que canarear."
  exit 0
fi

# ===== Cambio 8: Prueba de humo por versión y canario con versión vieja rota (dentro del Cambio 1) · Autor: Sebastián Bunzli · INICIO =====
# La versión nueva tiene que responder antes de recibir tráfico real
if ! bash "$(dirname "$0")/probar-version.sh" "$FN" "$NEW"; then
  echo "La versión nueva $NEW no responde: no se toca el alias (sigue en $OLD)"
  exit 1
fi
# Si la versión vieja ya está rota, el canario no sirve: el 90 % del tráfico fallaría, saltaría la alarma
# y se "revertiría" a la versión rota. En ese caso se promueve la nueva, que acaba de responder bien.
if ! bash "$(dirname "$0")/probar-version.sh" "$FN" "$OLD"; then
  echo "La versión $OLD (live) ya no responde: se promueve la $NEW sin canario"
  aws lambda update-alias --function-name "$FN" --name "$ALIAS" \
    --function-version "$NEW" --routing-config '{"AdditionalVersionWeights":{}}' >/dev/null
  exit 0
fi
# ===== Cambio 8: FIN =====

echo "Canario: versión $OLD (90%) y versión $NEW (${PESO})"
aws lambda update-alias --function-name "$FN" --name "$ALIAS" \
  --function-version "$OLD" \
  --routing-config "{\"AdditionalVersionWeights\":{\"$NEW\":$PESO}}" >/dev/null

revertir() {
  echo "ALARMA activa: revirtiendo a la versión $OLD"
  aws lambda update-alias --function-name "$FN" --name "$ALIAS" \
    --function-version "$OLD" --routing-config '{"AdditionalVersionWeights":{}}' >/dev/null
  exit 1
}

# Generador de carga (poco tráfico real = canario sin datos)
(
  end=$((SECONDS + ESPERA))
  while [ $SECONDS -lt $end ]; do
    curl -s -o /dev/null -H "x-usuario-id: canario" "${API_URL}${RUTA}" || true
    sleep 0.2
  done
) &
CARGA=$!
trap 'kill $CARGA 2>/dev/null || true' EXIT

end=$((SECONDS + ESPERA))
while [ $SECONDS -lt $end ]; do
  sleep 30
  EN_ALARMA=$(aws cloudwatch describe-alarms --alarm-names $ALARMAS \
    --query 'MetricAlarms[?StateValue==`ALARM`].AlarmName' --output text)
  if [ -n "$EN_ALARMA" ]; then
    echo "En alarma: $EN_ALARMA"
    revertir
  fi
  echo "Sin alarmas ($(( end > SECONDS ? end - SECONDS : 0 ))s restantes)"
done

echo "Canario sano: promoviendo versión $NEW al 100%"
aws lambda update-alias --function-name "$FN" --name "$ALIAS" \
  --function-version "$NEW" --routing-config '{"AdditionalVersionWeights":{}}' >/dev/null
# ===== Cambio 1: FIN =====
