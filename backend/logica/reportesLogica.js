// Capa de lógica: reportes de basura (CU-01 y consultas que usan CU-02 y CU-03).
const conexion = require('../configuracion/conexion');
const variables = require('../configuracion/variables');
const reportesDatos = require('../datos/reportesDatos');
const evidenciasDatos = require('../datos/evidenciasDatos');
const historialDatos = require('../datos/historialDatos');
const usuariosDatos = require('../datos/usuariosDatos');
const fotos = require('../ayudantes/fotos');
const { crearError, errorDeCampos } = require('../ayudantes/errores');
const { validarNuevoReporte, validarUbicacion } = require('../ayudantes/validaciones');
const { VALIDADORES } = require('../ayudantes/seguridad');

const ESTADOS = ['PENDIENTE', 'VALIDADO', 'RECHAZADO', 'DUPLICADO', 'CERRADO'];

// CU-01 · A3: reportes abiertos cerca de un punto, para avisar de un posible duplicado.
// Solo devuelve datos que no son personales (RNF-05).
async function buscarCercanos(consulta) {
  const errores = validarUbicacion(consulta.lat, consulta.lng);
  if (errores.length > 0) {
    // En esta ruta los campos se llaman lat y lng
    const camposCortos = errores.map((e) => ({ campo: e.campo === 'latitud' ? 'lat' : 'lng', motivo: e.motivo }));
    throw errorDeCampos(camposCortos);
  }

  const radio = variables.radioDuplicadoMetros;
  const filas = await reportesDatos.listarAbiertosCerca(Number(consulta.lat), Number(consulta.lng), radio);

  const reportes = filas.map((r) => ({
    id: r.id,
    codigo: r.codigo,
    estado: r.estado,
    latitud: r.latitud,
    longitud: r.longitud,
    distanciaM: Math.round(r.distancia),
    fechaCreacion: r.fechaCreacion,
  }));
  return { radioM: radio, reportes };
}

// CU-01 · flujo principal: el ciudadano registra un reporte con su foto.
// D-04: primero se guarda la foto en disco; si después falla la base de datos, se borra.
// D-03: reporte + evidencia + historial se guardan juntos o no se guarda nada (E1, E2).
async function registrar(usuario, datos, foto) {
  const errores = validarNuevoReporte(datos, foto);
  if (errores.length > 0) throw errorDeCampos(errores);

  const nombreFoto = await fotos.guardarFoto(foto);

  try {
    return await conexion.transaccion(async (cliente) => {
      const reporte = await reportesDatos.crear({
        usuarioId: usuario.id,
        tipoResiduo: datos.tipoResiduo || null,
        descripcion: String(datos.descripcion).trim(),
        latitud: Number(datos.latitud),
        longitud: Number(datos.longitud),
      }, cliente);

      await evidenciasDatos.crear({
        reporteId: reporte.id,
        rutaArchivo: nombreFoto,
        tipoMime: foto.mimetype,
        tamanoBytes: foto.size,
      }, cliente);

      await historialDatos.agregar({
        reporteId: reporte.id,
        responsableId: usuario.id,
        estadoAnterior: null,
        estadoNuevo: 'PENDIENTE',
        decision: 'REGISTRO',
        observacion: 'Reporte registrado por el ciudadano',
      }, cliente);

      return { id: reporte.id, codigo: reporte.codigo, estado: reporte.estado };
    });
  } catch (error) {
    await fotos.borrarFoto(nombreFoto);
    throw error;
  }
}

