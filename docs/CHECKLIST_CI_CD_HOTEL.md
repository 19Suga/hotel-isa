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
- [ ] Clasificar y demostrar al menos 15 pruebas unitarias y 15 de integración.
- [ ] Preparar Supabase aislado con datos y cuentas ficticias para E2E.
- [ ] Ejecutar y demostrar al menos 15 pruebas E2E aprobadas en CI.
- [ ] Revisar la auditoría de dependencias: `npm ci` reportó 26 avisos y `npm audit --omit=dev` encontró 1 aviso alto y 1 bajo relacionados con React Router. No aplicar actualizaciones automáticas sin repetir pruebas.

## Rama main y despliegue

- [x] Preparar `.github/workflows/main.yml` para construir y publicar `hotel-isa` en Docker Hub en cada push a `main`; requiere cuatro secretos de GitHub.
- [x] Configurar `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`, `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` como secretos del repositorio.
- [ ] Validar `Dockerfile` y crear/verificar `docker-compose.yml`.
- [x] Verificar el primer push a `main`: Action aprobado y etiquetas `rln24/hotel-isa:latest` y `rln24/hotel-isa:120450be3922e02153c750fdb6632e30e1ee0186` visibles en Docker Hub.
- [ ] Preparar Terraform para VM Ubuntu 24.04, VCN/subred e IP pública en OCI.
- [ ] Configurar Docker, Git, firewall y reglas de puertos 80/443 mediante Ansible.
- [ ] Configurar HTTPS y la conexión DNS mediante Cloudflare.
- [ ] Añadir ejecución manual de destrucción de la infraestructura Terraform.
- [ ] Verificar extremo a extremo el despliegue y la destrucción sin afectar otras VM.

## Límites operativos

- Las RLS, claves y permisos del Supabase en producción se conservan.
- No se crean recursos OCI ni cambios DNS hasta preparar credenciales, región, costes y plan de reversión.
- Los secretos de GitHub Actions están en Settings; nunca en archivos versionados.
