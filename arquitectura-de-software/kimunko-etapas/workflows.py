"""Escribe .github/workflows/deploy.yml y .github/actions/desplegar/action.yml de cada etapa.

Etapa 2: deploy.yml de main (con el aporte de César) + marcas de los bloques de Seba. Sin acción.
Etapa 3 en adelante: el modelo de César (integrar / liberar con tag / apply o destroy manual) con los
ambientes dev y prod de S1; los pasos pasan a la acción compuesta.
Uso: python workflows.py <deploy.yml de main> <carpeta de etapas>
"""
import sys
from pathlib import Path

A = "Autor: Sebastián Bunzli"
T = {
    1: "Base de infraestructura: Terraform, Lambdas, API, alarmas, canario y pipeline",
    2: "S5 Bucket privado de PDFs creado por script",
    3: "S1 Ambientes dev y prod",
    5: "S3 Authorizer JWT, rutas públicas y puente de sesión",
    6: "S4 Tablas nuevas, PITR y protección de borrado",
    8: "Prueba de humo por versión y canario con versión vieja rota",
}


def ini(c, sangria="", nota=""):
    return f"{sangria}# ===== Cambio {c}: {T[c]}{nota} · {A} · INICIO ====="


def fin(c, sangria=""):
    return f"{sangria}# ===== Cambio {c}: FIN ====="


def deploy_etapa_2(main_yml: str) -> str:
    l = main_yml.replace("\r\n", "\n").split("\n")
    # Cabecera de Seba (líneas 1-2) y job "pruebas" (líneas 33-45, del commit a51d24f)
    i_pruebas = l.index("  pruebas:")
    f_pruebas = l.index("  desplegar:") - 1  # línea en blanco antes de "desplegar"
    salida = [ini(1)] + l[0:2] + [fin(1)] + l[2:i_pruebas] + [ini(1, "  ")] + l[i_pruebas:f_pruebas] + [fin(1, "  ")] + l[f_pruebas:]
    # Igual que en main: sin salto de línea al final, para que el commit solo agregue comentarios
    return "\n".join(salida).rstrip("\n")


CREDENCIALES = """    env:
      AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
      AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
      AWS_SESSION_TOKEN: ${{ secrets.AWS_SESSION_TOKEN }}"""


def deploy(etapa: int) -> str:
    return f"""{ini(1)}
# @responsable: Sebastián (Seba) · rol Infraestructura
# Parte asignada en el Plan de acción KimünKo (16-oct-2026): Terraform, GitHub Actions, canario y alarmas. Creado el 25-oct-2026.
{fin(1)}
# 27-oct-2026 (César): releases con tags y ejecución manual apply | destroy, siguiendo el pipeline de
# referencia del curso (jonyram, rama feature/aws_academy).
{ini(3)}
# 16-nov-2026 (Seba, S1 del Plan v4): el mismo modelo, ahora con dos ambientes.
#   - PR o push a main: INTEGRA (pruebas + plan de dev, sin aplicar nada).
#   - Tag vX.Y.Z: LIBERA en dev (apply + prueba de humo + canario) y después en prod, que espera la
#     aprobación del environment prod. Desplegar no es lo mismo que liberar (Semana 7).
#   - Manual (Actions > Run workflow): apply o destroy sobre el ambiente elegido. prod siempre pide aprobación.
#   Los pasos están en la acción compuesta .github/actions/desplegar: un solo camino para los dos ambientes.
#   El job de caos (S10) se insertará entre dev y prod.
{fin(3)}
name: Pruebas y despliegue

on:
  pull_request:
    branches: [main]
  push:
    branches: [main]
    # Un release es un tag con versión semántica, por ejemplo v0.1.0
    tags: ['v*.*.*']
  # OJO: el botón "Run workflow" solo aparece cuando este archivo ya está en main
  workflow_dispatch:
    inputs:
      accion:
        description: 'Acción de Terraform'
        type: choice
        options: [apply, destroy]
        default: apply
{ini(3, "      ")}
      ambiente:
        description: 'Ambiente'
        type: choice
        options: [dev, prod]
        default: dev
{fin(3, "      ")}

permissions:
  contents: read

env:
  AWS_REGION: us-east-1

jobs:
{ini(1, "  ")}
  pruebas:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm
          cache-dependency-path: backend/package-lock.json
      - run: npm ci
        working-directory: backend
      - run: npm test
        working-directory: backend
{fin(1, "  ")}

{ini(3, "  ")}
  # Integrar: un PR o un push a main solo planifican dev
  plan:
    if: github.event_name == 'pull_request' || (github.event_name == 'push' && github.ref_type == 'branch')
    needs: pruebas
    runs-on: ubuntu-latest
{CREDENCIALES}
    steps:
      - uses: actions/checkout@v4
      - uses: ./.github/actions/desplegar
        with:
          ambiente: dev
          estado-bucket: ${{{{ secrets.TF_STATE_BUCKET }}}}
          accion: plan

  # Liberar en dev: un tag, o una ejecución manual sobre dev
  dev:
    if: github.ref_type == 'tag' || (github.event_name == 'workflow_dispatch' && inputs.ambiente == 'dev')
    needs: pruebas
    runs-on: ubuntu-latest
    environment: dev
    concurrency: despliegue-dev # nunca dos despliegues a la vez sobre el mismo estado
{CREDENCIALES}
    steps:
      - uses: actions/checkout@v4
      - uses: ./.github/actions/desplegar
        with:
          ambiente: dev
          estado-bucket: ${{{{ secrets.TF_STATE_BUCKET }}}}
          accion: ${{{{ github.event_name == 'workflow_dispatch' && inputs.accion || 'apply' }}}}
          release: ${{{{ github.ref_type == 'tag' && github.ref_name || 'sin-release' }}}}

  # Liberar en prod: el mismo tag después de dev, o una ejecución manual sobre prod.
  # El revisor obligatorio se configura en GitHub: Settings > Environments > prod
  prod:
    needs: [pruebas, dev]
    if: >-
      !cancelled() && needs.pruebas.result == 'success' &&
      ((github.ref_type == 'tag' && needs.dev.result == 'success') ||
       (github.event_name == 'workflow_dispatch' && inputs.ambiente == 'prod'))
    runs-on: ubuntu-latest
    environment: prod
    concurrency: despliegue-prod
{CREDENCIALES}
    steps:
      - uses: actions/checkout@v4
      - uses: ./.github/actions/desplegar
        with:
          ambiente: prod
          estado-bucket: ${{{{ secrets.TF_STATE_BUCKET }}}}
          accion: ${{{{ github.event_name == 'workflow_dispatch' && inputs.accion || 'apply' }}}}
          release: ${{{{ github.ref_type == 'tag' && github.ref_name || 'sin-release' }}}}
{fin(3, "  ")}
"""


