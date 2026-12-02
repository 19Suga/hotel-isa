# Hotel ISA

Sistema hotelero web desarrollado con React, TypeScript, Vite y Supabase. Este repositorio contiene la aplicación web y las funciones compartidas que utilizan sus pruebas automatizadas.

## Desarrollo local

```bash
cd hotel-system
npm ci
npm run test:run
npm run lint
npm run build
```

Configura las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en un archivo `.env` local para usar la aplicación con tu proyecto de Supabase. El archivo `.env` se excluye de Git. Las pruebas unitarias y de integración usan valores ficticios durante Vitest y no necesitan credenciales reales.

## Integración continua

Cada push a `dev` ejecuta instalación reproducible, ESLint, Vitest y compilación TypeScript/Vite mediante GitHub Actions. Las pruebas E2E requieren una instancia de Supabase dedicada a pruebas y usuarios ficticios; no deben ejecutarse contra la base de producción.

Consulta [el checklist](docs/CHECKLIST_CI_CD_HOTEL.md) para el estado de Docker Hub, OCI, Ansible, Terraform y Cloudflare.
