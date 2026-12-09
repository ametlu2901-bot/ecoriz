// Capa de datos: tabla reporte.
const { pool } = require('../configuracion/conexion');

const COLUMNAS = `r.id, r.codigo, r.usuario_id AS "usuarioId", r.tipo_residuo AS "tipoResiduo", r.descripcion,
  r.latitud, r.longitud, r.estado, r.prioridad, r.duplicado_de_id AS "duplicadoDeId", r.version,
  r.fecha_creacion AS "fechaCreacion"`;

// Reportes por página en la bandeja de validación
const REPORTES_POR_PAGINA = 10;

// CU-01: guarda un reporte nuevo en estado PENDIENTE.
// El código (RPT-0001, RPT-0002, ...) sale de una secuencia de la base de datos.
async function crear(reporte, cliente = pool) {
  const resultado = await cliente.query(
    `INSERT INTO reporte (codigo, usuario_id, tipo_residuo, descripcion, latitud, longitud, estado)
     VALUES ('RPT-' || lpad(nextval('reporte_codigo_seq')::text, 4, '0'), $1, $2, $3, $4, $5, 'PENDIENTE')
     RETURNING id, codigo, estado, version`,
    [reporte.usuarioId, reporte.tipoResiduo, reporte.descripcion, reporte.latitud, reporte.longitud]
  );
  return resultado.rows[0];
}

async function buscarPorId(id, cliente = pool) {
  const resultado = await cliente.query(`SELECT ${COLUMNAS} FROM reporte r WHERE r.id = $1`, [id]);
  return resultado.rows[0] || null;
}

// Igual que buscarPorId, pero "aparta" la fila (FOR UPDATE): nadie más puede cambiarla
// hasta que termine la transacción. Solo se usa dentro de transaccion().
async function buscarPorIdParaCambiar(id, cliente) {
  const resultado = await cliente.query(`SELECT ${COLUMNAS} FROM reporte r WHERE r.id = $1 FOR UPDATE`, [id]);
  return resultado.rows[0] || null;
}

async function buscarPorCodigo(codigo, cliente = pool) {
  const resultado = await cliente.query(`SELECT ${COLUMNAS} FROM reporte r WHERE upper(r.codigo) = upper($1)`, [codigo]);
  return resultado.rows[0] || null;
}

// Reportes abiertos: los que todavía están PENDIENTES o VALIDADOS.
// La distancia a cada uno se calcula después, en la capa de lógica.
async function listarAbiertos(cliente = pool) {
  const resultado = await cliente.query(
    `SELECT ${COLUMNAS} FROM reporte r WHERE r.estado IN ('PENDIENTE', 'VALIDADO')`
  );
  return resultado.rows;
}

// CU-02: bandeja de reportes, de 10 en 10.
// Cada filtro es opcional: si viene vacío (null), esa condición no filtra nada.
async function listar(filtros, cliente = pool) {
  const valores = [filtros.estado || null, filtros.tipo || null, filtros.fecha || null];
  const donde = `WHERE ($1::text IS NULL OR r.estado = $1)
                   AND ($2::text IS NULL OR r.tipo_residuo = $2)
                   AND ($3::date IS NULL OR r.fecha_creacion::date = $3)`;

  // Primero se cuentan todos los reportes que cumplen los filtros...
  const conteo = await cliente.query(`SELECT count(*)::int AS total FROM reporte r ${donde}`, valores);

  // ...y luego se trae solo la página pedida, con la primera foto de cada reporte.
  const saltar = (filtros.pagina - 1) * REPORTES_POR_PAGINA;
  const filas = await cliente.query(
    `SELECT ${COLUMNAS},
            (SELECT e.ruta_archivo FROM evidencia e WHERE e.reporte_id = r.id ORDER BY e.id LIMIT 1) AS "fotoRuta"
       FROM reporte r
       ${donde}
      ORDER BY r.fecha_creacion DESC, r.id DESC
      LIMIT ${REPORTES_POR_PAGINA} OFFSET ${saltar}`,
    valores
  );

  return { items: filas.rows, total: conteo.rows[0].total, pagina: filtros.pagina, tamano: REPORTES_POR_PAGINA };
}

// D-07: cambia el estado SOLO si la versión sigue siendo la que vio el usuario.
// Cada cambio suma 1 a la versión. Si otra persona cambió el reporte antes,
// no se actualiza ninguna fila y se devuelve null.
async function cambiarEstado(cambio, cliente = pool) {
  const resultado = await cliente.query(
    `UPDATE reporte
        SET estado = $3,
            prioridad = COALESCE($4, prioridad),
            duplicado_de_id = COALESCE($5, duplicado_de_id),
            version = version + 1
      WHERE id = $1 AND version = $2
      RETURNING id, codigo, estado, prioridad, duplicado_de_id AS "duplicadoDeId", version`,
    [cambio.id, cambio.version, cambio.estadoNuevo, cambio.prioridad || null, cambio.duplicadoDeId || null]
  );
  return resultado.rows[0] || null;
}

module.exports = {
  crear,
  buscarPorId,
  buscarPorIdParaCambiar,
  buscarPorCodigo,
  listarAbiertos,
  listar,
  cambiarEstado,
};
