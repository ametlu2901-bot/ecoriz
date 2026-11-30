require('dotenv').config();

if (!process.env.JWT_SECRET) {
  throw new Error('Falta JWT_SECRET. Copia .env.example como .env y define un valor.');
}

module.exports = {
  port: Number(process.env.PORT || 3000),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '2h',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  radioDuplicadoM: Number(process.env.RADIO_DUPLICADO_M || 100),
  // Solo en producción: carpeta con la página compilada (frontend/dist) y carpeta
  // persistente para las fotos (un volumen de Railway). En local quedan vacías.
  frontendDist: process.env.FRONTEND_DIST || '',
  uploadsDir: process.env.UPLOADS_DIR || '',
};
