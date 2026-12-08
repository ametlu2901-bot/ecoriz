// Capa de lógica: jornadas de limpieza (CU-03 · RF-05, RF-06, RF-08).
const conexion = require('../configuracion/conexion');
const jornadasDatos = require('../datos/jornadasDatos');
const reportesDatos = require('../datos/reportesDatos');
const historialDatos = require('../datos/historialDatos');
const organizacionesDatos = require('../datos/organizacionesDatos');
const { crearError, errorDeCampos } = require('../ayudantes/errores');
const { estaVacio, validarJornada } = require('../ayudantes/validaciones');

const ESTADOS_JORNADA = ['BORRADOR', 'PUBLICADA', 'CERRADA'];

// Ordena los datos que llegan del formulario (o de una jornada guardada):
// quita espacios sobrantes, convierte los números y deja null lo que venga vacío.
function ordenarDatos(entrada) {
  function textoOVacio(valor) {
    return estaVacio(valor) ? null : String(valor).trim();
  }
  function numeroOVacio(valor) {
    return estaVacio(valor) ? null : Number(valor);
  }

  let fechaHora = textoOVacio(entrada.fechaHora);
  if (entrada.fechaHora instanceof Date) fechaHora = entrada.fechaHora.toISOString();

  return {
    reporteId: numeroOVacio(entrada.reporteId),
    organizacionId: numeroOVacio(entrada.organizacionId),
    titulo: textoOVacio(entrada.titulo),
    tipo: textoOVacio(entrada.tipo) || 'LIMPIEZA',
    fechaHora,
    puntoEncuentro: textoOVacio(entrada.puntoEncuentro),
    detalles: textoOVacio(entrada.detalles),
    zona: textoOVacio(entrada.zona),
    justificacionZona: textoOVacio(entrada.justificacionZona),
  };
}

// Revisa los datos y lanza un error 400 si algo está mal.
function revisarDatos(datos, seVaAPublicar) {
  const errores = validarJornada(datos, seVaAPublicar);
  if (Number.isNaN(datos.reporteId)) {
    errores.push({ campo: 'reporteId', motivo: 'El reporte indicado no es válido.' });
  }
  if (Number.isNaN(datos.organizacionId)) {
    errores.push({ campo: 'organizacionId', motivo: 'La organización indicada no es válida.' });
  }
  if (errores.length > 0) throw errorDeCampos(errores);
}

// La organización elegida tiene que existir.
async function revisarOrganizacion(datos) {
  if (datos.organizacionId === null) return;
  const organizacion = await organizacionesDatos.buscarPorId(datos.organizacionId);
  if (!organizacion) {
    throw errorDeCampos([{ campo: 'organizacionId', motivo: 'La organización no existe.' }]);
  }
}

// A3: justo antes de guardar se vuelve a mirar el reporte, porque pudo cerrarse o invalidarse.
async function revisarReporteDisponible(reporteId, cliente) {
  if (reporteId === null) return; // jornada por zona, sin reporte
  const reporte = await reportesDatos.buscarPorIdParaCambiar(reporteId, cliente);
  if (!reporte || reporte.estado !== 'VALIDADO') {
    throw crearError(422, 'REPORTE_NO_DISPONIBLE',
      'El reporte ya no está validado (pudo cerrarse o invalidarse). Elige otro reporte o justifica la jornada por zona.');
  }
}

// Puede publicar quien creó la jornada o alguien de la organización responsable.
function puedePublicar(usuario, jornada) {
  if (jornada.creadorId === usuario.id) return true;
  return jornada.organizacionId !== null && jornada.organizacionId === usuario.organizacionId;
}

// RF-05: crear una jornada. accion = 'PUBLICAR' (normal) o 'BORRADOR' (A1).
async function crear(usuario, entrada) {
  const seVaAPublicar = entrada.accion !== 'BORRADOR';
  const datos = ordenarDatos(entrada);
  revisarDatos(datos, seVaAPublicar);
  await revisarOrganizacion(datos);

  return conexion.transaccion(async (cliente) => {
    await revisarReporteDisponible(datos.reporteId, cliente);
    const jornada = { ...datos, creadorId: usuario.id, estado: seVaAPublicar ? 'PUBLICADA' : 'BORRADOR' };
    return jornadasDatos.crear(jornada, cliente);
  });
}

