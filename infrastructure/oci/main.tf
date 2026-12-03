terraform {
  required_version = "~> 1.17.0"

  required_providers {
    oci = {
      source  = "oracle/oci"
      version = "9.14.0"
    }
  }

  # Se configura al iniciar con un bucket y una clave exclusivos para hotel-isa.
  backend "oci" {}
}

provider "oci" {
  region = var.region
}

locals {
  name = "hotel-isa"
  tags = { project = local.name }
  ingress = {
    for rule in concat(
      [for cidr in distinct(compact([var.ssh_cidr, var.deploy_runner_ssh_cidr])) : { port = 22, cidr = cidr }],
      [{ port = 80, cidr = "0.0.0.0/0" }, { port = 443, cidr = "0.0.0.0/0" }]
    ) : "${rule.port}-${rule.cidr}" => rule
  }
}

resource "oci_core_vcn" "hotel" {
  compartment_id = var.compartment_ocid
  display_name   = local.name
  cidr_blocks    = ["10.43.0.0/16"]
  freeform_tags  = local.tags
}

resource "oci_core_internet_gateway" "hotel" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.hotel.id
  display_name   = "${local.name}-internet"
  freeform_tags  = local.tags
}

resource "oci_core_route_table" "public" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.hotel.id
  display_name   = "${local.name}-public"
  freeform_tags  = local.tags

  route_rules {
    destination       = "0.0.0.0/0"
    destination_type  = "CIDR_BLOCK"
    network_entity_id = oci_core_internet_gateway.hotel.id
  }
}

resource "oci_core_security_list" "public" {
  compartment_id = var.compartment_ocid
  vcn_id         = oci_core_vcn.hotel.id
  display_name   = "${local.name}-public"
  freeform_tags  = local.tags

  dynamic "ingress_security_rules" {
    for_each = local.ingress
    content {
      protocol = "6"
      source   = ingress_security_rules.value.cidr
      tcp_options {
        min = ingress_security_rules.value.port
        max = ingress_security_rules.value.port
      }
    }
  }

  egress_security_rules {
    protocol    = "all"
    destination = "0.0.0.0/0"
  }
}

resource "oci_core_subnet" "public" {
  compartment_id    = var.compartment_ocid
  vcn_id            = oci_core_vcn.hotel.id
  display_name      = "${local.name}-public"
  cidr_block        = "10.43.1.0/24"
  route_table_id    = oci_core_route_table.public.id
  security_list_ids = [oci_core_security_list.public.id]
  freeform_tags     = local.tags
}

resource "oci_core_subnet" "private" {
  compartment_id             = var.compartment_ocid
  vcn_id                     = oci_core_vcn.hotel.id
  display_name               = "${local.name}-private"
  cidr_block                 = "10.43.2.0/24"
  prohibit_public_ip_on_vnic = true
  freeform_tags              = local.tags
}

resource "oci_core_instance" "hotel" {
  availability_domain = var.availability_domain
  compartment_id      = var.compartment_ocid
  display_name        = local.name
  shape               = "VM.Standard.A1.Flex"
  freeform_tags       = local.tags

  shape_config {
    ocpus         = 1
    memory_in_gbs = 6
  }

  source_details {
    source_type = "image"
    source_id   = var.ubuntu_2404_image_ocid
  }

  create_vnic_details {
    subnet_id        = oci_core_subnet.public.id
    assign_public_ip = true
  }

  metadata = {
    ssh_authorized_keys = trimspace(var.ssh_public_key)
  }
}

output "public_ip" {
  description = "IP pública de la VM Hotel ISA."
  value       = oci_core_instance.hotel.public_ip
}

output "instance_id" {
  description = "OCID de la VM creada exclusivamente para Hotel ISA."
  value       = oci_core_instance.hotel.id
}
