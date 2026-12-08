// Capa de datos: tabla reporte.
const { pool } = require('../configuracion/conexion');

const COLUMNAS = `r.id, r.codigo, r.usuario_id AS "usuarioId", r.tipo_residuo AS "tipoResiduo", r.descripcion,
  r.latitud, r.longitud, r.estado, r.prioridad, r.duplicado_de_id AS "duplicadoDeId", r.version,
  r.fecha_creacion AS "fechaCreacion"`;

// Reportes por página en la bandeja de validación
const REPORTES_POR_PAGINA = 10;

// Distancia en metros entre cada reporte y un punto (fórmula de Haversine).
// 6371000 es el radio de la Tierra en metros.
// paramLat y paramLng son los marcadores de la consulta, por ejemplo '$1' y '$2'.
function distanciaEnMetros(paramLat, paramLng) {
  return `(6371000 * 2 * asin(sqrt(
    power(sin(radians(r.latitud - ${paramLat}::float8) / 2), 2) +
    cos(radians(${paramLat}::float8)) * cos(radians(r.latitud)) *
    power(sin(radians(r.longitud - ${paramLng}::float8) / 2), 2))))`;
}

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

// D-08: reportes abiertos (PENDIENTE o VALIDADO) a menos de radioMetros, del más cercano al más lejano.
// excluirId sirve para no listar el mismo reporte que se está viendo.
async function listarAbiertosCerca(latitud, longitud, radioMetros, excluirId = null, cliente = pool) {
  const resultado = await cliente.query(
    `SELECT ${COLUMNAS}, ${distanciaEnMetros('$1', '$2')} AS distancia
       FROM reporte r
      WHERE r.estado IN ('PENDIENTE', 'VALIDADO')
        AND ${distanciaEnMetros('$1', '$2')} <= $3
        AND ($4::int IS NULL OR r.id <> $4)
      ORDER BY distancia
      LIMIT 10`,
    [latitud, longitud, radioMetros, excluirId]
  );
  return resultado.rows;
}

// CU-02 / CU-03: bandeja de reportes, de 10 en 10, con filtros opcionales:
// estado, tipo, fecha (AAAA-MM-DD) y zona ({ latitud, longitud, radioMetros }).
async function listar(filtros, cliente = pool) {
  const condiciones = [];
  const valores = [];

  if (filtros.estado) {
    valores.push(filtros.estado);
    condiciones.push(`r.estado = $${valores.length}`);
  }
  if (filtros.tipo) {
    valores.push(filtros.tipo);
    condiciones.push(`r.tipo_residuo = $${valores.length}`);
  }
  if (filtros.fecha) {
    valores.push(filtros.fecha);
    condiciones.push(`r.fecha_creacion::date = $${valores.length}::date`);
  }
  if (filtros.zona) {
    valores.push(filtros.zona.latitud, filtros.zona.longitud, filtros.zona.radioMetros);
    const n = valores.length;
    condiciones.push(`${distanciaEnMetros('$' + (n - 2), '$' + (n - 1))} <= $${n}`);
  }

  let donde = '';
  if (condiciones.length > 0) donde = 'WHERE ' + condiciones.join(' AND ');

  // Primero se cuentan todos los reportes que cumplen los filtros...
  const conteo = await cliente.query(`SELECT count(*)::int AS total FROM reporte r ${donde}`, valores);
  const total = conteo.rows[0].total;

  // ...y luego se trae solo la página pedida, con la primera foto de cada reporte.
  const pagina = filtros.pagina || 1;
  const saltar = (pagina - 1) * REPORTES_POR_PAGINA;
  const filas = await cliente.query(
    `SELECT ${COLUMNAS},
            (SELECT e.ruta_archivo FROM evidencia e WHERE e.reporte_id = r.id ORDER BY e.id LIMIT 1) AS "fotoRuta"
       FROM reporte r ${donde}
      ORDER BY r.fecha_creacion DESC, r.id DESC
      LIMIT ${REPORTES_POR_PAGINA} OFFSET ${saltar}`,
    valores
  );

  return { items: filas.rows, total, pagina, tamano: REPORTES_POR_PAGINA };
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
  REPORTES_POR_PAGINA,
  crear,
  buscarPorId,
  buscarPorIdParaCambiar,
  buscarPorCodigo,
  listarAbiertosCerca,
  listar,
  cambiarEstado,
};
