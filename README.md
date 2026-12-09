# Ecoriz · Fase 3 (Implementación)

Implementación de extremo a extremo de los tres casos de uso seleccionados en la Fase 1 y diseñados en la Fase 2:

| CU | Nombre | Pantalla | Endpoint(s) |
|----|--------|----------|-------------|
| CU-01 | Registrar reporte | `NuevoReportePage` | `GET /api/reportes/cercanos`, `POST /api/reportes` |
| CU-02 | Validar y clasificar reporte | `BandejaValidacionPage` | `GET /api/reportes`, `GET /api/reportes/:id`, `POST /api/reportes/:id/decisiones` |
| CU-03 | Coordinar jornada | `CrearJornadaPage`, `JornadasPage` | `POST /api/jornadas`, `PUT /api/jornadas/:id`, `POST /api/jornadas/:id/publicar`, `POST /api/jornadas/:id/cierre` |

Arquitectura (Fase 2): cliente React (SPA) → API REST Node.js + Express (monolito modular: controlador → servicio → repositorio) → PostgreSQL + carpeta de archivos para las fotos.

## En internet

Publicado en Railway: **https://ecoriz-production.up.railway.app** (clientes en `/login`, personal en `/personal`).
Un solo servicio sirve la API y la página compilada (`Dockerfile`), con su propia base PostgreSQL y un volumen para
las fotos. La primera vez crea las tablas y los datos de demostración (`backend/base-de-datos/instalar.js`, al arrancar `servidor.js`); después
conserva lo que haya. Para actualizar: `railway up --ci -s ecoriz` desde la raíz del repo.

## Inicio rápido (en la PC del equipo)

Con la base ya creada en `C:\Users\<usuario>\ecoriz-db`, un solo comando levanta todo (PostgreSQL en 5433,
API en 3010 y la página en 5174) y abre el navegador:

```powershell
.\iniciar-ecoriz.ps1             # o doble clic en iniciar-ecoriz.cmd
.\iniciar-ecoriz.ps1 -Detener    # apaga todo
.\iniciar-ecoriz.ps1 -Reiniciar  # vuelve a cargar los datos de demostración
```

En modo desarrollo, las pantallas de inicio muestran un «Acceso rápido de prueba» con las cuentas de demostración.

## Requisitos

- Node.js 18 o superior (recomendado 20/22)
- PostgreSQL 14 o superior
- Un navegador moderno

## Guía de ejecución

### 1. Base de datos

```bash
# Crear la base (ajusta usuario/clave a tu instalación)
psql -U postgres -c "CREATE DATABASE ecoriz;"
```

### 2. Backend

```bash
cd backend
cp .env.example .env        # en Windows: copy .env.example .env
# Edita .env: DATABASE_URL (usuario y clave de tu PostgreSQL) y JWT_SECRET
npm install
npm start                   # API en http://localhost:3000  (prueba: /api/salud)
                            # la primera vez crea las 7 tablas y los datos de demostración
npm run base:reiniciar      # (opcional) borra todo y vuelve a cargar los datos de demostración
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173
```

### Dos accesos

| Acceso | Dirección | Quién entra |
|--------|-----------|-------------|
| Ciudadanos | `http://localhost:5173/login` | Cuentas `CIUDADANO` |
| Personal (panel de gestión) | `http://localhost:5173/personal` | Cuentas `ENTIDAD`, `ORGANIZACION` y `UNIVERSIDAD` |

Son pantallas separadas: ninguna enlaza a la otra, y sin sesión la aplicación siempre redirige a `/login`. El personal entra con la dirección `/personal` (conviene guardarla en favoritos). Si una cuenta entra por el acceso que no le corresponde, el servidor responde lo mismo que con una clave errónea (401 «Correo o contraseña incorrectos»), así no revela que existe el otro acceso.

### Usuarios de demostración (clave de todos: `Ecoriz2026!`)

| Correo | Rol | Acceso | Para qué |
|--------|-----|--------|----------|
| ciudadano@ecoriz.test | CIUDADANO | Ciudadanos | CU-01 (registrar reporte) |
| ciudadano2@ecoriz.test | CIUDADANO | Ciudadanos | Ver un reporte ajeno (RNF-05) |
| entidad@ecoriz.test | ENTIDAD (Alcaldía de Panamá) | Personal | CU-02 y CU-03 |
| organizacion@ecoriz.test | ORGANIZACION (Fundación Panamá Recicla) | Personal | CU-02, CU-03 y cierre de jornadas de su organización |
| universidad@ecoriz.test | UNIVERSIDAD (UTP Eco) | Personal | Consultar jornadas publicadas (CU-08); la inscripción (CU-05) queda para después |

Datos de demostración: 3 reportes PENDIENTES (dos están a ~15 m entre sí, para ver el aviso de posible duplicado) y 2 reportes VALIDADOS (para crear jornadas).

### Pruebas automáticas de reglas de negocio

```bash
cd backend && npm test      # 20 pruebas, no requieren base de datos
```

Reemplazan la base de datos por listas en memoria (`backend/pruebas/memoria.js`) para comprobar las reglas de los tres CU: validaciones, flujos alternativos, excepciones, control de versión, transacciones y privacidad. Las dos últimas cubren los dos accesos de inicio de sesión (RF-10).

## Estructura

```
backend/                     API en 3 capas: rutas → lógica → datos
  servidor.js                Punto de entrada: arma Express y enciende la API (npm start)
  configuracion/             variables.js (lee .env) y conexion.js (PostgreSQL y transacciones, D-03)
  rutas/                     Capa 1: recibe la petición y responde (sesión, reportes, jornadas)
  logica/                    Capa 2: reglas de cada caso de uso (CU-01, CU-02, CU-03 y la sesión)
  datos/                     Capa 3: consultas SQL, una por tabla (reportes, jornadas, historial...)
  ayudantes/                 seguridad (token y roles, D-05/D-10), validaciones (D-09), errores y fotos (D-04)
  base-de-datos/             tablas.sql (Figura 9), instalar.js (tablas y datos demo), reiniciar.js
  pruebas/                   20 pruebas de reglas con datos en memoria (npm test)
  fotos-subidas/             fotos de los reportes (se sirven en /uploads)
frontend/src/                La página (React)
  paginas/                   Login, NuevoReporte, BandejaValidacion, CrearJornada, Jornadas, ReporteDetalle
  componentes/               Layout, Logo, Iconos, EscenaLogin (fondo del login), MapaReportes (Leaflet)
  api.js, sesion.jsx         llamadas a la API y sesión del usuario
docs/
  trazabilidad-fase3.md      matriz RF → CU → diseño → archivo/función
  ajustes-justificados.md    cambios respecto al diseño de la Fase 2
  evidencia/                 capturas de las pruebas en el navegador
```

## Despliegue

Para la demostración basta con `npm start` en `backend` y `npm run dev` en `frontend`. El frontend reenvía `/api` y `/uploads` al backend mediante el proxy de Vite (`frontend/vite.config.js`).
