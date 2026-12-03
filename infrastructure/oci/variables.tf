variable "region" {
  type        = string
  description = "Región de OCI donde se creará Hotel ISA."
}

variable "compartment_ocid" {
  type        = string
  description = "OCID del compartimento de los recursos nuevos del hotel."
}

variable "availability_domain" {
  type        = string
  description = "Dominio de disponibilidad de la región elegida."
}

variable "ubuntu_2404_image_ocid" {
  type        = string
  description = "OCID regional de Canonical Ubuntu 24.04 para ARM64/A1.Flex."
}

variable "ssh_public_key" {
  type        = string
  description = "Clave pública SSH para el usuario ubuntu de esta VM."
}

variable "ssh_cidr" {
  type        = string
  description = "IPv4 autorizada para SSH con prefijo /32."

  validation {
    condition     = can(cidrnetmask(var.ssh_cidr)) && endswith(var.ssh_cidr, "/32")
    error_message = "Indica una dirección IPv4 con prefijo /32 para SSH."
  }
}

variable "deploy_runner_ssh_cidr" {
  type        = string
  default     = ""
  description = "IPv4 temporal /32 del runner de despliegue; vacía fuera del apply."

  validation {
    condition     = var.deploy_runner_ssh_cidr == "" || (can(cidrnetmask(var.deploy_runner_ssh_cidr)) && endswith(var.deploy_runner_ssh_cidr, "/32"))
    error_message = "Indica una IPv4 temporal /32 o deja el valor vacío."
  }
}
