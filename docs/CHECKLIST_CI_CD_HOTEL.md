# Checklist CI/CD — Hotel ISA

Estado al 2 de diciembre de 2026. Los workflows de `dev` y `main` tienen ejecuciones aprobadas en GitHub Actions.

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
- [ ] Configurar HTTPS y la conexión DNS mediante Cloudflare.
- [ ] Integrar `apply` en `main` y ejecutar Ansible sobre una VM del hotel con acceso SSH autorizado.
- [ ] Verificar extremo a extremo el despliegue y la destrucción sin afectar otras VM.

## Límites operativos

- Las RLS, claves y permisos del Supabase en producción se conservan.
- No se crean recursos OCI ni cambios DNS hasta preparar credenciales, región, costes y plan de reversión.
- Los secretos de GitHub Actions están en Settings; nunca en archivos versionados.
