# Matriz de trazabilidad actualizada (Fase 3)

RF → CU → componente de diseño → **módulo / archivo / función identificable**. Los RF y CU se toman de la tabla 7.1 de la Fase 2.

| RF | CU | Implementado | Frontend | Backend (ruta → lógica → datos) | Datos | Pruebas automáticas (`backend/pruebas/reglas.test.js`) |
|----|----|--------------|----------|------------------------------------------------------|-------|------|
| RF-01 | CU-01 | **Sí** | `frontend/src/paginas/NuevoReporte.jsx` (`validar`, `revisar`, `confirmar`) | `POST /api/reportes` (`rutas/reportesRutas.js`) → `reportesLogica.registrar` → `reportesDatos.crear`, `evidenciasDatos.crear`, `fotos.guardarFoto/borrarFoto`; validación `validaciones.validarNuevoReporte` | tablas `reporte`, `evidencia` | «CU-01 flujo principal», «CU-01 A2», «foto obligatoria…», «ubicación inválida…», «CU-01 E1/E2 … ROLLBACK» |
| RF-02 | CU-01, CU-02, CU-04 | **Sí** | `paginas/ReporteDetalle.jsx` | `GET /api/reportes/:id` → `reportesLogica.obtener`; `GET /api/reportes/:id/historial` → `reportesLogica.historial` → `historialDatos.agregar/listarDeReporte` | tabla `historial_estado` (trigger de solo agregado) | «RNF-05 …», comprobaciones de historial en CU-02 |
| RF-03 | CU-02 | **Sí** | `paginas/BandejaValidacion.jsx` (`BandejaValidacion`, `PanelDecision.decidir`) | `GET /api/reportes` → `reportesLogica.listar` → `reportesDatos.listar`; `POST /api/reportes/:id/decisiones` → `validacionLogica.decidir` → `reportesDatos.cambiarEstado`, `historialDatos.agregar` | `reporte.version`, `reporte.estado` | «CU-02 validar…», «observación obligatoria», «A1/A2/A3», «duplicado de sí mismo», «E2 … 409», «ya decidido (422)» |
| RF-04 | CU-01, CU-02, CU-04 | **Parcial** (mapa en CU-01 y CU-02) | `componentes/MapaReportes.jsx` | `GET /api/reportes/cercanos` → `reportesLogica.buscarCercanos` (`distanciaEnMetros`) → `reportesDatos.listarAbiertos` | tabla `reporte` (estado, latitud, longitud) | (se verificó en el navegador, ver `docs/evidencia`) |
| RF-05 | CU-03 | **Sí** | `paginas/CrearJornada.jsx` | `POST /api/jornadas` → `jornadasLogica.crear` → `jornadasDatos.crear`; validación `validaciones.validarJornada` | tabla `jornada` | «CU-03 publica…», «A2 fecha pasada», «A3 reporte PENDIENTE… 422», «A3 sin reporte… zona» |
| RF-06 | CU-03, CU-08 | **Sí** | `paginas/Jornadas.jsx` (`publicar`, vista «Actividades disponibles») | `POST /api/jornadas/:id/publicar` → `jornadasLogica.publicar`; `GET /api/jornadas?estado=PUBLICADA` → `jornadasLogica.listar` → `jornadasDatos.listar` | `jornada.estado` | «CU-03 A1 borrador … publicarlo después revalida» |
| RF-07 | CU-05 | No (diseño a nivel de módulo) | — | — | tabla `participacion` creada en `schema.sql` | — |
| RF-08 | CU-03 | **Sí** (opcional en el diseño) | `paginas/Jornadas.jsx` (`cerrar`) | `POST /api/jornadas/:id/cierre` → `jornadasLogica.cerrar` → `jornadasDatos.cerrar`, `reportesDatos.cambiarEstado`, `historialDatos.agregar` (misma transacción) | `jornada.resultado`, `jornada.fecha_cierre` | «CU-03 RF-08 …» |
| RF-09 | CU-06 | No (diseño a nivel de módulo) | — | — | — | — |
| RF-10 | CU-07 | **Parcial** (inicio de sesión con acceso de ciudadanos y del personal, y roles) | `paginas/Login.jsx` (`acceso` CIUDADANO en `/login`, PERSONAL en `/personal`), `sesion.jsx`, `componentes/Layout.jsx`, `api.js` (`loginPorRol`) | `POST /api/auth/login` → `sesionLogica.iniciarSesion` (`ROLES_POR_ACCESO`) → `usuariosDatos`; `ayudantes/seguridad.js` (`revisarSesion`, `soloCiudadanos`, `soloValidadores`) | tablas `usuario`, `organizacion` | «RF-10: cada acceso admite solo sus cuentas…», «RF-10: un acceso desconocido es 400…» |

## RNF → implementación

| RNF | Dónde se cumple |
|-----|-----------------|
| RNF-01 (registro en ≤ 3 min) | Formulario de una pantalla con ubicación automática y validación inmediata (`paginas/NuevoReporte.jsx`) |
| RNF-02 (rendimiento) | Fotos fuera de la BD (`ayudantes/fotos.js`), índices (`base-de-datos/tablas.sql`), paginación de 10 en `reportesDatos.listar` |
| RNF-03 (disponibilidad) | Fuera del alcance del código (despliegue administrado) |
| RNF-04 (seguridad) | `ayudantes/seguridad.js` (JWT, roles), hash de contraseñas con bcrypt en `sesionLogica.iniciarSesion` |
| RNF-05 (privacidad) | `reportesLogica.obtener`: el ciudadano no recibe `reportante` de reportes ajenos; `cercanos` no incluye datos personales |
| RNF-06 (integridad) | `transaccion` (`configuracion/conexion.js`), `CHECK`/triggers (`base-de-datos/tablas.sql`), control de versión `reportesDatos.cambiarEstado` |
| RNF-07 (compatibilidad) | SPA responsive en React (`styles.css`) |
| RNF-08 (accesibilidad) | Etiquetas `label`/`htmlFor` en cada campo, `role="alert"` en errores, foco visible |

> Esta matriz debe ampliarse en la Fase 4 con las columnas «prueba» y «resultado».
