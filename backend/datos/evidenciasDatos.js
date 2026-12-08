// Capa de datos: tabla evidencia (las fotos de cada reporte).
const { pool } = require('../configuracion/conexion');

async function crear(evidencia, cliente = pool) {
  const resultado = await cliente.query(
    `INSERT INTO evidencia (reporte_id, ruta_archivo, tipo_mime, tamano_bytes)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [evidencia.reporteId, evidencia.rutaArchivo, evidencia.tipoMime, evidencia.tamanoBytes]
  );
  return resultado.rows[0];
}

async function listarDeReporte(reporteId, cliente = pool) {
  const resultado = await cliente.query(
    `SELECT id, ruta_archivo AS "rutaArchivo", tipo_mime AS "tipoMime"
       FROM evidencia WHERE reporte_id = $1 ORDER BY id`,
    [reporteId]
  );
  return resultado.rows;
}

module.exports = { crear, listarDeReporte };
