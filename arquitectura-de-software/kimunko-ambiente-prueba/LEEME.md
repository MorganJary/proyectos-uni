# Ambiente temporal kimunko-prueba

Creado el 22-nov-2026 para probar en AWS los cambios 9 a 14 sin tocar dev. Se mantiene activo para la defensa del examen.

Esta carpeta es una copia de `infra/` de la rama `feature/seba-infra` (commit `eb04939`) con dos diferencias, que **no están en el repositorio**:

- `infra/terraform/variables.tf` acepta `prueba` como ambiente, además de `dev` y `prod`.
- `infra/terraform/envs/prueba.tfvars`: igual que `dev.tfvars`, con `env = "prueba"`.

## Datos

| Qué | Valor |
| --- | --- |
| API | https://ytx3urxwod.execute-api.us-east-1.amazonaws.com |
| User Pool | `kimunko-prueba-usuarios` |
| App client | `qsql4kdnckt9jdd72pvv24bg` |
| Estado de Terraform | `s3://kimunko-tfstate-767397681067/kimunko/prueba.tfstate` |
| Bucket de archivos | `kimunko-prueba-pdfs-767397681067` (creado por script, fuera de Terraform) |
| Administrador del seed | `tu-correo@ejemplo.cl` (la contraseña la definió Seba; no está guardada) |

## Mostrarlo en la defensa (Git Bash, con credenciales del laboratorio vigentes)

```bash
curl -s https://ytx3urxwod.execute-api.us-east-1.amazonaws.com/salud
curl -s https://ytx3urxwod.execute-api.us-east-1.amazonaws.com/cursos
```

El primero responde `{"estado":"ok",...}`; el segundo, 401 sin token. Para entrar como administrador: los pasos 3 y 6 de la guía del seed (`read -rsp` para la contraseña, luego `initiate-auth` y `curl` a `/perfil`).

Si el laboratorio borró recursos entre sesiones, se recrean con el `apply` de abajo.

## Recrearlo o destruirlo

Desde esta carpeta, con el backend empaquetado en el repositorio real (`bash infra/scripts/build-lambda.sh` allá):

```bash
cd ~/Downloads/kimunko-ambiente-prueba/infra/terraform
terraform init -reconfigure -backend-config="bucket=kimunko-tfstate-767397681067" -backend-config="key=kimunko/prueba.tfstate" -backend-config="region=us-east-1" -backend-config="use_lockfile=true"
terraform apply -var-file=envs/prueba.tfvars -var="lambda_dir=$(cd ~/OneDrive/Documents/GitHub/REPO_ARQ_202603_16/infra/build/lambda && pwd -W)"
```

Para destruirlo, el mismo `init` y luego `terraform destroy` con las mismas dos variables. El bucket de archivos no lo borra Terraform:

```bash
aws s3 rb s3://kimunko-prueba-pdfs-767397681067 --force
```
