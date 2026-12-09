// Crear las tablas y cargar los datos de demostración.
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { pool, transaccion } = require('../configuracion/conexion');
const variables = require('../configuracion/variables');

// Contraseña de todas las cuentas de demostración
const CLAVE_DEMO = 'Ecoriz2026!';

// Imagen PNG de 1x1 píxel, para que las fotos de demostración existan en disco
const FOTO_DEMO = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function esperar(milisegundos) {
  return new Promise((resolver) => setTimeout(resolver, milisegundos));
}

// Al desplegar, la base de datos puede tardar unos segundos en aceptar conexiones.
async function esperarBaseDeDatos() {
  for (let intento = 1; intento <= 20; intento++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (error) {
      console.log(`Esperando la base de datos (${intento}/20): ${error.message}`);
      await esperar(3000);
    }
  }
  throw new Error('La base de datos no respondió.');
}

// true si todavía no existe la tabla usuario (base recién creada)
async function baseEstaVacia() {
  const resultado = await pool.query("SELECT to_regclass('public.usuario') AS tabla");
  return resultado.rows[0].tabla === null;
}

// Ejecuta un archivo .sql de esta carpeta
async function ejecutarArchivoSql(nombre) {
  const sql = fs.readFileSync(path.join(__dirname, nombre), 'utf8');
  await pool.query(sql);
}

async function crearTablas() {
  await ejecutarArchivoSql('tablas.sql');
  console.log('Tablas creadas.');
}

async function borrarTablas() {
  await ejecutarArchivoSql('borrar-tablas.sql');
  console.log('Tablas anteriores borradas.');
}

