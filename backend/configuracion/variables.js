// Configuración de Ecoriz.
// Los valores salen del archivo .env (en la computadora) o de las variables de Railway (en internet).
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

if (!process.env.JWT_SECRET) {
  throw new Error('Falta JWT_SECRET. Copia .env.example como .env y escribe un valor.');
}

const variables = {
  // Puerto donde escucha la API
  puerto: Number(process.env.PORT || 3000),

  // Dirección de la base de datos PostgreSQL
  urlBaseDeDatos: process.env.DATABASE_URL,

  // Clave secreta para firmar los tokens de sesión y cuánto dura cada sesión
  secretoToken: process.env.JWT_SECRET,
  duracionToken: process.env.JWT_EXPIRES_IN || '2h',

  // Página que puede llamar a la API cuando corre aparte (Vite en desarrollo)
  origenPermitido: process.env.CORS_ORIGIN || 'http://localhost:5173',

  // Distancia (en metros) para avisar de un posible reporte duplicado (D-08)
  radioDuplicadoMetros: Number(process.env.RADIO_DUPLICADO_M || 100),

  // Solo en Railway: carpeta con la página de React ya compilada
  carpetaPagina: process.env.FRONTEND_DIST || '',

  // Carpeta donde se guardan las fotos de los reportes
  carpetaFotos: process.env.UPLOADS_DIR || path.join(__dirname, '..', 'fotos-subidas'),
};

module.exports = variables;
