output "ips_publicas" {
  description = "IPs publicas de los nodos (acceso SSH desde su equipo)"
  value       = aws_instance.mongo[*].public_ip
}

output "ips_privadas" {
  description = "IPs privadas de los nodos (para configurar el Replica Set)"
  value       = aws_instance.mongo[*].private_ip
}