// A1: editar un borrador. Solo quien lo creó, y solo mientras siga siendo borrador.
async function actualizar(usuario, id, entrada) {
  const actual = await jornadasDatos.buscarPorId(id);
  if (!actual) throw crearError(404, 'NO_ENCONTRADO', 'La jornada no existe.');
  if (actual.creadorId !== usuario.id) throw crearError(403, 'PROHIBIDO', 'Solo quien creó la jornada puede editarla.');
  if (actual.estado !== 'BORRADOR') throw crearError(409, 'NO_ES_BORRADOR', 'La jornada ya no es un borrador.');

  const datos = ordenarDatos(entrada);
  revisarDatos(datos, false);
  await revisarOrganizacion(datos);

  return conexion.transaccion(async (cliente) => {
    await revisarReporteDisponible(datos.reporteId, cliente);
    const guardada = await jornadasDatos.guardarBorrador(id, datos, 'BORRADOR', cliente);
    if (!guardada) throw crearError(409, 'NO_ES_BORRADOR', 'La jornada ya no es un borrador.');
    return guardada;
  });
}

// RF-06: publicar un borrador. Se vuelve a revisar todo (fecha futura, reporte todavía validado...).
async function publicar(usuario, id) {
  return conexion.transaccion(async (cliente) => {
    const jornada = await jornadasDatos.buscarPorIdParaCambiar(id, cliente);
    if (!jornada) throw crearError(404, 'NO_ENCONTRADO', 'La jornada no existe.');
    if (!puedePublicar(usuario, jornada)) throw crearError(403, 'PROHIBIDO', 'No puedes publicar esta jornada.');
    if (jornada.estado !== 'BORRADOR') throw crearError(409, 'NO_ES_BORRADOR', 'La jornada ya no es un borrador.');

    const datos = ordenarDatos(jornada);
    revisarDatos(datos, true);
    await revisarReporteDisponible(datos.reporteId, cliente);

    const publicada = await jornadasDatos.guardarBorrador(id, datos, 'PUBLICADA', cliente);
    if (!publicada) throw crearError(409, 'NO_ES_BORRADOR', 'La jornada ya no es un borrador.');
    return publicada;
  });
}

// RF-06: lista de jornadas. Por defecto, las publicadas.
// Los borradores solo se le muestran a quien los creó.
async function listar(usuario, consulta) {
  const estado = consulta.estado || 'PUBLICADA';
  if (!ESTADOS_JORNADA.includes(estado)) {
    throw errorDeCampos([{ campo: 'estado', motivo: 'Estado no válido.' }]);
  }
  const soloDe = estado === 'BORRADOR' ? usuario.id : null;
  return jornadasDatos.listar(estado, soloDe);
}

// RF-08: cerrar una jornada con su resultado.
// En la misma transacción la jornada pasa a CERRADA y su reporte pasa de VALIDADO a CERRADO.
async function cerrar(usuario, id, entrada) {
  if (estaVacio(entrada.resultado)) {
    throw errorDeCampos([{ campo: 'resultado', motivo: 'El resultado es obligatorio.' }]);
  }
  const resultado = String(entrada.resultado).trim();

  return conexion.transaccion(async (cliente) => {
    const jornada = await jornadasDatos.buscarPorIdParaCambiar(id, cliente);
    if (!jornada) throw crearError(404, 'NO_ENCONTRADO', 'La jornada no existe.');

    const esResponsable = jornada.organizacionId !== null && jornada.organizacionId === usuario.organizacionId;
    if (!esResponsable) {
      throw crearError(403, 'PROHIBIDO', 'Solo la organización responsable puede cerrar la jornada.');
    }
    if (jornada.estado !== 'PUBLICADA') {
      throw crearError(409, 'NO_ESTA_PUBLICADA', 'Solo se puede cerrar una jornada publicada.');
    }

    const cerrada = await jornadasDatos.cerrar(id, resultado, cliente);
    if (!cerrada) throw crearError(409, 'NO_ESTA_PUBLICADA', 'Solo se puede cerrar una jornada publicada.');

    if (jornada.reporteId !== null) {
      const reporte = await reportesDatos.buscarPorIdParaCambiar(jornada.reporteId, cliente);
      if (reporte && reporte.estado === 'VALIDADO') {
        await reportesDatos.cambiarEstado({ id: reporte.id, version: reporte.version, estadoNuevo: 'CERRADO' }, cliente);
        await historialDatos.agregar({
          reporteId: reporte.id,
          responsableId: usuario.id,
          estadoAnterior: 'VALIDADO',
          estadoNuevo: 'CERRADO',
          decision: 'CIERRE_JORNADA',
          observacion: `Jornada "${jornada.titulo}" cerrada: ${resultado}`,
        }, cliente);
      }
    }
    return cerrada;
  });
}

module.exports = { crear, actualizar, publicar, listar, cerrar };
