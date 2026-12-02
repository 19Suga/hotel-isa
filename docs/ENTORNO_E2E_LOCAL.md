# Supabase local para las E2E operativas

Estado al 2 de diciembre de 2026: **esquema importado y 15 E2E operativas aprobadas** desde la terminal normal de VS Code. La terminal aislada devuelve `spawn EPERM` antes de iniciar Chromium.

## Entorno y aislamiento

- Proyecto: `hotel-system` en `D:\workspace\hotel-isa\hotel-system`. El otro stack Supabase no se detuvo ni se modificó.
- Puertos alternativos: API `55421`, PostgreSQL `55422`, Studio `55423`, email `55424`, analytics `55427`. `netstat` confirmó que todos escuchan en `127.0.0.1`, tras activar «Localhost by default» en Docker Desktop. El aviso genérico de Supabase menciona `0.0.0.0`, pero los listeners observados en Windows son locales.
- `supabase/local-only/` contiene solo estructura leída mediante `SELECT` de catálogos de PostgreSQL remoto; no contiene filas, contraseñas ni tokens. Se mantiene ignorada por Git hasta revisar cómo publicar un esquema reproducible. El archivo de credenciales local `.env.e2e` también está ignorado por Git.
- El importador exige listeners locales, comprueba que la CLI apunte a `127.0.0.1:55422` y que `public.roles` no exista. Envía una sola transacción SQL; al fallar, PostgreSQL revierte todos los cambios. No toca Supabase remoto.

## Resultado comprobado

- Se importaron **44 tablas, 178 rutinas y 109 políticas** de `public`; seis roles ficticios. La estructura también contiene 489 columnas, restricciones, índices, vistas y triggers funcionales.
- `scripts/seed-local-e2e.mjs` creó cuentas sintéticas de Administrador y Cliente, sus perfiles vinculados al UUID de Auth, una habitación `E2E101` y la reserva `RES-2026-000001`.
- `node scripts/verify-local-e2e.mjs` aprobó inicio de sesión de ambos roles, consulta de sus perfiles bajo RLS y lectura de la habitación y reserva de pruebas desde la API local.
- La primera ejecución en VS Code mostró 7 casos aprobados, 8 fallidos por selectores desactualizados y 2 omitidos (Supervisor no tiene cuenta local). Los snapshots demostraron que las ocho pantallas sí cargaron. Tras corregir las pruebas, la segunda ejecución de `npm run test:e2e -- --workers=1 --reporter=line` terminó con **15 aprobados y 2 omitidos en 47,4 s**. El archivo `test-results/.last-run.json` confirma `passed` y cero pruebas fallidas.
- En la terminal aislada `npm run test:e2e -- --workers=1 --reporter=line` sigue devolviendo `Error: spawn EPERM` antes de abrir Chromium. La suite pública de 17 E2E sí había pasado en Chromium y GitHub Actions anteriormente; es distinta de estos 15 flujos con base de datos.

## Repetir y completar las pruebas operativas

En la terminal normal de VS Code, dentro de `D:\workspace\hotel-isa\hotel-system` y con Docker Desktop activo:

```powershell
npx supabase start --network-id hotel-isa-e2e-local
powershell -NoProfile -File .\scripts\apply-local-e2e.ps1
powershell -NoProfile -File .\scripts\prepare-local-e2e.ps1
node .\scripts\seed-local-e2e.mjs
node .\scripts\verify-local-e2e.mjs
npm run test:e2e -- --workers=1 --reporter=line
```

**Si el stack ya tiene el esquema, no repitas la importación; si `.env.e2e` ya existe, no repitas la preparación de claves.** En esta máquina la importación, preparación y ejecución de las 15 E2E operativas están terminadas. Ningún comando requiere claves pegadas en un chat.

Si una ejecución futura reporta fallas funcionales, registrar los casos fallidos y corregirlos antes de marcarlos como aprobados. No aplicar este esquema a producción.
