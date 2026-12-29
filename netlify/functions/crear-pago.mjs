// La compradora tocó "Ir a pagar": se crea la orden en Flow y se le manda la
// dirección de la página de pago. También se anota el intento en la planilla
// (sirve para escribirle después a quien no terminó de pagar).
import { productoPorId, json, urlSitio, limpiarEmail, limpiarNombre, nuevaOrden, ipDe } from './lib/config.mjs';
import { crearPago } from './lib/flow.mjs';
import { avisarGoogle } from './lib/entrega.mjs';
import { guardarOrden } from './lib/ordenes.mjs';

const conLimite = (promesa, ms) => Promise.race([promesa, new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), ms))]);

export default async (req, context) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método no permitido' }, 405);
  let datos;
  try { datos = await req.json(); } catch { return json({ ok: false, error: 'Datos inválidos' }, 400); }

  const producto = productoPorId(datos.producto);
  if (!producto) return json({ ok: false, error: 'Producto desconocido' }, 400);
  const email = limpiarEmail(datos.email);
  const nombre = limpiarNombre(datos.nombre);
  // El nombre es opcional: la web pide solo el correo (menos datos, más compras).
  if (!email) return json({ ok: false, error: 'Revisa tu correo: parece que está mal escrito' }, 400);

  const sitio = urlSitio(req);
  const orden = nuevaOrden(producto);
  const ua = (req.headers.get('user-agent') || '').slice(0, 180);
  // La web de papas llega a través de otra web: ahí la IP no es la de quien compra, así que no se manda.
  const ip = producto.sitio ? '' : ipDe(req, context);
  const fbp = String(datos.fbp || '').slice(0, 80);
  const fbc = String(datos.fbc || '').slice(0, 200);

  // Primero se guardan nombre y datos para Meta (Flow no debe mostrarlos).
  await conLimite(guardarOrden(orden, { n: nombre, fbp, fbc, ip, ua }), 2500).catch(() => {});

  const pago = crearPago({
    commerceOrder: orden,
    subject: producto.asunto,
    amount: producto.precio,
    currency: producto.moneda,
    email,
    urlConfirmation: `${sitio}/api/flow-confirmacion`,
    urlReturn: `${sitio}/api/flow-retorno`,
  });
  const registro = conLimite(avisarGoogle('intento' + producto.accion, { orden, nombre, email, monto: producto.precio }), 3500);

  const [rPago, rRegistro] = await Promise.allSettled([pago, registro]);
  if (rRegistro.status === 'rejected') console.warn('No se pudo anotar el intento:', rRegistro.reason?.message);
  if (rPago.status === 'rejected') {
    console.error('Error al crear pago en Flow:', rPago.reason?.message);
    return json({ ok: false, error: 'No pudimos abrir el pago. Intenta de nuevo en un minuto.' }, 502);
  }
  return json({ ok: true, url: rPago.value.urlPago, orden });
};
