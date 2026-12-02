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

## Docker Compose

El archivo `docker-compose.yml` ejecuta la imagen ya publicada en Docker Hub. Por defecto expone el hotel en `http://localhost:8080`:

```bash
docker compose config -q
docker compose pull
docker compose up -d
```

Para usar el puerto 80 en la futura VM, establece `HOTEL_HTTP_PORT=80` en su entorno. `HOTEL_IMAGE_TAG` permite fijar una etiqueta concreta en lugar de `latest`. Las variables públicas de Supabase se incorporan a la web durante el build de GitHub Actions; no se introducen claves de servidor en Compose.

La [evidencia de pruebas](docs/EVIDENCIA_PRUEBAS_CI.md) distingue casos unitarios, de integración de interfaz y E2E aún no ejecutados.

## Preparación de E2E

`hotel-system/.env.e2e.example` enumera la URL y clave pública de un Supabase **local**, además de las cuentas ficticias necesarias. Copia el archivo a `.env.e2e` y reemplaza los valores solo cuando el esquema y los datos de prueba estén listos. `.env.e2e` queda excluido de Git. El comando `npm run test:e2e` no debe apuntar a `ProyectoHotelero`; la configuración de Playwright comprueba que use un origen distinto al de los entornos habituales.
