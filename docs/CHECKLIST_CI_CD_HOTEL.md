# Checklist CI/CD — Hotel ISA

Estado al 2 de diciembre de 2026. Las comprobaciones marcadas como locales aún deben observarse en GitHub Actions después del primer push.

## Repositorio y seguridad

- [x] Preparar una copia web limpia sin el historial del repositorio anterior.
- [x] Excluir `.env`, `node_modules`, `dist` y artefactos locales.
- [x] Revisar nombres y patrones habituales de credenciales en los archivos seleccionados.
- [ ] Publicar `main` y `dev` en `19Suga/hotel-isa`.

## Rama dev

- [x] Crear `.github/workflows/dev.yml` con disparador en cada push a `dev`.
- [x] Ejecutar `npm ci` en la copia limpia.
- [x] Ejecutar Vitest: 26 archivos y 183 pruebas aprobadas localmente.
- [x] Ejecutar ESLint: 0 errores y 3 advertencias existentes.
- [x] Ejecutar TypeScript y Vite: compilación aprobada localmente.
- [ ] Verificar un run aprobado de GitHub Actions en `dev`.
- [ ] Clasificar y demostrar al menos 15 pruebas unitarias y 15 de integración.
- [ ] Preparar Supabase aislado con datos y cuentas ficticias para E2E.
- [ ] Ejecutar y demostrar al menos 15 pruebas E2E aprobadas en CI.
- [ ] Revisar la auditoría de dependencias: `npm ci` reportó 26 avisos y `npm audit --omit=dev` encontró 1 aviso alto y 1 bajo relacionados con React Router. No aplicar actualizaciones automáticas sin repetir pruebas.

## Rama main y despliegue

- [x] Preparar `.github/workflows/main.yml` para construir y publicar `hotel-isa` en Docker Hub en cada push a `main`; requiere cuatro secretos de GitHub.
- [ ] Validar `Dockerfile` y crear/verificar `docker-compose.yml`.
- [ ] Construir la imagen y publicarla en Docker Hub desde cada push a `main`.
- [ ] Preparar Terraform para VM Ubuntu 24.04, VCN/subred e IP pública en OCI.
- [ ] Configurar Docker, Git, firewall y reglas de puertos 80/443 mediante Ansible.
- [ ] Configurar HTTPS y la conexión DNS mediante Cloudflare.
- [ ] Añadir ejecución manual de destrucción de la infraestructura Terraform.
- [ ] Verificar extremo a extremo el despliegue y la destrucción sin afectar otras VM.

## Límites operativos

- Las RLS, claves y permisos del Supabase en producción se conservan.
- No se crean recursos OCI ni cambios DNS hasta preparar credenciales, región, costes y plan de reversión.
- Los secretos de GitHub Actions se introducirán en Settings; nunca en archivos versionados.