// Detalle de un reporte. RNF-05: los datos personales dependen de quién pregunta.
//  - El dueño del reporte ve su nombre y correo.
//  - Una entidad u organización ve solo el nombre de quien reportó, y los reportes cercanos.
//  - Otro ciudadano no ve quién reportó.
async function obtener(usuario, id) {
  const reporte = await reportesDatos.buscarPorId(id);
  if (!reporte) throw crearError(404, 'NO_ENCONTRADO', 'El reporte no existe.');

  const esPropio = reporte.usuarioId === usuario.id;
  const esValidador = VALIDADORES.includes(usuario.rol);

  const evidencias = await evidenciasDatos.listarDeReporte(id);
  const fotosDelReporte = evidencias.map((e) => ({ id: e.id, tipoMime: e.tipoMime, url: '/uploads/' + e.rutaArchivo }));

  const respuesta = {
    id: reporte.id,
    codigo: reporte.codigo,
    tipoResiduo: reporte.tipoResiduo,
    descripcion: reporte.descripcion,
    latitud: reporte.latitud,
    longitud: reporte.longitud,
    estado: reporte.estado,
    prioridad: reporte.prioridad,
    duplicadoDeId: reporte.duplicadoDeId,
    version: reporte.version,
    fechaCreacion: reporte.fechaCreacion,
    evidencias: fotosDelReporte,
    esPropio,
  };

  if (esPropio || esValidador) {
    const autor = await usuariosDatos.buscarPorId(reporte.usuarioId);
    if (autor && esPropio) respuesta.reportante = { nombre: autor.nombre, correo: autor.correo };
    if (autor && !esPropio) respuesta.reportante = { nombre: autor.nombre };
  }

  if (esValidador) {
    const cerca = await reportesDatos.listarAbiertosCerca(
      reporte.latitud, reporte.longitud, variables.radioDuplicadoMetros, reporte.id
    );
    respuesta.cercanos = cerca.map((r) => ({
      id: r.id,
      codigo: r.codigo,
      estado: r.estado,
      latitud: r.latitud,
      longitud: r.longitud,
      distanciaM: Math.round(r.distancia),
    }));
  }

  return respuesta;
}

// CU-02: bandeja de reportes con filtros (estado, tipo, fecha, zona) y páginas de 10.
async function listar(consulta) {
  const errores = [];
  const filtros = {};

  if (consulta.estado) {
    if (ESTADOS.includes(consulta.estado)) filtros.estado = consulta.estado;
    else errores.push({ campo: 'estado', motivo: 'Estado no válido.' });
  }

  if (consulta.tipo) filtros.tipo = String(consulta.tipo);

  if (consulta.fecha) {
    // Formato AAAA-MM-DD, por ejemplo 2026-11-15
    if (/^\d{4}-\d{2}-\d{2}$/.test(consulta.fecha)) filtros.fecha = consulta.fecha;
    else errores.push({ campo: 'fecha', motivo: 'Usa el formato AAAA-MM-DD.' });
  }

  if (consulta.zona) {
    // Formato "latitud,longitud,radioEnMetros"
    const partes = String(consulta.zona).split(',').map(Number);
    const zonaValida = partes.length === 3 && partes.every(Number.isFinite) && partes[2] > 0;
    if (zonaValida) filtros.zona = { latitud: partes[0], longitud: partes[1], radioMetros: partes[2] };
    else errores.push({ campo: 'zona', motivo: 'Usa el formato lat,lng,radioEnMetros.' });
  }

  let pagina = 1;
  if (consulta.pagina !== undefined) pagina = Number(consulta.pagina);
  if (!Number.isInteger(pagina) || pagina < 1) {
    errores.push({ campo: 'pagina', motivo: 'La página debe ser un entero positivo.' });
  }
  filtros.pagina = pagina;

  if (errores.length > 0) throw errorDeCampos(errores);

  const resultado = await reportesDatos.listar(filtros);
  const items = resultado.items.map((r) => ({
    id: r.id,
    codigo: r.codigo,
    tipoResiduo: r.tipoResiduo,
    descripcion: r.descripcion,
    estado: r.estado,
    prioridad: r.prioridad,
    latitud: r.latitud,
    longitud: r.longitud,
    fechaCreacion: r.fechaCreacion,
    fotoUrl: r.fotoRuta ? '/uploads/' + r.fotoRuta : null,
  }));

  return { items, total: resultado.total, pagina: resultado.pagina, tamano: resultado.tamano };
}

// RF-02: historial de cambios de un reporte. Lo ven su dueño y las entidades u organizaciones.
async function historial(usuario, id) {
  const reporte = await reportesDatos.buscarPorId(id);
  if (!reporte) throw crearError(404, 'NO_ENCONTRADO', 'El reporte no existe.');

  const esPropio = reporte.usuarioId === usuario.id;
  if (!esPropio && !VALIDADORES.includes(usuario.rol)) {
    throw crearError(403, 'PROHIBIDO', 'No puedes ver el historial de este reporte.');
  }
  return historialDatos.listarDeReporte(id);
}

module.exports = { ESTADOS, buscarCercanos, registrar, obtener, listar, historial };
