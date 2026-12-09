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

// Distancia en metros entre dos puntos del mapa (fórmula de Haversine).
// 6371000 es el radio de la Tierra en metros.
function distanciaEnMetros(lat1, lng1, lat2, lng2) {
  const radianes = Math.PI / 180;
  const dLat = (lat2 - lat1) * radianes;
  const dLng = (lng2 - lng1) * radianes;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * radianes) * Math.cos(lat2 * radianes) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(a));
}

// D-08: reportes abiertos a 100 m o menos de un punto, del más cercano al más lejano (máximo 10).
// excluirId sirve para no contar el mismo reporte que se está viendo.
async function reportesCercanos(latitud, longitud, excluirId) {
  const abiertos = await reportesDatos.listarAbiertos();
  const cercanos = [];
  for (const r of abiertos) {
    const distancia = distanciaEnMetros(latitud, longitud, r.latitud, r.longitud);
    if (distancia <= variables.radioDuplicadoMetros && r.id !== excluirId) {
      cercanos.push({
        id: r.id,
        codigo: r.codigo,
        estado: r.estado,
        latitud: r.latitud,
        longitud: r.longitud,
        distanciaM: Math.round(distancia),
        fechaCreacion: r.fechaCreacion,
      });
    }
  }
  cercanos.sort((a, b) => a.distanciaM - b.distanciaM);
  return cercanos.slice(0, 10);
}

// CU-01 · A3: el ciudadano marca un punto y se le avisa si ya hay reportes cerca.
async function buscarCercanos(consulta) {
  const errores = validarUbicacion(consulta.lat, consulta.lng);
  if (errores.length > 0) {
    // En esta ruta los campos se llaman lat y lng
    const campos = errores.map((e) => ({ campo: e.campo === 'latitud' ? 'lat' : 'lng', motivo: e.motivo }));
    throw errorDeCampos(campos);
  }
  const reportes = await reportesCercanos(Number(consulta.lat), Number(consulta.lng), null);
  return { radioM: variables.radioDuplicadoMetros, reportes };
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
  const fotosDelReporte = [];
  for (const e of evidencias) {
    fotosDelReporte.push({ id: e.id, tipoMime: e.tipoMime, url: '/uploads/' + e.rutaArchivo });
  }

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
    respuesta.cercanos = await reportesCercanos(reporte.latitud, reporte.longitud, reporte.id);
  }

  return respuesta;
}

// CU-02: bandeja de reportes con filtros (estado, tipo y fecha) y páginas de 10.
async function listar(consulta) {
  const errores = [];

  if (consulta.estado && !ESTADOS.includes(consulta.estado)) {
    errores.push({ campo: 'estado', motivo: 'Estado no válido.' });
  }
  // La fecha va como AAAA-MM-DD, por ejemplo 2026-11-15
  if (consulta.fecha && !/^\d{4}-\d{2}-\d{2}$/.test(consulta.fecha)) {
    errores.push({ campo: 'fecha', motivo: 'Usa el formato AAAA-MM-DD.' });
  }
  let pagina = 1;
  if (consulta.pagina !== undefined) pagina = Number(consulta.pagina);
  if (!Number.isInteger(pagina) || pagina < 1) {
    errores.push({ campo: 'pagina', motivo: 'La página debe ser un entero positivo.' });
  }
  if (errores.length > 0) throw errorDeCampos(errores);

  const resultado = await reportesDatos.listar({
    estado: consulta.estado,
    tipo: consulta.tipo ? String(consulta.tipo) : null,
    fecha: consulta.fecha,
    pagina,
  });

  const items = [];
  for (const r of resultado.items) {
    items.push({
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
    });
  }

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

module.exports = { ESTADOS, distanciaEnMetros, buscarCercanos, registrar, obtener, listar, historial };
