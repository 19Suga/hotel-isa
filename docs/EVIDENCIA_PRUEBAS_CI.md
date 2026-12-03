# Evidencia de pruebas CI - Hotel ISA

Estado al 2 de diciembre de 2026. Las pruebas unitarias y de integración siguientes se ejecutan con Vitest y datos simulados. No acceden a Supabase de producción.

## Pruebas unitarias

Archivo: `hotel-system/src/utils/__tests__/hotelUtils.test.ts`. Cada fila representa un caso `it` independiente que llama a funciones de cálculo o validación sin renderizar la aplicación ni consultar servicios externos. Este archivo tiene 34 casos; se seleccionan 15 para la rúbrica.

| Caso | Comportamiento comprobado | Línea |
| --- | --- | ---: |
| U01 | Rechaza salida igual a entrada | 17 |
| U02 | Rechaza salida anterior a entrada | 21 |
| U03 | Acepta salida posterior a entrada | 25 |
| U04 | Rechaza fecha vacía | 29 |
| U05 | Calcula tres noches | 38 |
| U06 | Calcula una noche | 42 |
| U07 | Devuelve cero noches si coinciden las fechas | 46 |
| U08 | Calcula siete noches | 50 |
| U09 | Calcula el total de una reserva | 58 |
| U10 | Devuelve total cero para cero noches | 62 |
| U11 | Calcula total con precio fraccionado | 66 |
| U12 | Calcula saldo tras pago parcial | 74 |
| U13 | Devuelve saldo cero con pago exacto | 78 |
| U14 | Evita saldo negativo con pago superior al total | 82 |
| U15 | Calcula saldo con monto decimal | 86 |

## Pruebas de integración de la interfaz

Archivo: `hotel-system/src/test/integration.test.tsx`. Los casos PI01–PI15 renderizan páginas React con `MemoryRouter`, simulan las respuestas de servicios/API y comprueban el resultado visible o la interacción del usuario. Son pruebas de integración de interfaz, **no** pruebas contra una base de datos real.

| Caso | Flujo comprobado | Línea |
| --- | --- | ---: |
| PI01 | Formulario de inicio de sesión | 279 |
| PI02 | Estado inicial del botón de sesión | 286 |
| PI03 | Escritura de correo en el formulario | 291 |
| PI04 | Barra de acciones de reservas | 309 |
| PI05 | Carga de reservas en la tabla | 316 |
| PI06 | Filtro de reservas pendientes | 324 |
| PI07 | Apertura del modal de reserva | 336 |
| PI08 | Campos del modal de reserva | 347 |
| PI09 | Carga de tarjetas de habitaciones | 373 |
| PI10 | Acción de nueva habitación | 381 |
| PI11 | Carga de tareas de housekeeping | 408 |
| PI12 | Visualización de prioridades | 415 |
| PI13 | Acción de nueva tarea | 423 |
| PI14 | Carga de pagos y saldos | 447 |
| PI15 | Selección de reserva para registrar pago | 455 |

El mismo archivo incluye otros seis casos de check-in, entre ellos cambios de disponibilidad durante la confirmación. El total de ese archivo es de 21 casos.

## Ejecución verificada

Desde `hotel-system`:

```bash
npx vitest run --configLoader native --pool=threads --maxWorkers=1
npx vitest run src/utils/__tests__/hotelUtils.test.ts src/test/integration.test.tsx --configLoader native --pool=threads --maxWorkers=1
```

Resultado local: 26 archivos y 183 pruebas aprobadas en la suite completa; 2 archivos y 55 pruebas aprobadas al repetir los dos archivos clasificados. El workflow `dev.yml` ejecuta `npm run test:run` en GitHub Actions y tuvo una ejecución aprobada.

## Pruebas E2E

La suite independiente `hotel-system/src/e2e/public/publico.spec.ts` tiene 17 casos de navegador P01-P17. Recorre portada, búsqueda de fechas, catálogo, menú móvil, idioma, FAQ, registro, acceso y protección de rutas. Se ejecutó localmente con Chromium mediante `npm run test:e2e:public`: **17 aprobadas (16 s)**. El servidor de Vite usa una URL local ficticia y las pruebas no acceden a cuentas ni a la base de datos real. Demuestran los flujos públicos del frontend; no demuestran operaciones hoteleras con PostgreSQL. [GitHub Actions dev #7](https://github.com/19Suga/hotel-isa/actions/runs/46902205873) aprobó los dos jobs, incluido el paso que instala Chromium y ejecuta Playwright.

Playwright descubre 17 casos en `hotel-system/src/e2e/hotel.spec.ts`: PE01-PE15 y dos casos opcionales de Supervisor. En la terminal normal de VS Code, contra Supabase local con esquema y cuentas ficticias, la segunda ejecución aprobó **15 casos operativos, omitió los dos opcionales y no tuvo fallos** (47,4 s). El entorno, la importación y los comandos reproducibles están descritos en `ENTORNO_E2E_LOCAL.md`. Las pruebas de Supervisor requieren otra cuenta ficticia; el caso del PDF requiere una reserva apta para cancelación y el bucket privado.

`playwright.config.ts` exige las credenciales `E2E_*` y rechaza una URL de Supabase igual a la de los archivos de entorno habituales. Las pruebas PE de operaciones todavía no se ejecutan en CI: el stack aislado y sus datos ficticios se prepararon solo en la máquina local. El intento de crear `Hotel ISA E2E` en la organización existente fue rechazado por el límite de proyectos gratuitos; no se creó un proyecto ni se modificó `ProyectoHotelero`. [GitHub Actions dev #9](https://github.com/19Suga/hotel-isa/actions/runs/47087679845) aprobó los jobs web e infraestructura en `96d0a1f`, incluida la suite pública de 17 casos.
