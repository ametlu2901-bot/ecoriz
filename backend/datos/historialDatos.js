// Capa de datos: tabla historial_estado.
// D-06: al historial solo se le agregan filas; nunca se cambian ni se borran
// (la base de datos lo impide con un trigger, ver tablas.sql).
const { pool } = require('../configuracion/conexion');

async function agregar(cambio, cliente = pool) {
  const resultado = await cliente.query(
    `INSERT INTO historial_estado (reporte_id, responsable_id, estado_anterior, estado_nuevo, decision, observacion)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [cambio.reporteId, cambio.responsableId, cambio.estadoAnterior, cambio.estadoNuevo, cambio.decision, cambio.observacion]
  );
  return resultado.rows[0];
}

async function listarDeReporte(reporteId, cliente = pool) {
  const resultado = await cliente.query(
    `SELECT h.id, h.estado_anterior AS "estadoAnterior", h.estado_nuevo AS "estadoNuevo", h.decision,
            h.observacion, h.fecha, u.nombre AS responsable
       FROM historial_estado h
       JOIN usuario u ON u.id = h.responsable_id
      WHERE h.reporte_id = $1
      ORDER BY h.fecha, h.id`,
    [reporteId]
  );
  return resultado.rows;
}

module.exports = { agregar, listarDeReporte };
