import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError, ETIQUETA_TIPO_RESIDUO } from '../api.js';
import MapaReportes from '../componentes/MapaReportes.jsx';
import Icono, { Encabezado } from '../componentes/Iconos.jsx';

const MAX_BYTES = 5 * 1024 * 1024;
const LADO_MAXIMO = 1600;        // píxeles del lado mayor tras optimizar
const CALIDAD_JPEG = 0.82;

/**
 * Optimiza la foto en el propio celular antes de subirla: las de la cámara pesan
 * 3–5 MB y con señal móvil la subida puede tardar más de un minuto. Reducida a
 * 1600 px en JPEG queda en unos cientos de KB y sigue viéndose nítida.
 * Si el navegador no puede procesarla, se devuelve la original sin tocar.
 */
async function optimizarFoto(archivo) {
  if (!archivo || !archivo.type.startsWith('image/')) return archivo;
  try {
    const imagen = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
    const escala = Math.min(1, LADO_MAXIMO / Math.max(imagen.width, imagen.height));
    if (escala === 1 && archivo.size <= 900 * 1024) return archivo;
    const lienzo = document.createElement('canvas');
    lienzo.width = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    if (imagen.close) imagen.close();
    const blob = await new Promise((listo) => lienzo.toBlob(listo, 'image/jpeg', CALIDAD_JPEG));
    if (!blob || blob.size >= archivo.size) return archivo;
    const nombre = archivo.name.replace(/\.[^.]+$/, '') + '.jpg';
    return new File([blob], nombre, { type: 'image/jpeg', lastModified: Date.now() });
  } catch {
    return archivo;
  }
}

/** Misma regla que el servidor (D-09: se valida en la interfaz y en el servidor). */
function validar({ posicion, descripcion, foto }) {
  const e = {};
  if (!posicion) e.ubicacion = 'Usa tu ubicación o elige un punto en el mapa.';
  if (!descripcion.trim()) e.descripcion = 'La descripción es obligatoria.';
  else if (descripcion.trim().length > 1000) e.descripcion = 'La descripción no puede superar 1000 caracteres.';
  if (!foto) e.foto = 'La evidencia fotográfica es obligatoria.';
  else if (!['image/jpeg', 'image/png'].includes(foto.type)) e.foto = 'La foto debe ser JPEG o PNG.';
  else if (foto.size > MAX_BYTES) e.foto = 'La foto no puede superar 5 MB.';
  return e;
}

