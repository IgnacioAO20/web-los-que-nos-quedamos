// Datos del producto y lectura de las variables de entorno.
// Las claves NUNCA van en el código: se ponen en Netlify →
// "Project configuration" → "Environment variables".

export const PRODUCTO = {
  nombre: 'Los que nos quedamos',
  asunto: 'Libro digital "Los que nos quedamos" + 5 regalos',
  precio: 5990, // pesos chilenos (CLP)
  moneda: 'CLP',
  prefijoOrden: 'LQNQ',
};

export function env(nombre, porDefecto = '') {
  const deNetlify = typeof Netlify !== 'undefined' ? Netlify.env?.get(nombre) : undefined;
  const valor = deNetlify ?? process.env[nombre];
  return (valor ?? porDefecto).toString().trim();
}

export function urlSitio(req) {
  // SITE_URL si está configurada; si no, la dirección desde donde llegó la visita.
  const configurada = env('SITE_URL').replace(/\/+$/, '');
  if (configurada) return configurada;
  const u = new URL(req.url);
  return `${u.protocol}//${u.host}`;
}

export function json(datos, status = 200) {
  return new Response(JSON.stringify(datos), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export function redirigir(destino) {
  return new Response(null, { status: 303, headers: { location: destino, 'cache-control': 'no-store' } });
}

const EMAIL_OK = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export function limpiarEmail(valor) {
  const e = String(valor || '').trim().toLowerCase();
  return EMAIL_OK.test(e) && e.length <= 120 ? e : '';
}
export function limpiarNombre(valor) {
  return String(valor || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

export function nuevaOrden() {
  const azar = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${PRODUCTO.prefijoOrden}-${Date.now().toString(36).toUpperCase()}-${azar}`;
}

export function ipDe(req, context) {
  return context?.ip || req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || '';
}
