// Aviso de eventos a Meta desde el servidor (API de Conversiones).
// Se usa junto al píxel del navegador: los dos mandan el mismo event_id
// y Meta cuenta la compra una sola vez, aunque el navegador bloquee el píxel.
import { createHash } from 'node:crypto';
import { env } from './config.mjs';

const h = (v) => (v ? createHash('sha256').update(String(v).trim().toLowerCase()).digest('hex') : undefined);

export function metaActivo() {
  return Boolean(env('META_PIXEL_ID') && env('META_CAPI_TOKEN'));
}

/**
 * evento: { nombre: 'Purchase'|'Lead', id, email, nombrePersona, valor, moneda, ip, ua, fbp, fbc, url }
 * Nunca lanza error: si Meta falla, la venta sigue su curso.
 */
export async function enviarEventoMeta(evento) {
  if (!metaActivo()) return { omitido: true };
  const pixel = env('META_PIXEL_ID');
  const version = env('META_API_VERSION', 'v23.0');
  const primerNombre = (evento.nombrePersona || '').split(' ')[0];
  const datos = {
    data: [{
      event_name: evento.nombre,
      event_time: Math.floor(Date.now() / 1000),
      event_id: evento.id,
      action_source: 'website',
      event_source_url: evento.url,
      user_data: Object.fromEntries(Object.entries({
        em: evento.email ? [h(evento.email)] : undefined,
        external_id: evento.email ? [h(evento.email)] : undefined,
        fn: primerNombre ? [h(primerNombre)] : undefined,
        country: [h('cl')],
        client_ip_address: evento.ip || undefined,
        client_user_agent: evento.ua || undefined,
        fbp: evento.fbp || undefined,
        fbc: evento.fbc || undefined,
      }).filter(([, v]) => v !== undefined)),
      custom_data: evento.valor ? { value: evento.valor, currency: evento.moneda || 'CLP', content_name: evento.contenido || 'Los que nos quedamos', content_type: 'product', content_ids: [evento.idContenido || 'libro-lqnq'] } : undefined,
    }],
  };
  const codigoPrueba = env('META_TEST_CODE');
  if (codigoPrueba) datos.test_event_code = codigoPrueba;
  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${pixel}/events?access_token=${encodeURIComponent(env('META_CAPI_TOKEN'))}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(datos),
    });
    const r = await res.json().catch(() => ({}));
    if (!res.ok) console.error('Meta CAPI error', res.status, JSON.stringify(r));
    return r;
  } catch (e) {
    console.error('Meta CAPI fallo', e.message);
    return { error: e.message };
  }
}
