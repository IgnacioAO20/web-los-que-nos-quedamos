// Formulario de la guía gratis "7 señales": anota a la persona en la planilla
// (lista de interesados para correos) y le envía la guía por correo.
import { json, limpiarEmail, limpiarNombre, ipDe, urlSitio } from './lib/config.mjs';
import { avisarGoogle } from './lib/entrega.mjs';
import { enviarEventoMeta } from './lib/meta.mjs';

export default async (req, context) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Método no permitido' }, 405);
  let datos;
  try { datos = await req.json(); } catch { return json({ ok: false, error: 'Datos inválidos' }, 400); }
  if (datos.sitio) return json({ ok: true }); // campo trampa: lo llenan solo los robots

  const email = limpiarEmail(datos.email);
  const nombre = limpiarNombre(datos.nombre);
  if (!nombre) return json({ ok: false, error: 'Escribe tu nombre' }, 400);
  if (!email) return json({ ok: false, error: 'Revisa tu correo: parece que está mal escrito' }, 400);

  try {
    await avisarGoogle('guia', { nombre, email });
  } catch (e) {
    console.error('Error guía gratis:', e.message);
    return json({ ok: false, error: 'No pudimos enviarla ahora. Intenta de nuevo en un minuto.' }, 502);
  }

  await enviarEventoMeta({
    nombre: 'Lead', id: String(datos.eventId || '').slice(0, 60) || undefined, email, nombrePersona: nombre,
    ip: ipDe(req, context), ua: (req.headers.get('user-agent') || '').slice(0, 180),
    fbp: String(datos.fbp || '').slice(0, 80), fbc: String(datos.fbc || '').slice(0, 200),
    url: `${urlSitio(req)}/`,
  });
  return json({ ok: true });
};