def paso_humo(etapa: int) -> str:
    s = "    "
    if etapa < 5:
        # Prueba de humo original del Cambio 1 (la misma que tenía deploy.yml)
        return f"""    - name: Smoke test
      if: inputs.accion == 'apply'
      shell: bash
      working-directory: infra/terraform
      run: |
        URL=$(terraform output -raw api_url)
        # Recorre API Gateway, Lambda, Express y una lectura real en DynamoDB
        for i in 1 2 3 4 5; do
          curl -fsS -H "x-usuario-id: smoke" "$URL/cursos/smoke/progreso" && exit 0
          sleep 5
        done
        echo "Smoke test fallido"; exit 1
"""
    if etapa < 8:
        return f"""{ini(5, s, " (dentro del Cambio 3)")}
    - name: Prueba de humo
      if: inputs.accion == 'apply'
      shell: bash
      working-directory: infra/terraform
      run: bash ../scripts/smoke.sh "$(terraform output -raw api_url)"
{fin(5, s)}
"""
    return f"""{ini(8, s, " (dentro del Cambio 3; reemplaza el paso del Cambio 5)")}
    # Antes del canario se prueba la versión nueva por su número: el alias live todavía apunta a la vieja
    - name: Prueba de humo de la versión nueva
      if: inputs.accion == 'apply'
      shell: bash
      working-directory: infra/terraform
      run: |
        bash ../scripts/smoke.sh "$(terraform output -raw api_url)" \\
          "$(terraform output -raw lambda_name)" "$(terraform output -raw lambda_version)"
{fin(8, s)}
"""


def humo_alias(etapa: int) -> str:
    if etapa < 8:
        return ""
    s = "    "
    return f"""
{ini(8, s, " (dentro del Cambio 3)")}
    # Después del canario, lo que ve el usuario: API Gateway → alias live
    - name: Prueba de humo del alias live
      if: inputs.accion == 'apply'
      shell: bash
      working-directory: infra/terraform
      run: bash ../scripts/smoke.sh "$(terraform output -raw api_url)"
{fin(8, s)}
"""


def nota_proteccion(etapa: int) -> str:
    if etapa < 6:
        return ""
    s = "    "
    return f"""{ini(6, s, " (dentro del Cambio 3)")}
    # En prod las tablas tienen protección contra borrado: ahí el destroy falla a propósito en las tablas
{fin(6, s)}
"""


