# Infraestructura Hotel ISA (preparada, no desplegada)

`oci/` define recursos nuevos y exclusivos de este proyecto: VCN `10.43.0.0/16`, subred pública `10.43.1.0/24`, subred privada `10.43.2.0/24`, gateway, reglas SSH/HTTP/HTTPS y una VM ARM64 con imagen Canonical Ubuntu 24.04 e IP pública. No importa ni modifica las VM del portafolio.

El backend de estado es OCI Object Storage. Debe usarse un bucket de estado y una clave **exclusiva**, por ejemplo `hotel-isa/terraform.tfstate`; la clave del portafolio no sirve. `terraform init`, `plan`, `apply` y `destroy` aún no se han ejecutado contra OCI. Las entradas requeridas son región, compartimento, dominio de disponibilidad, OCID regional de Ubuntu 24.04 para A1.Flex, clave pública SSH y origen SSH `/32`. El `ssh_cidr` limita la administración; los puertos 80 y 443 quedan públicos.

`ansible/site.yml` instala Docker, Compose, Git, UFW e iptables en Ubuntu 24.04, aplica reglas persistentes de UFW y comprueba su cadena de iptables. Despliega la imagen pública de Docker Hub usando el SHA elegido. Se requiere Ansible y las colecciones indicadas en `ansible/requirements.yml` en un runner Linux con acceso SSH desde la IP autorizada. El playbook no se ha ejecutado en una VM.

El job `validar-infraestructura` de `dev` comprueba Compose, formato y validación de Terraform sin backend remoto, y sintaxis de Ansible. Todavía faltan las credenciales y el bucket de estado de OCI, la clave SSH de despliegue, el dominio y zona de Cloudflare, TLS en el origen y la integración de `apply`/`destroy` en GitHub Actions. La web con este playbook respondería por HTTP; no se debe anunciar HTTPS como listo antes de configurarlo y probarlo.
