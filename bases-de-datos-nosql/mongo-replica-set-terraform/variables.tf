variable "region" {
  description = "Region de AWS donde se desplegaran los recursos"
  default     = "us-east-1"
}

variable "instance_type" {
  description = "Tipo de instancia EC2 para cada nodo"
  default     = "t3.medium"
}

variable "public_key_path" {
  description = "Ruta a la clave publica SSH generada en la Parte 1"
  default     = "~/.ssh/mongo_key.pub"
}