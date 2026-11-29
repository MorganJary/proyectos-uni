"""Copia una etapa al repositorio real respetando los finales de línea con que main guarda cada archivo.

Uso: python copiar_etapa.py <carpeta de etapas> <n> <repo>
"""
import sys
from pathlib import Path

# En main estos archivos están guardados con CRLF; el resto (y los archivos nuevos) con LF
CRLF = {"infra/.gitignore", "infra/CONTRATO.md", "infra/terraform/main.tf",
        "infra/terraform/outputs.tf", "infra/terraform/variables.tf"}
EXCLUIR = {".github/workflows/ci.yml"}  # no es parte del trabajo de Seba


def main():
    origen = Path(sys.argv[1]) / f"etapa-{sys.argv[2]}"
    repo = Path(sys.argv[3])
    for archivo in sorted(p for p in origen.rglob("*") if p.is_file()):
        rel = archivo.relative_to(origen).as_posix()
        if rel in EXCLUIR:
            continue
        texto = archivo.read_text(encoding="utf-8").replace("\r\n", "\n")
        if rel in CRLF:
            texto = texto.replace("\n", "\r\n")
        destino = repo / rel
        destino.parent.mkdir(parents=True, exist_ok=True)
        destino.write_bytes(texto.encode("utf-8"))
        print(rel)


if __name__ == "__main__":
    main()
