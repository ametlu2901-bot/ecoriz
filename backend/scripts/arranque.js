// Arranque en producción (Railway): si la base está vacía crea las tablas y carga los
// datos de demostración; si ya tiene datos no toca nada. Después levanta la API.
// Uso: node scripts/arranque.js   (en local se sigue usando npm run db:setup + node src/server.js)
require('dotenv').config();
const { execFileSync } = require('child_process');
const path = require('path');
const { Client } = require('pg');

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// Conexión propia y de un solo uso: el pool compartido (src/config/db) lo usa la API
// después y no se puede cerrar aquí.
async function baseVacia() {
  // La base de Railway puede tardar unos segundos en aceptar conexiones al desplegar.
  for (let intento = 1; intento <= 20; intento += 1) {
    const cliente = new Client({ connectionString: process.env.DATABASE_URL });
    try {
      await cliente.connect();
      const { rows } = await cliente.query("SELECT to_regclass('public.usuario') AS tabla");
      return !rows[0].tabla;
    } catch (err) {
      console.log(`Esperando la base de datos (${intento}/20): ${err.message}`);
      await esperar(3000);
    } finally {
      await cliente.end().catch(() => {});
    }
  }
  throw new Error('La base de datos no respondió.');
}

async function main() {
  const vacia = await baseVacia();
  if (vacia) {
    console.log('Base vacía: creando tablas y datos de demostración.');
    execFileSync(process.execPath, [path.join(__dirname, 'initDb.js')], { stdio: 'inherit' });
    execFileSync(process.execPath, [path.join(__dirname, 'seed.js')], { stdio: 'inherit' });
  } else {
    console.log('Base ya inicializada: se conservan los datos.');
  }
  require('../src/server');
}

main().catch((err) => {
  console.error('No se pudo arrancar Ecoriz:', err.message);
  process.exit(1);
});
