provider "aws" {
  region = "us-east-1"
}


# VPC

resource "aws_vpc" "main" {
  cidr_block = "10.0.0.0/16"

  tags = {
    Name = "main-vpc"
  }
}


# Internet Gateway

resource "aws_internet_gateway" "igw" {
  vpc_id = aws_vpc.main.id

  tags = {
    Name = "main-igw"
  }
}


# Subnet pública

resource "aws_subnet" "public" {
  vpc_id                  = aws_vpc.main.id
  cidr_block              = "10.0.1.0/24"
  map_public_ip_on_launch = true

  tags = {
    Name = "public-subnet"
  }
}


# Route Table

resource "aws_route_table" "rt" {
  vpc_id = aws_vpc.main.id

  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }

  tags = {
    Name = "public-rt"
  }
}


# Asociación Route Table

resource "aws_route_table_association" "rta" {
  subnet_id      = aws_subnet.public.id
  route_table_id = aws_route_table.rt.id
}


# Security Group

resource "aws_security_group" "mongo_sg" {
  name   = "mongo_sg"
  vpc_id = aws_vpc.main.id

  ingress {
    description = "SSH"
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    description = "MongoDB"
    from_port   = 27017
    to_port     = 27017
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    description = "Allow all outbound"
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name = "mongo-sg"
  }
}


# EC2 Instancia

resource "aws_instance" "mongo_server" {
  ami           = "ami-0fc5d935ebf8bc3bc" # Ubuntu 22.04
  instance_type = "t2.micro"

  subnet_id = aws_subnet.public.id

  vpc_security_group_ids = [aws_security_group.mongo_sg.id]

  user_data = <<-EOF
              #!/bin/bash
              apt update -y
              apt install -y gnupg curl

              curl -fsSL https://pgp.mongodb.com/server-6.0.asc | \
              gpg --dearmor -o /usr/share/keyrings/mongodb-server-6.0.gpg

              echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-6.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/6.0 multiverse" | \
              tee /etc/apt/sources.list.d/mongodb-org-6.0.list

              apt update -y
              apt install -y mongodb-org

              systemctl start mongod
              systemctl enable mongod
              EOF

  tags = {
    Name = "MongoServerLab"
  }
}


# Output IP pública

output "ip_publica" {
  value = aws_instance.mongo_server.public_ip
}