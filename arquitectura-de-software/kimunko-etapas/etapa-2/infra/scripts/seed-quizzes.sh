#!/usr/bin/env bash
# ===== Cambio 1: Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline · Autor: Sebastián Bunzli · INICIO =====
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
# Siembra un quiz de demostración en la tabla de quizzes (las tablas nacen vacías).
# Los quizzes reales vendrán del script de migración desde Supabase.
# Uso: ./seed-quizzes.sh [nombre-de-tabla]    (por defecto kimunko-quizzes)
set -euo pipefail
TABLA="${1:-kimunko-quizzes}"
aws dynamodb put-item --table-name "$TABLA" --item '{
  "id":            {"S": "q-demo"},
  "moduloId":      {"S": "m-demo"},
  "puntajeMinimo": {"N": "60"},
  "maxIntentos":   {"N": "3"},
  "preguntas": {"L": [
    {"M": {"id": {"S": "p1"}, "texto": {"S": "Pregunta 1 de demostración"}, "correcta": {"S": "a"}}},
    {"M": {"id": {"S": "p2"}, "texto": {"S": "Pregunta 2 de demostración"}, "correcta": {"S": "b"}}}
  ]}
}'
echo "Quiz q-demo sembrado en $TABLA. Probar:"
echo '  curl -X POST "$API_URL/quizzes/q-demo/intentos" -H "x-usuario-id: u1" -H "content-type: application/json" \'
echo '       -d '"'"'{"cursoId":"c1","respuestas":{"p1":"a","p2":"b"}}'"'"
# ===== Cambio 1: FIN =====
