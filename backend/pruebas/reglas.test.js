// Pruebas de las reglas de negocio de CU-01, CU-02, CU-03 y del inicio de sesión.
// Se corren con:  npm test   (no necesitan PostgreSQL)
const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const { usarMemoria, fotoPng } = require('./memoria');

const reportesLogica = require('../logica/reportesLogica');
const validacionLogica = require('../logica/validacionLogica');
const jornadasLogica = require('../logica/jornadasLogica');
const sesionLogica = require('../logica/sesionLogica');
const { validarNuevoReporte } = require('../ayudantes/validaciones');

const ciudadano = { id: 10, rol: 'CIUDADANO' };
const validador = { id: 20, rol: 'ENTIDAD', organizacionId: 1 };
const datosOk = { descripcion: 'Bolsas de basura en la esquina', latitud: '8.9834', longitud: '-79.5198', tipoResiduo: 'PLASTICO' };

// Fechas relativas a hoy, para que las pruebas sirvan cualquier día
const UN_DIA = 24 * 60 * 60 * 1000;
const MANANA = new Date(Date.now() + UN_DIA).toISOString();
const AYER = new Date(Date.now() - UN_DIA).toISOString();

// Nombres de los campos con error (para comparar fácil)
function camposConError(error) {
  return error.extra.campos.map((c) => c.campo);
}

// ---------- CU-01: registrar reporte ----------
test('CU-01 flujo principal: guarda reporte PENDIENTE, evidencia e historial', async () => {
  const memoria = usarMemoria();
  const r = await reportesLogica.registrar(ciudadano, datosOk, fotoPng());
  assert.equal(r.estado, 'PENDIENTE');
  assert.match(r.codigo, /^RPT-\d{4}$/);
  assert.equal(memoria.reportes.length, 1);
  assert.equal(memoria.evidencias.length, 1);
  assert.equal(memoria.historial[0].decision, 'REGISTRO');
});

test('CU-01 A2: descripción vacía devuelve 400 con el campo exacto y no guarda nada', async () => {
  const memoria = usarMemoria();
  await assert.rejects(reportesLogica.registrar(ciudadano, { ...datosOk, descripcion: '  ' }, fotoPng()),
    (e) => e.codigoHttp === 400 && camposConError(e).includes('descripcion'));
  assert.equal(memoria.reportes.length, 0);
  assert.equal(memoria.fotosEnDisco.length, 0);
});

test('CU-01: foto obligatoria, solo JPEG/PNG, máx. 5 MB y contenido real de imagen', () => {
  const campos = (errores) => errores.map((e) => e.campo);
  assert.deepEqual(campos(validarNuevoReporte(datosOk, undefined)), ['foto']);
  assert.deepEqual(campos(validarNuevoReporte(datosOk, fotoPng({ mimetype: 'application/pdf' }))), ['foto']);
  assert.deepEqual(campos(validarNuevoReporte(datosOk, fotoPng({ size: 6 * 1024 * 1024 }))), ['foto']);
  assert.deepEqual(campos(validarNuevoReporte(datosOk, fotoPng({ buffer: Buffer.from('no soy imagen!') }))), ['foto']);
  assert.deepEqual(validarNuevoReporte(datosOk, fotoPng()), []);
});

test('CU-01: ubicación inválida y tipo de residuo desconocido se rechazan', () => {
  const errores = validarNuevoReporte({ ...datosOk, latitud: '999', tipoResiduo: 'LAVA' }, fotoPng());
  assert.deepEqual(errores.map((e) => e.campo).sort(), ['tipoResiduo', 'ubicacion']);
});

test('CU-01 E1/E2: si falla el guardado hay ROLLBACK y la foto se borra (D-03, D-04)', async () => {
  const memoria = usarMemoria();
  const historialDatos = require('../datos/historialDatos');
  historialDatos.agregar = async () => { throw new Error('falla simulada de la BD'); };
  await assert.rejects(reportesLogica.registrar(ciudadano, datosOk, fotoPng()), /falla simulada/);
  assert.equal(memoria.reportes.length, 0);
  assert.equal(memoria.evidencias.length, 0);
  assert.equal(memoria.fotosEnDisco.length, 0);
});