def accion(etapa: int) -> str:
    s = "    "
    return f"""{ini(3)}
# @responsable: Sebastián (Seba) · rol Infraestructura
# Tarea S1 (Plan v4): un mismo camino de despliegue para dev y prod, parametrizado por ambiente.
# Reúne los pasos de deploy.yml, incluidos los de César del 27-oct (verificación de secretos y credenciales,
# nombre del release en el canario y destroy manual).
name: Desplegar ambiente
description: Empaqueta el backend y planifica, aplica (con prueba de humo y canario) o destruye un ambiente
inputs:
  ambiente:
    description: dev o prod
    required: true
  estado-bucket:
    description: Bucket S3 con el estado de Terraform (secret TF_STATE_BUCKET)
    required: true
  accion:
    description: "plan (pull requests y push a main), apply o destroy"
    default: plan
  release:
    description: Nombre del release (el tag vX.Y.Z); se muestra en el log del canario
    default: sin-release
runs:
  using: composite
  steps:
    # Si falta un secret, se falla con un mensaje claro y no con un error de AWS más adelante (César, 27-oct)
    - name: Verificar secretos de Learner Lab
      shell: bash
      env:
        BUCKET: ${{{{ inputs.estado-bucket }}}}
      run: |
        if [ -z "$AWS_ACCESS_KEY_ID" ] || [ -z "$AWS_SECRET_ACCESS_KEY" ] || [ -z "$AWS_SESSION_TOKEN" ] || [ -z "$BUCKET" ]; then
          echo "::error::Faltan secretos AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY / AWS_SESSION_TOKEN / TF_STATE_BUCKET (ver infra/CONTRATO.md)"
          exit 1
        fi

    # Las credenciales del lab vencen al cerrar la sesión: si expiraron, se detiene aquí (César, 27-oct)
    - name: Validar credenciales (falla rápido si el token expiró)
      shell: bash
      run: aws sts get-caller-identity --query Arn --output text

    - uses: actions/setup-node@v4
      with:
        node-version: 22

    - name: Empaquetar backend
      shell: bash
      run: bash infra/scripts/build-lambda.sh

    - uses: hashicorp/setup-terraform@v3
      with:
        terraform_version: 1.11.4

{ini(2, s, " (dentro del Cambio 3)")}
    - name: Bucket de PDFs (fuera de Terraform por la SCP de Academy)
      if: inputs.accion != 'destroy'
      shell: bash
      env:
        ENTORNO: ${{{{ inputs.ambiente }}}}
      run: bash infra/scripts/crear-bucket-pdfs.sh
{fin(2, s)}

    - name: Terraform init (estado separado por ambiente)
      shell: bash
      working-directory: infra/terraform
      run: |
        terraform init \\
          -backend-config="bucket=${{{{ inputs.estado-bucket }}}}" \\
          -backend-config="key=kimunko/${{{{ inputs.ambiente }}}}.tfstate" \\
          -backend-config="region=us-east-1" \\
          -backend-config="use_lockfile=true"

    - name: Terraform fmt, validate y plan
      if: inputs.accion != 'destroy'
      shell: bash
      working-directory: infra/terraform
      run: |
        terraform fmt -check -recursive
        terraform validate
        terraform plan -input=false \\
          -var-file="envs/${{{{ inputs.ambiente }}}}.tfvars" \\
          -var="lambda_dir=${{{{ github.workspace }}}}/infra/build/lambda" \\
          -out=tfplan

    # Solo un release (tag) o una ejecución manual con accion = apply aplican
    - name: Terraform apply
      if: inputs.accion == 'apply'
      shell: bash
      working-directory: infra/terraform
      run: terraform apply -input=false tfplan

{paso_humo(etapa)}
    # El canario libera de a poco la versión nueva: 10 %, mira las alarmas y promueve o revierte
    - name: Canario
      if: inputs.accion == 'apply'
      shell: bash
      working-directory: infra/terraform
      env:
        RELEASE: ${{{{ inputs.release }}}}
      run: |
        echo "Release ${{RELEASE}} = versión $(terraform output -raw lambda_version) de la Lambda"
        chmod +x ../scripts/canary.sh
        ../scripts/canary.sh \\
          "$(terraform output -raw lambda_name)" \\
          "$(terraform output -raw lambda_version)" \\
          "$(terraform output -raw api_url)" \\
          "$(terraform output -raw alarmas)"
{humo_alias(etapa)}
    # Destruir: solo a mano con accion = destroy, al terminar de usar el lab, para no gastar presupuesto (César, 27-oct).
    # Borra lo que creó Terraform; no borra el bucket de PDFs ni el del estado, que no los creó Terraform.
{nota_proteccion(etapa)}    - name: Terraform destroy
      if: inputs.accion == 'destroy'
      shell: bash
      working-directory: infra/terraform
      run: |
        terraform destroy -input=false -auto-approve \\
          -var-file="envs/${{{{ inputs.ambiente }}}}.tfvars" \\
          -var="lambda_dir=${{{{ github.workspace }}}}/infra/build/lambda"
{fin(3)}
"""


def main():
    main_yml = Path(sys.argv[1]).read_text(encoding="utf-8")
    raiz = Path(sys.argv[2])
    for etapa in range(2, 9):
        base = raiz / f"etapa-{etapa}" / ".github"
        (base / "workflows").mkdir(parents=True, exist_ok=True)
        if etapa == 2:
            (base / "workflows" / "deploy.yml").write_text(deploy_etapa_2(main_yml), encoding="utf-8", newline="\n")
            continue
        (base / "workflows" / "deploy.yml").write_text(deploy(etapa), encoding="utf-8", newline="\n")
        (base / "actions" / "desplegar").mkdir(parents=True, exist_ok=True)
        (base / "actions" / "desplegar" / "action.yml").write_text(accion(etapa), encoding="utf-8", newline="\n")
    print("workflows listos")


if __name__ == "__main__":
    main()
