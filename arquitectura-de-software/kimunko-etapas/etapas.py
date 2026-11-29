"""Genera el contenido de infra/ en cada etapa (2 a 8) a partir de los archivos finales marcados.

Etapa N = solo los bloques de los cambios 1..N. Si un bloque de un cambio posterior reemplazó texto que ya
existía, se restituye el texto anterior (REEMPLAZOS). deploy.yml y action.yml se escriben a mano por etapa.
Uso: python etapas.py <repo_local_con_historial> <salida>
"""
import re
import subprocess
import sys
from pathlib import Path

INI = re.compile(r"===== Cambio (\d+): .*· INICIO =====")
FIN = re.compile(r"===== Cambio (\d+): FIN =====")

# (archivo, cambio, n.º de aparición del bloque de ese cambio en el archivo) -> texto anterior al cambio
REEMPLAZOS = {
    ("infra/terraform/main.tf", 3, 0): '  name         = "${var.project}-eventos"',
    ("infra/terraform/main.tf", 3, 1): '  name         = "${var.project}-progreso"',
    ("infra/terraform/main.tf", 3, 2): '  name         = "${var.project}-quizzes"',
    ("infra/terraform/main.tf", 5, 0): "  handler          = var.api_handler",
    ("infra/terraform/main.tf", 6, 4): "\n".join([
        "    variables = {",
        "      TABLA_QUIZZES  = aws_dynamodb_table.quizzes.name",
        "      TABLA_EVENTOS  = aws_dynamodb_table.eventos.name",
        "      TABLA_PROGRESO = aws_dynamodb_table.progreso.name",
        "      BUCKET_NAME    = local.bucket_pdfs",
        "    }",
    ]),
    ("infra/terraform/main.tf", 6, 5): "\n".join([
        "    variables = {",
        "      TABLA_QUIZZES  = aws_dynamodb_table.quizzes.name",
        "      TABLA_EVENTOS  = aws_dynamodb_table.eventos.name",
        "      TABLA_PROGRESO = aws_dynamodb_table.progreso.name",
        "    }",
    ]),
    ("infra/terraform/cognito.tf", 6, 0): "\n".join([
        "    variables = {",
        "      TABLA_QUIZZES  = aws_dynamodb_table.quizzes.name",
        "      TABLA_EVENTOS  = aws_dynamodb_table.eventos.name",
        "      TABLA_PROGRESO = aws_dynamodb_table.progreso.name",
        "    }",
    ]),
    ("infra/terraform/variables.tf", 3, 0): '  type    = string\n  default = "dev"',
    ("infra/scripts/seed-quizzes.sh", 3, 0): "# Uso: ./seed-quizzes.sh [nombre-de-tabla]    (por defecto kimunko-quizzes)",
    ("infra/scripts/seed-quizzes.sh", 3, 1): 'TABLA="${1:-kimunko-quizzes}"',
    ("infra/scripts/canary.sh", 5, 0): 'RUTA="${RUTA:-/cursos/canario/progreso}"   # recorre Express y DynamoDB',
    ("infra/CONTRATO.md", 3, 0): "Tablas `kimunko-eventos` (Streams), `kimunko-progreso`, `kimunko-quizzes`; Lambda `api` con alias `live`;",
}

# Líneas sin marca que solo existen desde una etapa (títulos de sección de CONTRATO.md)
DESDE = {
    "infra/CONTRATO.md": {"## Cambios del 16-nov (S1 a S3)": 3, "## Cambios del 17-nov (S3 y S4)": 3},
}

# Ajustes que tiene main y no la copia local (mensajes de canary.sh en el commit a51d24f)
AJUSTES_MAIN = {
    "infra/scripts/canary.sh": [
        ('echo "El alias ya apunta a la versión $NEW (primer despliegue). Nada que canarear."',
         'echo "El alias ya apunta a la versión $NEW (sin versión anterior distinta: primer despliegue o ya promovida). Nada que canarear."'),
        ('echo "Sin alarmas ($((end - SECONDS))s restantes)"',
         'echo "Sin alarmas ($(( end > SECONDS ? end - SECONDS : 0 ))s restantes)"'),
    ],
    # El mapa de tablas de las Lambdas de registro lo cambió el Cambio 6 (antes eran las 3 tablas)
    "infra/terraform/cognito.tf": [
        ("    variables = local.tablas_env\n",
         "    # ===== Cambio 6: S4 Tablas nuevas, PITR y protección de borrado (dentro del Cambio 4) · Autor: Sebastián Bunzli · INICIO =====\n"
         "    variables = local.tablas_env\n"
         "    # ===== Cambio 6: FIN =====\n"),
    ],
    # Alineación original de main; desde la etapa 3 terraform fmt la deja como corresponde
    "infra/terraform/main.tf": [
        ('  function_name = "${local.name}-api"\n  role          = data.aws_iam_role.lab.arn\n  runtime       = "nodejs22.x"',
         '  function_name    = "${local.name}-api"\n  role             = data.aws_iam_role.lab.arn\n  runtime          = "nodejs22.x"'),
    ],
    "infra/terraform/variables.tf": [
        ('variable "proyector_handler" {\n  type    = string\n  default = "src/main/lambda/proyector.handler"',
         'variable "proyector_handler" {\n  type        = string\n  default     = "src/main/lambda/proyector.handler"'),
    ],
}