// ---------- CU-02: validar reporte ----------
async function crearReportePendiente() {
  const r = await reportesLogica.registrar(ciudadano, datosOk, fotoPng());
  return r.id;
}

test('CU-02: validar con prioridad y observación → VALIDADO, versión +1 e historial', async () => {
  const memoria = usarMemoria();
  const id = await crearReportePendiente();
  const r = await validacionLogica.decidir(validador, id, { decision: 'VALIDAR', prioridad: 'ALTA', observacion: 'Confirmado en sitio', version: 1 });
  assert.equal(r.estado, 'VALIDADO');
  assert.equal(r.version, 2);
  const ultimo = memoria.historial[memoria.historial.length - 1];
  assert.deepEqual([ultimo.estadoAnterior, ultimo.estadoNuevo, ultimo.responsableId], ['PENDIENTE', 'VALIDADO', 20]);
});

test('CU-02: la observación es obligatoria; validar exige prioridad', async () => {
  usarMemoria();
  const id = await crearReportePendiente();
  await assert.rejects(validacionLogica.decidir(validador, id, { decision: 'RECHAZAR', observacion: '', version: 1 }),
    (e) => e.codigoHttp === 400 && camposConError(e).includes('observacion'));
  await assert.rejects(validacionLogica.decidir(validador, id, { decision: 'VALIDAR', observacion: 'ok', version: 1 }),
    (e) => e.codigoHttp === 400 && camposConError(e).includes('prioridad'));
});

test('CU-02 A1/A2/A3: duplicado, rechazo y seguimiento llevan al estado correcto', async () => {
  usarMemoria();
  const a = await crearReportePendiente();
  const b = await crearReportePendiente();
  const c = await crearReportePendiente();
  const d = await crearReportePendiente();

  const dup = await validacionLogica.decidir(validador, b, { decision: 'DUPLICADO', duplicadoDeCodigo: 'RPT-0001', observacion: 'Mismo punto', version: 1 });
  assert.equal(dup.estado, 'DUPLICADO');
  assert.equal(dup.duplicadoDeId, a);

  const rechazado = await validacionLogica.decidir(validador, c, { decision: 'RECHAZAR', observacion: 'No es acumulación', version: 1 });
  assert.equal(rechazado.estado, 'RECHAZADO');

  const seguimiento = await validacionLogica.decidir(validador, d, { decision: 'SEGUIMIENTO', observacion: 'Pedir más fotos', version: 1 });
  assert.equal(seguimiento.estado, 'PENDIENTE');
  assert.equal(seguimiento.version, 2);
});

test('CU-02: un reporte no puede ser duplicado de sí mismo ni de un código inexistente', async () => {
  usarMemoria();
  const id = await crearReportePendiente();
  await assert.rejects(validacionLogica.decidir(validador, id, { decision: 'DUPLICADO', duplicadoDeCodigo: 'RPT-0001', observacion: 'x', version: 1 }),
    (e) => e.codigoHttp === 400);
  await assert.rejects(validacionLogica.decidir(validador, id, { decision: 'DUPLICADO', duplicadoDeCodigo: 'RPT-9999', observacion: 'x', version: 1 }),
    (e) => e.codigoHttp === 400);
});

test('CU-02 E2: dos validadores a la vez → el segundo recibe 409 (D-07)', async () => {
  const memoria = usarMemoria();
  const id = await crearReportePendiente();
  await validacionLogica.decidir(validador, id, { decision: 'VALIDAR', prioridad: 'MEDIA', observacion: 'primero', version: 1 });
  await assert.rejects(validacionLogica.decidir({ id: 21, rol: 'ORGANIZACION' }, id, { decision: 'RECHAZAR', observacion: 'segundo', version: 1 }),
    (e) => e.codigoHttp === 409 && e.codigo === 'VERSION_DESACTUALIZADA');
  assert.equal(memoria.reportes[0].estado, 'VALIDADO');
});

