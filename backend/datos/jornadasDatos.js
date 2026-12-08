// Capa de datos: tabla jornada (jornadas de limpieza o reciclaje).
const { pool } = require('../configuracion/conexion');

const COLUMNAS = `j.id, j.reporte_id AS "reporteId", j.organizacion_id AS "organizacionId", j.creador_id AS "creadorId",
  j.titulo, j.tipo, j.fecha_hora AS "fechaHora", j.punto_encuentro AS "puntoEncuentro", j.detalles,
  j.zona, j.justificacion_zona AS "justificacionZona", j.estado, j.resultado, j.fecha_cierre AS "fechaCierre"`;

async function crear(jornada, cliente = pool) {
  const resultado = await cliente.query(
    `INSERT INTO jornada (reporte_id, organizacion_id, creador_id, titulo, tipo, fecha_hora, punto_encuentro,
                          detalles, zona, justificacion_zona, estado)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING id, estado`,
    [jornada.reporteId, jornada.organizacionId, jornada.creadorId, jornada.titulo, jornada.tipo, jornada.fechaHora,
      jornada.puntoEncuentro, jornada.detalles, jornada.zona, jornada.justificacionZona, jornada.estado]
  );
  return resultado.rows[0];
}

async function buscarPorId(id, cliente = pool) {
  const resultado = await cliente.query(`SELECT ${COLUMNAS} FROM jornada j WHERE j.id = $1`, [id]);
  return resultado.rows[0] || null;
}

// "Aparta" la fila (FOR UPDATE) hasta que termine la transacción. Solo dentro de transaccion().
async function buscarPorIdParaCambiar(id, cliente) {
  const resultado = await cliente.query(`SELECT ${COLUMNAS} FROM jornada j WHERE j.id = $1 FOR UPDATE`, [id]);
  return resultado.rows[0] || null;
}

// Guarda los datos de una jornada que todavía es BORRADOR.
// estadoNuevo es 'BORRADOR' (solo editar) o 'PUBLICADA' (publicar).
// Devuelve null si la jornada ya no era borrador.
async function guardarBorrador(id, jornada, estadoNuevo, cliente = pool) {
  const resultado = await cliente.query(
    `UPDATE jornada
        SET reporte_id = $2, organizacion_id = $3, titulo = $4, tipo = $5, fecha_hora = $6,
            punto_encuentro = $7, detalles = $8, zona = $9, justificacion_zona = $10, estado = $11
      WHERE id = $1 AND estado = 'BORRADOR'
      RETURNING id, estado`,
    [id, jornada.reporteId, jornada.organizacionId, jornada.titulo, jornada.tipo, jornada.fechaHora,
      jornada.puntoEncuentro, jornada.detalles, jornada.zona, jornada.justificacionZona, estadoNuevo]
  );
  return resultado.rows[0] || null;
}

// RF-08: cierra una jornada PUBLICADA con su resultado. Devuelve null si no estaba publicada.
async function cerrar(id, resultadoJornada, cliente = pool) {
  const resultado = await cliente.query(
    `UPDATE jornada SET estado = 'CERRADA', resultado = $2, fecha_cierre = now()
      WHERE id = $1 AND estado = 'PUBLICADA'
      RETURNING id, estado, fecha_cierre AS "fechaCierre"`,
    [id, resultadoJornada]
  );
  return resultado.rows[0] || null;
}

// RF-06: jornadas de un estado. Si se pasa creadorId, solo las de esa persona (para los borradores).
async function listar(estado, creadorId = null, cliente = pool) {
  const resultado = await cliente.query(
    `SELECT ${COLUMNAS}, o.nombre AS "organizacionNombre", rp.codigo AS "reporteCodigo"
       FROM jornada j
       LEFT JOIN organizacion o ON o.id = j.organizacion_id
       LEFT JOIN reporte rp ON rp.id = j.reporte_id
      WHERE j.estado = $1
        AND ($2::int IS NULL OR j.creador_id = $2)
      ORDER BY j.fecha_hora NULLS LAST, j.id`,
    [estado, creadorId]
  );
  return resultado.rows;
}

module.exports = { crear, buscarPorId, buscarPorIdParaCambiar, guardarBorrador, cerrar, listar };
