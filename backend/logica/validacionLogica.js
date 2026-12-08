// Capa de lógica: validación de reportes (CU-02 · RF-03).
const conexion = require('../configuracion/conexion');
const reportesDatos = require('../datos/reportesDatos');
const historialDatos = require('../datos/historialDatos');
const { crearError, errorDeCampos } = require('../ayudantes/errores');
const { validarDecision } = require('../ayudantes/validaciones');

// Cambios de estado permitidos (diagrama de estados del reporte).
// Solo un reporte PENDIENTE se puede decidir; cualquier otro cambio se rechaza.
const TRANSICIONES = {
  PENDIENTE: {
    VALIDAR: 'VALIDADO',
    RECHAZAR: 'RECHAZADO',
    DUPLICADO: 'DUPLICADO',
    SEGUIMIENTO: 'PENDIENTE', // A3: sigue pendiente, pero queda anotado en el historial
  },
};

// La entidad u organización decide sobre un reporte.
async function decidir(usuario, reporteId, datos) {
  const errores = validarDecision(datos);
  if (errores.length > 0) throw errorDeCampos(errores);

  const versionVista = Number(datos.version);

  return conexion.transaccion(async (cliente) => {
    const reporte = await reportesDatos.buscarPorIdParaCambiar(reporteId, cliente);
    if (!reporte) throw crearError(404, 'NO_ENCONTRADO', 'El reporte no existe.');

    // E2 (D-07): si otra persona decidió antes, la versión ya cambió y hay que recargar
    if (reporte.version !== versionVista) {
      throw crearError(409, 'VERSION_DESACTUALIZADA',
        'Otra persona modificó este reporte. Recárgalo y decide de nuevo.', { versionActual: reporte.version });
    }

    // ¿Se permite esta decisión desde el estado actual?
    const permitidas = TRANSICIONES[reporte.estado] || {};
    const estadoNuevo = permitidas[datos.decision];
    if (!estadoNuevo) {
      throw crearError(422, 'TRANSICION_INVALIDA',
        `Un reporte en estado ${reporte.estado} no admite la decisión ${datos.decision}.`);
    }

    // A1: si es duplicado, buscar el reporte original
    let duplicadoDeId = null;
    if (datos.decision === 'DUPLICADO') {
      let original;
      if (datos.duplicadoDeCodigo) {
        original = await reportesDatos.buscarPorCodigo(String(datos.duplicadoDeCodigo).trim(), cliente);
      } else {
        original = await reportesDatos.buscarPorId(Number(datos.duplicadoDeId), cliente);
      }
      if (!original) {
        throw errorDeCampos([{ campo: 'duplicadoDeCodigo', motivo: 'No existe un reporte con ese código.' }]);
      }
      if (original.id === reporte.id) {
        throw errorDeCampos([{ campo: 'duplicadoDeCodigo', motivo: 'Un reporte no puede ser duplicado de sí mismo.' }]);
      }
      duplicadoDeId = original.id;
    }

    const actualizado = await reportesDatos.cambiarEstado({
      id: reporte.id,
      version: versionVista,
      estadoNuevo,
      prioridad: datos.prioridad || null,
      duplicadoDeId,
    }, cliente);
    if (!actualizado) {
      throw crearError(409, 'VERSION_DESACTUALIZADA', 'Otra persona modificó este reporte. Recárgalo y decide de nuevo.');
    }

    await historialDatos.agregar({
      reporteId: reporte.id,
      responsableId: usuario.id,
      estadoAnterior: reporte.estado,
      estadoNuevo,
      decision: datos.decision,
      observacion: String(datos.observacion).trim(),
    }, cliente);

    return actualizado;
  });
}

module.exports = { TRANSICIONES, decidir };