test('CU-02: un reporte ya decidido no admite otra decisión (422)', async () => {
  usarMemoria();
  const id = await crearReportePendiente();
  await validacionLogica.decidir(validador, id, { decision: 'RECHAZAR', observacion: 'no aplica', version: 1 });
  await assert.rejects(validacionLogica.decidir(validador, id, { decision: 'VALIDAR', prioridad: 'BAJA', observacion: 'otra vez', version: 2 }),
    (e) => e.codigoHttp === 422 && e.codigo === 'TRANSICION_INVALIDA');
});

test('RNF-05: el ciudadano no ve datos personales de quien reportó un reporte ajeno', async () => {
  const memoria = usarMemoria();
  memoria.usuarios.push({ id: 10, nombre: 'Carla', correo: 'carla@x.test' });
  const id = await crearReportePendiente();

  const ajeno = await reportesLogica.obtener({ id: 99, rol: 'CIUDADANO' }, id);
  assert.equal(ajeno.reportante, undefined);

  const propio = await reportesLogica.obtener(ciudadano, id);
  assert.equal(propio.reportante.correo, 'carla@x.test');

  const comoValidador = await reportesLogica.obtener(validador, id);
  assert.deepEqual(comoValidador.reportante, { nombre: 'Carla' });
});

// ---------- CU-03: jornadas ----------
async function crearReporteValidado() {
  const id = await crearReportePendiente();
  await validacionLogica.decidir(validador, id, { decision: 'VALIDAR', prioridad: 'ALTA', observacion: 'ok', version: 1 });
  return id;
}

function jornadaOk(reporteId) {
  return {
    titulo: 'Limpieza de la quebrada', tipo: 'LIMPIEZA', reporteId, organizacionId: 1, fechaHora: MANANA,
    puntoEncuentro: 'Parque central', detalles: 'Traer guantes', accion: 'PUBLICAR',
  };
}

test('CU-03: publica una jornada sobre un reporte VALIDADO', async () => {
  usarMemoria();
  const id = await crearReporteValidado();
  const j = await jornadasLogica.crear(validador, jornadaOk(id));
  assert.equal(j.estado, 'PUBLICADA');
  assert.equal((await jornadasLogica.listar(validador, {})).length, 1);
});

test('CU-03 A2: fecha pasada → 400 con el campo fechaHora y no se guarda', async () => {
  const memoria = usarMemoria();
  const id = await crearReporteValidado();
  await assert.rejects(jornadasLogica.crear(validador, { ...jornadaOk(id), fechaHora: AYER }),
    (e) => e.codigoHttp === 400 && camposConError(e).includes('fechaHora'));
  assert.equal(memoria.jornadas.length, 0);
});

test('CU-03 A3: un reporte PENDIENTE (o ya cerrado) no se puede vincular → 422', async () => {
  const memoria = usarMemoria();
  const id = await crearReportePendiente();
  await assert.rejects(jornadasLogica.crear(validador, jornadaOk(id)),
    (e) => e.codigoHttp === 422 && e.codigo === 'REPORTE_NO_DISPONIBLE');
  assert.equal(memoria.jornadas.length, 0);
});

test('CU-03 A3: sin reporte se exige zona y justificación', async () => {
  usarMemoria();
  const sinReporte = { ...jornadaOk(null), reporteId: undefined };
  await assert.rejects(jornadasLogica.crear(validador, sinReporte),
    (e) => e.codigoHttp === 400 && camposConError(e).includes('zona') && camposConError(e).includes('justificacionZona'));
  const j = await jornadasLogica.crear(validador, { ...sinReporte, zona: 'Calidonia', justificacionZona: 'Varios focos' });
  assert.equal(j.estado, 'PUBLICADA');
});

