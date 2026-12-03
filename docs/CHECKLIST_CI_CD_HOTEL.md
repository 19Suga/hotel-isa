# Checklist CI/CD — Hotel ISA

Estado verificado al 3 de diciembre de 2026. La entrega CI/CD de este repositorio corresponde a la web; la app móvil se mantiene en el proyecto original y no bloquea el despliegue web. Los workflows de `dev` y `main` tienen ejecuciones aprobadas en GitHub Actions; la infraestructura OCI del hotel sigue sin desplegar.

## Revisión antes de llevar cambios a main

- [x] Comprobar las dos carpetas Git. Esta copia quedó en `dev`; `dev`, `main`, `origin/dev` y `origin/main` apuntan a `4f3e09f`. El original permanece en `docs/HOTEL-12-entrega-ingeniero`, cinco commits por delante de su rama remota y con cambios de trabajo sin publicar. No se modificó el original.
- [x] Comparar archivos del código fuente y manifiestos presentes en el original con esta copia: 117 coinciden byte a byte (incluidos siete helpers móviles compartidos); cinco difieren en `package.json`, `package-lock.json`, `src/e2e/hotel.spec.ts`, `src/test/integration.test.tsx` y `src/test/setup.ts` de la web. Las diferencias corresponden a dependencias/configuración y pruebas de esta entrega. Otros 99 archivos del original, todos de `HotelApp`, no están en esta copia; la app móvil completa no forma parte de la entrega versionada aquí. Esta comparación no valida las operaciones pendientes de Supabase ni sustituye una revisión funcional de móvil.
- [x] Publicar en `dev` los commits `6bd727a` y `96d0a1f` y confirmar el SHA remoto `96d0a1f8acfe7ac63536fa4edddd1a63ca992d19`.
- [x] Verificar [GitHub Actions dev #9](https://github.com/19Suga/hotel-isa/actions/runs/47087679845): estado **Success** para `96d0a1f`, con los jobs `TypeScript, ESLint y Vitest` y `Terraform, Ansible y Compose` aprobados. La suite E2E pública forma parte del job web; las 15 E2E operativas solo se ejecutaron localmente. GitHub mostró tres avisos de dependencias de hooks de React y dos avisos sobre acciones que usan Node.js 20.
- [x] Delimitar el alcance de esta entrega a la web por indicación del usuario. Los 99 archivos de `HotelApp` y las verificaciones propias del móvil permanecen en el proyecto original; no se fusionarán aquí para publicar la web en `main`.

## Reconocimiento de OCI y dominio (3 de diciembre de 2026)

- [x] Comprobar en la consola OCI del arrendamiento `russelluna4321` que la única región suscrita es **UK South (London)** (`uk-london-1`). La lista de compartimentos activos muestra solo la raíz, con cero subcompartimentos; la lista de instancias de la raíz en esa región no muestra elementos. Esta observación no certifica otras regiones ni otros arrendamientos.
- [x] Comprobar localmente que no hay configuración `~/.oci/config` ni estado Terraform del hotel en esta copia; Terraform está disponible, Ansible no está instalado en la terminal aislada. No se ejecutaron `init`, `plan`, `apply` ni `destroy` contra OCI.
- [x] Comprobar que `dash.cloudflare.com` solicita iniciar sesión en este Chrome; no se identificó una zona o dominio del hotel. No se modificó DNS ni TLS.
- [x] Preparar en `dev` `deploy-oci.yml` con activación manual y automática condicionada a `HOTEL_DEPLOY_ENABLED=true`, estado exclusivo, imagen por SHA, Ansible, comprobación HTTP y cierre del SSH temporal del runner. `terraform fmt -check` pasó localmente. La ejecución real de este workflow sigue pendiente.
- [x] Publicar `9ced754` en `origin/dev` y verificar [GitHub Actions dev #11](https://github.com/19Suga/hotel-isa/actions/runs/47091946081): **Success** en `TypeScript, ESLint y Vitest` y `Terraform, Ansible y Compose`. GitHub registró tres avisos de hooks de React y dos avisos de Node.js 20. La validación estática de infraestructura pasó; `deploy-oci.yml` no se ejecutó y OCI no recibió recursos.
- [x] Publicar `4f3e09f` en `origin/dev` y verificar [GitHub Actions dev #12](https://github.com/19Suga/hotel-isa/actions/runs/47095756582): **Success** en ambos jobs. Avanzar `main` por fast-forward al mismo commit y verificar [GitHub Actions main #6](https://github.com/19Suga/hotel-isa/actions/runs/47096629932): **Success** al construir y publicar la imagen web en Docker Hub. El [workflow OCI #1](https://github.com/19Suga/hotel-isa/actions/runs/47096775360) quedó **Skipped**; no desplegó una VM.
- [x] Revisar sin crear recursos el formulario OCI en Londres: aparecen `XPJl:UK-LONDON-1-AD-1`, `AD-2` y `AD-3`; Canonical Ubuntu 24.04 Minimal aarch64, compilación `2026.11.05-0`, selecciona `VM.Standard.A1.Flex` con 1 OCPU y 6 GB. El estimador mostró USD 2/mes para el volumen de inicio. Se canceló el formulario; la capacidad real y el OCID de imagen siguen pendientes de comprobar.
- [x] Crear y verificar el compartimento `hotel-isa` en Londres y el bucket exclusivo `hotel-isa-terraform-state` dentro de él. El bucket aparece privado, estándar, cifrado con clave gestionada por Oracle y con control de versiones activo; al verificarlo tenía 0 objetos y 0 bytes. Su espacio de nombres es `lrq7pb5rxnnx`. No se creó todavía una VM ni se escribió estado Terraform.
- [x] Consultar desde Cloud Shell los dominios AD-1, AD-2 y AD-3 y la imagen regional `Canonical-Ubuntu-24.04-aarch64-2026.11.05-0` compatible con `VM.Standard.A1.Flex` (`ocid1.image.oc1.uk-london-1.aaaaaaaaspwktwbu7rhxxahpkkomxoodubywaqwehzsp7s4wfhdj4vwpvowa`). En AD-1 la consulta de límites mostró 41 OCPU y 277 GB disponibles a nivel de cuota para el compartimento; esto no garantiza capacidad física al lanzar la VM. La lista de instancias del compartimento estaba vacía.
- [x] Corregir el inventario del workflow Ansible para que la IP pertenezca al grupo `hotel` y tratar expresamente la ausencia normal de estado en el primer `terraform state list`, sin ocultar otros errores. La ejecución de esos cambios en Actions sigue pendiente.
- [x] Añadir al workflow de destrucción una lista cerrada de direcciones de recursos Terraform del hotel. La destrucción real y su comprobación siguen pendientes.
- [x] Generar y comprobar una clave SSH Ed25519 exclusiva para Hotel ISA fuera del repositorio; todavía no está instalada en OCI ni configurada como secreto en GitHub.
- [ ] Preparar credenciales OCI con alcance revisado y un plan de Terraform; comprobar capacidad real y recursos concretos antes del primer `apply`.
- [ ] Elegir o registrar un dominio bajo control de la cuenta, conectarlo a Cloudflare y configurar un certificado en el origen para HTTPS. Hasta entonces verificar solo la IP/HTTP cuando exista la VM, sin marcar Cloudflare/HTTPS como aprobado.
- [x] Confirmar que el usuario todavía no tiene un dominio para Hotel ISA. Cloudflare/HTTPS sigue pendiente; primero se verificará la web por IP/HTTP cuando exista la VM.

## Repositorio y seguridad

- [x] Preparar una copia web limpia sin el historial del repositorio anterior.
- [x] Excluir `.env`, `node_modules`, `dist` y artefactos locales.
- [x] Revisar nombres y patrones habituales de credenciales en los archivos seleccionados.
- [x] Publicar `main` y `dev` en `19Suga/hotel-isa`.

## Rama dev

- [x] Crear `.github/workflows/dev.yml` con disparador en cada push a `dev`.
- [x] Ejecutar `npm ci` en la copia limpia.
- [x] Ejecutar Vitest: 26 archivos y 183 pruebas aprobadas localmente.
- [x] Ejecutar ESLint: 0 errores y 3 advertencias existentes.
- [x] Ejecutar TypeScript y Vite: compilación aprobada localmente.
- [x] Verificar un run aprobado de GitHub Actions en `dev`.
- [x] Clasificar y demostrar 15 pruebas unitarias y 15 de integración de interfaz; ver `EVIDENCIA_PRUEBAS_CI.md`. La suite completa pasó: 183 pruebas.
- [x] Instalar Supabase CLI 3.5.0 y arrancar Auth, API y PostgreSQL locales sin usar el proyecto remoto del hotel. El proyecto E2E gratuito adicional fue rechazado por el límite de Supabase.
- [x] Importar en Supabase local la estructura y los catálogos ficticios: 44 tablas, 178 rutinas, 109 políticas y seis roles. Crear dos cuentas sintéticas, habitación y reserva; verificar inicio de sesión y perfiles mediante la API local.
- [x] Preparar copia estructural mediante consultas remotas de solo lectura y sembrador local. `supabase/local-only/` sigue ignorado por Git; su publicación como migración reproducible está pendiente; ver `ENTORNO_E2E_LOCAL.md`.
- [x] Resolver el conflicto con los puertos del otro stack asignando `55421–55424` y `55427` al hotel; los listeners se verificaron en `127.0.0.1` tras activar «Localhost by default» en Docker Desktop.
- [x] Ejecutar localmente 17 pruebas E2E de flujos públicos en Chromium: portada, búsqueda, catálogo, registro y rutas protegidas; 17 aprobadas. No cubren operaciones con base de datos.
- [x] Verificar las 17 pruebas E2E públicas en [GitHub Actions dev #7](https://github.com/19Suga/hotel-isa/actions/runs/46902205873): ambos jobs aprobados, incluido Chromium y Playwright.
- [x] Aprobar las 15 pruebas E2E operativas PE01–PE15 con Supabase local: segunda ejecución en VS Code con **15 aprobadas, 2 opcionales de Supervisor omitidas y 0 fallidas** (47,4 s); `test-results/.last-run.json` confirma `passed`. La primera ejecución reveló ocho selectores desactualizados, ya corregidos. La terminal aislada sigue bloqueando procesos hijos (`spawn EPERM`).
- [ ] Revisar la auditoría de dependencias: `npm ci` reportó 26 avisos y `npm audit --omit=dev` encontró 1 aviso alto y 1 bajo relacionados con React Router. No aplicar actualizaciones automáticas sin repetir pruebas.

## Rama main y despliegue

- [x] Preparar `.github/workflows/main.yml` para construir y publicar `hotel-isa` en Docker Hub en cada push a `main`; requiere cuatro secretos de GitHub.
- [x] Configurar `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como secretos del repositorio.
- [x] Validar el `Dockerfile` con dos builds aprobados en GitHub Actions y crear `docker-compose.yml` con `docker compose config -q` aprobado.
- [x] Arrancar y comprobar Docker Compose desde VS Code: `hotel-isa-web-1` saludable y `curl -I http://127.0.0.1:8080/` devuelve `200 OK`. Se recreó con enlace `127.0.0.1:8080:80` verificado con `docker compose ps`. La terminal aislada del agente no accede al socket Docker, pero la terminal de VS Code sí.
- [x] Verificar el primer push a `main`: Action aprobado y etiquetas `rln24/hotel-isa:latest` y `rln24/hotel-isa:120450be3922e02153c750fdb6632e30e1ee0186` visibles en Docker Hub.
- [x] Preparar código Terraform en `infrastructure/oci/` para una VM Ubuntu 24.04 ARM64, VCN, subred pública y privada, gateway, IP pública y reglas 22/80/443. `terraform fmt -check` pasó. La descarga del proveedor en Windows llenó el disco; se eliminó únicamente la carpeta temporal `.terraform` de este repositorio. El job de `dev` validará el proveedor en Linux sin crear recursos.
- [x] Preparar playbook Ansible en `infrastructure/ansible/` para Docker, Compose, Git, UFW e iptables con puertos 80/443. El job de `dev` revisará su sintaxis; aún no se ha ejecutado en una VM ni desplegado la imagen allí.
- [x] Validar en [GitHub Actions dev #4](https://github.com/19Suga/hotel-isa/actions/runs/46897480640) Terraform, Ansible y Compose junto con TypeScript, ESLint y Vitest: ambos jobs aprobados, sin crear recursos OCI.
- [x] Publicar la imagen Docker para AMD64 y ARM64. [GitHub Actions main #4](https://github.com/19Suga/hotel-isa/actions/runs/46900291543) terminó aprobado en el commit `527c0cf`; `docker buildx imagetools inspect rln24/hotel-isa:latest` confirmó `linux/amd64` y `linux/arm64`. El build usa `$BUILDPLATFORM` para compilar los archivos estáticos una sola vez.
- [x] Añadir `destroy-oci.yml` con ejecución manual exclusiva desde `main`, confirmación literal y verificación de estado `hotel-isa/terraform.tfstate`; pendiente configuración de OCI y prueba real.
- [x] Publicar `deploy-oci.yml` en `main` con activación manual o automática condicionada a `HOTEL_DEPLOY_ENABLED=true`. La ejecución automática posterior a main #6 se omitió; todavía no se ha ejecutado `apply` ni Ansible sobre OCI.
- [ ] Configurar HTTPS y la conexión DNS mediante Cloudflare.
- [ ] Configurar credenciales y recursos exclusivos de OCI, ejecutar `apply` desde `main` y Ansible sobre una VM del hotel con acceso SSH autorizado; verificar la web por IP/HTTP.
- [ ] Verificar extremo a extremo el despliegue y la destrucción sin afectar otras VM.

## Límites operativos

- Las RLS, claves y permisos del Supabase en producción se conservan.
- El compartimento y el bucket de estado ya existen. La VM y las reglas públicas de red requieren credenciales, revisión del plan y coste antes de su creación; no se ha cambiado DNS.
- Los secretos de GitHub Actions están en Settings; nunca en archivos versionados.
