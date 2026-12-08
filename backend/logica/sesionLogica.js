// Capa de lógica: inicio de sesión (RF-10).
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const variables = require('../configuracion/variables');
const usuariosDatos = require('../datos/usuariosDatos');
const { crearError, errorDeCampos } = require('../ayudantes/errores');

// Hay dos pantallas de inicio de sesión separadas, y cada una acepta solo sus roles:
//   /login     → acceso CIUDADANO
//   /personal  → acceso PERSONAL (entidades, organizaciones, universidad, administrador)
const ROLES_POR_ACCESO = {
  CIUDADANO: ['CIUDADANO'],
  PERSONAL: ['ENTIDAD', 'ORGANIZACION', 'UNIVERSIDAD', 'ADMIN'],
};

// Revisa el correo y la contraseña. Si son correctos, devuelve un token de sesión (D-10).
async function iniciarSesion(datos) {
  const correo = datos.correo;
  const contrasena = datos.contrasena;
  const acceso = datos.acceso;

  // 1. Revisar que vengan los datos
  const errores = [];
  if (!correo || !String(correo).trim()) {
    errores.push({ campo: 'correo', motivo: 'El correo es obligatorio.' });
  }
  if (!contrasena) {
    errores.push({ campo: 'contrasena', motivo: 'La contraseña es obligatoria.' });
  }
  if (acceso !== undefined && acceso !== 'CIUDADANO' && acceso !== 'PERSONAL') {
    errores.push({ campo: 'acceso', motivo: 'El acceso debe ser CIUDADANO o PERSONAL.' });
  }
  if (errores.length > 0) throw errorDeCampos(errores);

  // 2. Buscar al usuario y comparar la contraseña con la guardada (bcrypt)
  // Siempre se responde el mismo mensaje cuando algo falla: así no se revela
  // si el correo existe ni que hay otra pantalla de acceso.
  const credencialesInvalidas = crearError(401, 'CREDENCIALES_INVALIDAS', 'Correo o contraseña incorrectos.');

  const usuario = await usuariosDatos.buscarPorCorreo(String(correo).trim());
  if (!usuario || !usuario.activo) throw credencialesInvalidas;

  const claveCorrecta = await bcrypt.compare(String(contrasena), usuario.hashContrasena);
  if (!claveCorrecta) throw credencialesInvalidas;

  // 3. La cuenta debe entrar por su propia pantalla (si no se indica acceso, se acepta cualquiera)
  if (acceso !== undefined && !ROLES_POR_ACCESO[acceso].includes(usuario.rol)) {
    throw credencialesInvalidas;
  }

  // 4. Crear el token con los datos básicos del usuario
  const perfil = { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol, organizacionId: usuario.organizacionId };
  const token = jwt.sign(perfil, variables.secretoToken, { expiresIn: variables.duracionToken });
  return { token, usuario: perfil };
}

module.exports = { ROLES_POR_ACCESO, iniciarSesion };