export default function NuevoReporte() {
  const [posicion, setPosicion] = useState(null);
  const [avisoUbicacion, setAvisoUbicacion] = useState('');
  const [cercanos, setCercanos] = useState([]);
  const [tipoResiduo, setTipoResiduo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [foto, setFoto] = useState(null);
  const [optimizando, setOptimizando] = useState(false);
  const [errores, setErrores] = useState({});
  const [paso, setPaso] = useState('formulario'); // formulario | resumen | enviado
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState('');
  const [codigo, setCodigo] = useState('');

  // Pasos 1-2 de CU-01: pedir la ubicación al navegador; si la niega (A1), se elige en el mapa
  useEffect(() => {
    if (!navigator.geolocation) { setAvisoUbicacion('Tu navegador no ofrece ubicación. Elige el punto en el mapa.'); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => setPosicion({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setAvisoUbicacion('No pudimos usar tu ubicación. Elige el punto en el mapa.'),
      { timeout: 8000 }
    );
  }, []);

  // A3: cada vez que cambia el punto, se buscan reportes abiertos cerca
  useEffect(() => {
    if (!posicion) return;
    let activo = true;
    api.get(`/reportes/cercanos?lat=${posicion.lat}&lng=${posicion.lng}`)
      .then((r) => { if (activo) setCercanos(r.reportes); })
      .catch(() => { if (activo) setCercanos([]); });
    return () => { activo = false; };
  }, [posicion]);

  // Vista previa de la foto elegida.
  // useMemo guarda el resultado y solo lo recalcula cuando cambia la foto (o los cercanos, abajo);
  // así el mapa no se redibuja cada vez que se escribe una letra.
  const vistaFoto = useMemo(() => (foto ? URL.createObjectURL(foto) : ''), [foto]);
  useEffect(() => () => { if (vistaFoto) URL.revokeObjectURL(vistaFoto); }, [vistaFoto]);

  const marcadores = useMemo(
    () => cercanos.map((c) => ({ lat: c.latitud, lng: c.longitud, texto: `${c.codigo} · ${c.distanciaM} m` })),
    [cercanos]
  );

  function revisar(e) {
    e.preventDefault();
    const v = validar({ posicion, descripcion, foto });
    setErrores(v);
    if (Object.keys(v).length === 0) setPaso('resumen');
  }

  async function confirmar() {
    setEnviando(true); setErrorEnvio('');
    const datos = new FormData();
    datos.append('latitud', posicion.lat);
    datos.append('longitud', posicion.lng);
    datos.append('descripcion', descripcion.trim());
    if (tipoResiduo) datos.append('tipoResiduo', tipoResiduo);
    datos.append('foto', foto);
    try {
      const r = await api.post('/reportes', datos);
      setCodigo(r.codigo);
      setPaso('enviado');
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        // A2: el servidor indica el campo exacto; se vuelve al formulario con los datos conservados
        setErrores(err.porCampo);
        setPaso('formulario');
      } else {
        // E1/E2: no se muestra una confirmación falsa
        setErrorEnvio(err.message || 'No se pudo guardar el reporte. No se registró nada; intenta de nuevo.');
      }
    } finally {
      setEnviando(false);
    }
  }

  function nuevo() {
    setPaso('formulario'); setDescripcion(''); setFoto(null); setTipoResiduo(''); setErrores({}); setCodigo('');
  }

  if (paso === 'enviado') {
    return (
      <section className="tarjeta exito-envio">
        <span className="exito-check" aria-hidden="true"><Icono nombre="check" tamano={40} /></span>
        <h1>Reporte enviado</h1>
        <p>Tu código es <strong className="codigo">{codigo}</strong>. Un validador lo revisará pronto.</p>
        <p><button type="button" className="primario" onClick={nuevo}>Hacer otro reporte</button></p>
      </section>
    );
  }

  if (paso === 'resumen') {
    return (
      <section className="tarjeta">
        <Encabezado icono="documento" titulo="Revisa tu reporte" descripcion="Confirma que todo esté bien antes de enviarlo." />
        <dl className="resumen">
          <dt>Ubicación</dt><dd>{posicion.lat.toFixed(5)}, {posicion.lng.toFixed(5)}</dd>
          <dt>Tipo de residuo</dt><dd>{tipoResiduo ? ETIQUETA_TIPO_RESIDUO[tipoResiduo] : 'Sin indicar'}</dd>
          <dt>Descripción</dt><dd>{descripcion}</dd>
          <dt>Foto</dt><dd>{vistaFoto && <img src={vistaFoto} alt="" className="miniatura" />}{foto.name}</dd>
        </dl>
        {errorEnvio && <p className="error" role="alert">{errorEnvio}</p>}
        <div className="acciones">
          <button type="button" onClick={() => setPaso('formulario')} disabled={enviando}>Volver a editar</button>
          <button type="button" className="primario" onClick={confirmar} disabled={enviando}>
            {enviando ? 'Enviando…' : 'Confirmar envío'}
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="tarjeta">
      <Encabezado icono="megafono" titulo="Nuevo reporte de acumulación de residuos"
        descripcion="Marca el punto en el mapa, cuéntanos qué viste y adjunta una foto." />
      <form onSubmit={revisar} noValidate className="formulario-pasos">
        <div className="campo">
          <span className="etiqueta" id="et-ubicacion">Ubicación *</span>
          {avisoUbicacion && <p className="nota">{avisoUbicacion}</p>}
          <MapaReportes posicion={posicion} otros={marcadores} onElegir={(lat, lng) => setPosicion({ lat, lng })}
            etiqueta="Mapa para elegir la ubicación del reporte" />
          <p className="nota">{posicion ? `Punto elegido: ${posicion.lat.toFixed(5)}, ${posicion.lng.toFixed(5)}. Haz clic en el mapa para moverlo.` : 'Haz clic en el mapa para elegir el punto.'}</p>
          {errores.ubicacion && <p className="error" role="alert">{errores.ubicacion}</p>}
        </div>

        {cercanos.length > 0 && (
          <div className="aviso" role="status">
            <strong>Ya hay {cercanos.length === 1 ? 'un reporte abierto' : `${cercanos.length} reportes abiertos`} cerca de este punto.</strong>
            <ul>
              {cercanos.map((c) => (
                <li key={c.id}>{c.codigo} a {c.distanciaM} m — <Link to={`/reportes/${c.id}`} target="_blank">Ver ese reporte</Link></li>
              ))}
            </ul>
            <span className="nota">Si se trata de otra acumulación, continúa con tu reporte.</span>
          </div>
        )}

        <div className="campo">
          <label htmlFor="tipo">Tipo de residuo (opcional)</label>
          <select id="tipo" value={tipoResiduo} onChange={(e) => setTipoResiduo(e.target.value)}>
            <option value="">Seleccionar categoría</option>
            {Object.entries(ETIQUETA_TIPO_RESIDUO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>

        <div className="campo">
          <label htmlFor="descripcion">Descripción *</label>
          <textarea id="descripcion" rows={3} value={descripcion} onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Describe la situación observada" aria-invalid={!!errores.descripcion} />
          <span className={`contador ${descripcion.trim().length > 1000 ? 'contador-excedido' : ''}`}>{descripcion.trim().length} / 1000</span>
          {errores.descripcion && <p className="error" role="alert">{errores.descripcion}</p>}
        </div>

        <div className="campo">
          <label htmlFor="foto">Evidencia fotográfica * (JPEG o PNG; se optimiza sola para subir rápido)</label>
          <input id="foto" type="file" accept="image/jpeg,image/png"
            onChange={async (e) => {
              const elegido = e.target.files[0] || null;
              if (!elegido) { setFoto(null); return; }
              setOptimizando(true);
              setFoto(await optimizarFoto(elegido));
              setOptimizando(false);
            }}
            aria-invalid={!!errores.foto} />
          {optimizando && <p className="nota" role="status">Optimizando la foto…</p>}
          {vistaFoto && (
            <span className="vista-foto">
              <img src={vistaFoto} alt="Vista previa de la foto elegida" />
              <span>{foto.name}<span className="nota">{(foto.size / 1024 / 1024).toFixed(2)} MB</span></span>
            </span>
          )}
          {errores.foto && <p className="error" role="alert">{errores.foto}</p>}
        </div>

        <div className="acciones">
          <button type="submit" className="primario" disabled={optimizando}>Revisar y enviar <Icono nombre="flecha" tamano={16} /></button>
        </div>
        <p className="nota">* Campo obligatorio</p>
      </form>
    </section>
  );
}