// Organizaciones, usuarios y 5 reportes de ejemplo
async function cargarDatosDemo() {
  fs.mkdirSync(variables.carpetaFotos, { recursive: true });
  fs.writeFileSync(path.join(variables.carpetaFotos, 'demo.png'), Buffer.from(FOTO_DEMO, 'base64'));
  const hash = await bcrypt.hash(CLAVE_DEMO, 10);

  await transaccion(async (cliente) => {
    async function nuevaOrganizacion(nombre, tipo) {
      const r = await cliente.query(
        'INSERT INTO organizacion (nombre, tipo, verificada) VALUES ($1, $2, TRUE) RETURNING id', [nombre, tipo]);
      return r.rows[0].id;
    }

    async function nuevoUsuario(nombre, correo, rol, organizacionId) {
      const r = await cliente.query(
        'INSERT INTO usuario (nombre, correo, hash_contrasena, rol, organizacion_id) VALUES ($1, $2, $3, $4, $5) RETURNING id',
        [nombre, correo, hash, rol, organizacionId]);
      return r.rows[0].id;
    }

    const alcaldia = await nuevaOrganizacion('Alcaldía de Panamá', 'ENTIDAD');
    const fundacion = await nuevaOrganizacion('Fundación Panamá Recicla', 'ORGANIZACION');
    const utp = await nuevaOrganizacion('UTP Eco', 'UNIVERSIDAD');

    const carla = await nuevoUsuario('Carla Ciudadana', 'ciudadano@ecoriz.test', 'CIUDADANO', null);
    const mario = await nuevoUsuario('Mario Vecino', 'ciudadano2@ecoriz.test', 'CIUDADANO', null);
    const elena = await nuevoUsuario('Elena Entidad', 'entidad@ecoriz.test', 'ENTIDAD', alcaldia);
    await nuevoUsuario('Oscar Organización', 'organizacion@ecoriz.test', 'ORGANIZACION', fundacion);
    await nuevoUsuario('Uma Universidad', 'universidad@ecoriz.test', 'UNIVERSIDAD', utp);

    async function nuevoReporte(usuarioId, tipo, descripcion, latitud, longitud, estado, prioridad) {
      const r = await cliente.query(
        `INSERT INTO reporte (codigo, usuario_id, tipo_residuo, descripcion, latitud, longitud, estado, prioridad)
         VALUES ('RPT-' || lpad(nextval('reporte_codigo_seq')::text, 4, '0'), $1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [usuarioId, tipo, descripcion, latitud, longitud, estado, prioridad]);
      const reporteId = r.rows[0].id;

      await cliente.query(
        `INSERT INTO evidencia (reporte_id, ruta_archivo, tipo_mime, tamano_bytes)
         VALUES ($1, 'demo.png', 'image/png', 70)`, [reporteId]);
      await cliente.query(
        `INSERT INTO historial_estado (reporte_id, responsable_id, estado_anterior, estado_nuevo, decision, observacion)
         VALUES ($1, $2, NULL, 'PENDIENTE', 'REGISTRO', 'Reporte registrado por el ciudadano')`, [reporteId, usuarioId]);

      if (estado !== 'PENDIENTE') {
        await cliente.query(
          `INSERT INTO historial_estado (reporte_id, responsable_id, estado_anterior, estado_nuevo, decision, observacion)
           VALUES ($1, $2, 'PENDIENTE', $3, 'VALIDAR', 'Validado en datos de demostración')`, [reporteId, elena, estado]);
        await cliente.query('UPDATE reporte SET version = version + 1 WHERE id = $1', [reporteId]);
      }
    }

    // Los dos primeros están a ~15 m entre sí, para ver el aviso de posible duplicado
    await nuevoReporte(carla, 'PLASTICO', 'Bolsas y botellas acumuladas junto a la quebrada', 8.98340, -79.51980, 'PENDIENTE', null);
    await nuevoReporte(mario, 'ESCOMBROS', 'Escombros de construcción en la esquina', 8.98350, -79.51990, 'PENDIENTE', null);
    await nuevoReporte(carla, 'ORGANICO', 'Basura orgánica en el lote baldío', 8.99100, -79.52500, 'PENDIENTE', null);
    await nuevoReporte(mario, 'VIDRIO', 'Vidrios rotos frente a la escuela', 8.97200, -79.53600, 'VALIDADO', 'ALTA');
    await nuevoReporte(carla, 'PAPEL_CARTON', 'Cartones amontonados detrás del mercado', 8.96500, -79.54000, 'VALIDADO', 'MEDIA');
  });

  console.log('Datos de demostración cargados.');
  console.log(`Usuarios: ciudadano@ecoriz.test, ciudadano2@ecoriz.test, entidad@ecoriz.test, organizacion@ecoriz.test, universidad@ecoriz.test · clave: ${CLAVE_DEMO}`);
}

// Las bases creadas antes no tienen la cuenta de demostración de la universidad: si falta, se agrega.
// (ON CONFLICT DO NOTHING: si ya existe, no hace nada)
async function agregarCuentaUniversidad() {
  const hash = await bcrypt.hash(CLAVE_DEMO, 10);
  await pool.query(
    `INSERT INTO usuario (nombre, correo, hash_contrasena, rol, organizacion_id)
     VALUES ('Uma Universidad', 'universidad@ecoriz.test', $1, 'UNIVERSIDAD',
             (SELECT id FROM organizacion WHERE tipo = 'UNIVERSIDAD' ORDER BY id LIMIT 1))
     ON CONFLICT (correo) DO NOTHING`,
    [hash]
  );
}

// Se llama al arrancar el servidor: si la base está vacía, la deja lista para usar.
// Si ya tiene datos, no los toca (solo agrega la cuenta de la universidad si falta).
async function prepararBaseDeDatos() {
  await esperarBaseDeDatos();
  if (await baseEstaVacia()) {
    console.log('Base de datos vacía: creando tablas y datos de demostración.');
    await crearTablas();
    await cargarDatosDemo();
  } else {
    await agregarCuentaUniversidad();
  }
}

module.exports = { crearTablas, borrarTablas, cargarDatosDemo, prepararBaseDeDatos };
