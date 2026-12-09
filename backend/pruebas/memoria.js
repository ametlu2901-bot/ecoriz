// Para las pruebas: cambia las funciones que usan PostgreSQL y el disco
// por versiones que guardan todo en listas de JavaScript (en memoria).
// Así se prueban las reglas de negocio sin base de datos.
process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-prueba';

const conexion = require('../configuracion/conexion');
const reportesDatos = require('../datos/reportesDatos');
const evidenciasDatos = require('../datos/evidenciasDatos');
const historialDatos = require('../datos/historialDatos');
const usuariosDatos = require('../datos/usuariosDatos');
const organizacionesDatos = require('../datos/organizacionesDatos');
const jornadasDatos = require('../datos/jornadasDatos');
const fotos = require('../ayudantes/fotos');

// Copia simple de un objeto (para no modificar lo guardado desde afuera)
function copiar(objeto) {
  return objeto ? { ...objeto } : null;
}

// Deja una "base de datos" vacía en memoria y la devuelve para que la prueba la revise.
function usarMemoria() {
  const memoria = {
    reportes: [],
    evidencias: [],
    historial: [],
    jornadas: [],
    usuarios: [],
    organizaciones: [{ id: 1, nombre: 'Alcaldía' }, { id: 2, nombre: 'Fundación' }],
    fotosEnDisco: [],
    ultimoReporte: 0,
    ultimaJornada: 0,
  };

  // Transacción: se guarda una copia antes de empezar; si algo falla, se vuelve a ella (ROLLBACK).
  // Las fotos no entran: viven en el disco, fuera de la base de datos (D-04).
  conexion.transaccion = async (trabajo) => {
    const antes = JSON.stringify({
      reportes: memoria.reportes, evidencias: memoria.evidencias, historial: memoria.historial,
      jornadas: memoria.jornadas, ultimoReporte: memoria.ultimoReporte, ultimaJornada: memoria.ultimaJornada,
    });
    try {
      return await trabajo('cliente-de-prueba');
    } catch (error) {
      Object.assign(memoria, JSON.parse(antes));
      throw error;
    }
  };

  // ---------- reportes ----------
  reportesDatos.crear = async (datos) => {
    memoria.ultimoReporte += 1;
    const id = memoria.ultimoReporte;
    const reporte = {
      id, codigo: 'RPT-' + String(id).padStart(4, '0'), usuarioId: datos.usuarioId, tipoResiduo: datos.tipoResiduo,
      descripcion: datos.descripcion, latitud: datos.latitud, longitud: datos.longitud, estado: 'PENDIENTE',
      prioridad: null, duplicadoDeId: null, version: 1, fechaCreacion: new Date().toISOString(),
    };
    memoria.reportes.push(reporte);
    return { id, codigo: reporte.codigo, estado: reporte.estado, version: 1 };
  };
  reportesDatos.buscarPorId = async (id) => copiar(memoria.reportes.find((r) => r.id === id));
  reportesDatos.buscarPorIdParaCambiar = reportesDatos.buscarPorId;
  reportesDatos.buscarPorCodigo = async (codigo) => copiar(memoria.reportes.find((r) => r.codigo === codigo.toUpperCase()));
  reportesDatos.listarAbiertos = async () =>
    memoria.reportes.filter((r) => r.estado === 'PENDIENTE' || r.estado === 'VALIDADO').map(copiar);
  reportesDatos.listar = async () => ({ items: [], total: 0, pagina: 1, tamano: 10 });
  reportesDatos.cambiarEstado = async (cambio) => {
    const reporte = memoria.reportes.find((r) => r.id === cambio.id && r.version === cambio.version);
    if (!reporte) return null;
    reporte.estado = cambio.estadoNuevo;
    reporte.prioridad = cambio.prioridad || reporte.prioridad;
    reporte.duplicadoDeId = cambio.duplicadoDeId || reporte.duplicadoDeId;
    reporte.version += 1;
    return copiar(reporte);
  };

  // ---------- evidencias e historial ----------
  evidenciasDatos.crear = async (datos) => {
    memoria.evidencias.push(datos);
    return { id: memoria.evidencias.length };
  };
  evidenciasDatos.listarDeReporte = async () => [];
  historialDatos.agregar = async (datos) => {
    memoria.historial.push(datos);
    return { id: memoria.historial.length };
  };
  historialDatos.listarDeReporte = async (reporteId) => memoria.historial.filter((h) => h.reporteId === reporteId);

  // ---------- usuarios y organizaciones ----------
  usuariosDatos.buscarPorCorreo = async (correo) => copiar(memoria.usuarios.find((u) => u.correo === correo));
  usuariosDatos.buscarPorId = async (id) => copiar(memoria.usuarios.find((u) => u.id === id));
  organizacionesDatos.buscarPorId = async (id) => copiar(memoria.organizaciones.find((o) => o.id === id));
  organizacionesDatos.listar = async () => memoria.organizaciones;

  // ---------- jornadas ----------
  jornadasDatos.crear = async (datos) => {
    memoria.ultimaJornada += 1;
    const id = memoria.ultimaJornada;
    memoria.jornadas.push({ ...datos, id });
    return { id, estado: datos.estado };
  };
  jornadasDatos.buscarPorId = async (id) => copiar(memoria.jornadas.find((j) => j.id === id));
  jornadasDatos.buscarPorIdParaCambiar = jornadasDatos.buscarPorId;
  jornadasDatos.guardarBorrador = async (id, datos, estadoNuevo) => {
    const jornada = memoria.jornadas.find((j) => j.id === id && j.estado === 'BORRADOR');
    if (!jornada) return null;
    Object.assign(jornada, datos, { estado: estadoNuevo });
    return { id, estado: estadoNuevo };
  };
  jornadasDatos.cerrar = async (id, resultado) => {
    const jornada = memoria.jornadas.find((j) => j.id === id && j.estado === 'PUBLICADA');
    if (!jornada) return null;
    jornada.estado = 'CERRADA';
    jornada.resultado = resultado;
    return { id, estado: 'CERRADA' };
  };
  jornadasDatos.listar = async (estado, creadorId) =>
    memoria.jornadas.filter((j) => j.estado === estado && (!creadorId || j.creadorId === creadorId));

  // ---------- fotos ----------
  fotos.guardarFoto = async () => {
    const nombre = 'foto-' + (memoria.fotosEnDisco.length + 1) + '.png';
    memoria.fotosEnDisco.push(nombre);
    return nombre;
  };
  fotos.borrarFoto = async (nombre) => {
    memoria.fotosEnDisco = memoria.fotosEnDisco.filter((f) => f !== nombre);
  };

  return memoria;
}

// Una foto PNG mínima (solo la cabecera) para los reportes de prueba
const BYTES_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
function fotoPng(cambios = {}) {
  return { buffer: BYTES_PNG, mimetype: 'image/png', size: BYTES_PNG.length, ...cambios };
}

module.exports = { usarMemoria, fotoPng };