test('CU-03 A1: guardar borrador solo exige título; publicarlo después revisa todo otra vez', async () => {
  usarMemoria();
  const id = await crearReporteValidado();
  const borrador = await jornadasLogica.crear(validador, { titulo: 'Borrador', accion: 'BORRADOR', reporteId: id });
  assert.equal(borrador.estado, 'BORRADOR');
  assert.equal((await jornadasLogica.listar(validador, { estado: 'PUBLICADA' })).length, 0);

  await assert.rejects(jornadasLogica.publicar(validador, borrador.id), (e) => e.codigoHttp === 400);
  await jornadasLogica.actualizar(validador, borrador.id, jornadaOk(id));
  assert.equal((await jornadasLogica.publicar(validador, borrador.id)).estado, 'PUBLICADA');
});

test('CU-03 RF-08: el cierre guarda el resultado y pasa el reporte a CERRADO en la misma operación', async () => {
  const memoria = usarMemoria();
  const id = await crearReporteValidado();
  const j = await jornadasLogica.crear(validador, jornadaOk(id));

  await assert.rejects(jornadasLogica.cerrar({ id: 5, rol: 'ORGANIZACION', organizacionId: 2 }, j.id, { resultado: 'x' }),
    (e) => e.codigoHttp === 403);
  await assert.rejects(jornadasLogica.cerrar(validador, j.id, { resultado: '' }), (e) => e.codigoHttp === 400);

  await jornadasLogica.cerrar(validador, j.id, { resultado: '30 bolsas recogidas' });
  assert.equal(memoria.reportes[0].estado, 'CERRADO');
  assert.equal(memoria.historial[memoria.historial.length - 1].decision, 'CIERRE_JORNADA');

  await assert.rejects(jornadasLogica.cerrar(validador, j.id, { resultado: 'otra vez' }), (e) => e.codigoHttp === 409);
});

// ---------- RF-10: acceso de ciudadanos y acceso del personal ----------
function prepararUsuarios() {
  const memoria = usarMemoria();
  const hash = bcrypt.hashSync('Clave-123', 4);
  memoria.usuarios.push(
    { id: 1, nombre: 'Carla', correo: 'ciudadano@x.test', hashContrasena: hash, rol: 'CIUDADANO', organizacionId: null, activo: true },
    { id: 2, nombre: 'Elena', correo: 'entidad@x.test', hashContrasena: hash, rol: 'ENTIDAD', organizacionId: 1, activo: true },
  );
}

test('RF-10: cada acceso admite solo sus cuentas; la del otro acceso recibe el mismo error que una clave errónea', async () => {
  prepararUsuarios();
  const c = await sesionLogica.iniciarSesion({ correo: 'ciudadano@x.test', contrasena: 'Clave-123', acceso: 'CIUDADANO' });
  assert.equal(c.usuario.rol, 'CIUDADANO');
  const e = await sesionLogica.iniciarSesion({ correo: 'entidad@x.test', contrasena: 'Clave-123', acceso: 'PERSONAL' });
  assert.equal(e.usuario.rol, 'ENTIDAD');

  await assert.rejects(sesionLogica.iniciarSesion({ correo: 'entidad@x.test', contrasena: 'Clave-123', acceso: 'CIUDADANO' }),
    (err) => err.codigoHttp === 401 && err.codigo === 'CREDENCIALES_INVALIDAS');
  await assert.rejects(sesionLogica.iniciarSesion({ correo: 'ciudadano@x.test', contrasena: 'Clave-123', acceso: 'PERSONAL' }),
    (err) => err.codigoHttp === 401 && err.codigo === 'CREDENCIALES_INVALIDAS');
});

test('RF-10: un acceso desconocido es 400 y sin acceso se admite cualquier rol', async () => {
  prepararUsuarios();
  await assert.rejects(sesionLogica.iniciarSesion({ correo: 'entidad@x.test', contrasena: 'Clave-123', acceso: 'toString' }),
    (err) => err.codigoHttp === 400 && camposConError(err).includes('acceso'));
  const sinAcceso = await sesionLogica.iniciarSesion({ correo: 'entidad@x.test', contrasena: 'Clave-123' });
  assert.equal(sinAcceso.usuario.rol, 'ENTIDAD');
});