# Archivos que nacen en una etapa (su primera línea, como el shebang, queda fuera de los bloques)
ARCHIVO_DESDE = {"infra/scripts/smoke.sh": 5, "infra/scripts/probar-version.sh": 8, "infra/CAMBIOS.md": 7}

A_MANO = {".github/workflows/deploy.yml", ".github/actions/desplegar/action.yml"}
# Documentos de avance: en la etapa 7 se toma la versión del commit del despliegue (HEAD~1)
DOCS_ETAPA_7 = {"infra/AVANCE.md", "infra/CAMBIOS.md"}


def git_show(repo, ref, ruta):
    return subprocess.run(["git", "-C", repo, "show", f"{ref}:{ruta}"], capture_output=True, check=True).stdout.decode("utf-8")


def filtrar(ruta, texto, etapa):
    lineas = texto.split("\n")
    final_nl = lineas[-1] == ""
    if final_nl:
        lineas.pop()
    pila, aparicion, salida = [], {}, []
    for linea in lineas:
        m = INI.search(linea)
        if m:
            c = int(m.group(1))
            n = aparicion.get(c, 0)
            aparicion[c] = n + 1
            visible_padre = all(x <= etapa for x in pila)
            pila.append(c)
            if visible_padre and c <= etapa:
                salida.append(linea)
            elif visible_padre and (ruta, c, n) in REEMPLAZOS:
                salida.extend(REEMPLAZOS[(ruta, c, n)].split("\n"))
            continue
        m = FIN.search(linea)
        if m:
            c = pila.pop()
            assert c == int(m.group(1)), (ruta, linea)
            if all(x <= etapa for x in pila) and c <= etapa:
                salida.append(linea)
            continue
        if all(x <= etapa for x in pila) and DESDE.get(ruta, {}).get(linea.strip(), 0) <= etapa:
            salida.append(linea)
    assert not pila, ruta
    # Archivo sin contenido propio en esta etapa (todo pertenecía a cambios posteriores)
    if not any(l.strip() for l in salida):
        return None
    while salida and not salida[-1].strip():
        salida.pop()
    texto = "\n".join(salida) + ("\n" if final_nl else "")
    texto = re.sub(r"\n{3,}", "\n\n", texto)
    # Al quitar un bloque al final de un recurso queda una línea en blanco antes de la llave de cierre
    return re.sub(r"\n\n([ \t]*\})", r"\n\1", texto)


def main():
    repo, salida = sys.argv[1], Path(sys.argv[2])
    rutas = subprocess.run(["git", "-C", repo, "ls-files", "infra", ".github"], capture_output=True, check=True,
                           text=True).stdout.split()
    for etapa in range(2, 9):
        destino = salida / f"etapa-{etapa}"
        for ruta in rutas:
            if ruta in A_MANO or etapa < ARCHIVO_DESDE.get(ruta, 0):
                continue
            ref = "HEAD~1" if (ruta in DOCS_ETAPA_7 and etapa == 7) else "HEAD"
            texto = git_show(repo, ref, ruta)
            for viejo, nuevo in AJUSTES_MAIN.get(ruta, []):
                assert viejo in texto, (ruta, viejo)
                texto = texto.replace(viejo, nuevo)
            resultado = filtrar(ruta, texto, etapa)
            if resultado is None:
                continue
            archivo = destino / ruta
            archivo.parent.mkdir(parents=True, exist_ok=True)
            archivo.write_text(resultado, encoding="utf-8", newline="\n")
        print(f"etapa {etapa}: {sum(1 for p in destino.rglob('*') if p.is_file())} archivos")


if __name__ == "__main__":
    main()
