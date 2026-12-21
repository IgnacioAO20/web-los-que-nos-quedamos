// Conexión con la API de Flow (https://www.flow.cl).
// Cada llamada se firma con HMAC-SHA256: se ordenan los parámetros por nombre,
// se juntan como nombre+valor y se firma con la "Secret Key" de Flow.
import { createHmac } from 'node:crypto';
import { env } from './config.mjs';

export const ESTADO = { PENDIENTE: 1, PAGADO: 2, RECHAZADO: 3, ANULADO: 4 };

export function baseFlow() {
  return env('FLOW_ENV', 'sandbox').toLowerCase().startsWith('prod')
    ? 'https://www.flow.cl/api'
    : 'https://sandbox.flow.cl/api';
}

export function firmar(params, secreto) {
  const texto = Object.keys(params)
    .filter((k) => k !== 's' && params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${k}${params[k]}`)
    .join('');
  return createHmac('sha256', secreto).update(texto).digest('hex');
}

function credenciales() {
  const apiKey = env('FLOW_API_KEY');
  const secreto = env('FLOW_SECRET_KEY');
  if (!apiKey || !secreto) throw new Error('Faltan FLOW_API_KEY o FLOW_SECRET_KEY en Netlify');
  return { apiKey, secreto };
}

function limpiar(params) {
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

async function leerRespuesta(res) {
  const texto = await res.text();
  let datos;
  try { datos = JSON.parse(texto); } catch { datos = { message: texto }; }
  if (!res.ok) {
    const err = new Error(`Flow respondió ${res.status}: ${datos.message || texto}`);
    err.flow = datos;
    throw err;
  }
  return datos;
}

/** Crea la orden de pago. Devuelve { url, token, flowOrder, urlPago }. */
export async function crearPago({ commerceOrder, subject, amount, currency = 'CLP', email, urlConfirmation, urlReturn, optional }) {
  const { apiKey, secreto } = credenciales();
  const params = limpiar({
    apiKey, commerceOrder, subject, currency, amount, email,
    paymentMethod: 9, // 9 = todos los medios de pago activos en la cuenta
    urlConfirmation, urlReturn, optional,
  });
  params.s = firmar(params, secreto);
  const res = await fetch(`${baseFlow()}/payment/create`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params).toString(),
  });
  const datos = await leerRespuesta(res);
  if (!datos.url || !datos.token) throw new Error('Flow no devolvió url/token');
  return { ...datos, urlPago: `${datos.url}?token=${encodeURIComponent(datos.token)}` };
}

/** Consulta el estado real de un pago a partir del token que manda Flow. */
export async function estadoPago(token) {
  const { apiKey, secreto } = credenciales();
  const params = { apiKey, token };
  params.s = firmar(params, secreto);
  const res = await fetch(`${baseFlow()}/payment/getStatus?${new URLSearchParams(params)}`);
  return leerRespuesta(res);
}

/** Lee el token que Flow envía por POST (formulario) o por la dirección. */
export async function leerToken(req) {
  const u = new URL(req.url);
  if (u.searchParams.get('token')) return u.searchParams.get('token');
  if (req.method === 'POST') {
    const tipo = req.headers.get('content-type') || '';
    const cuerpo = await req.text();
    if (tipo.includes('application/json')) {
      try { return JSON.parse(cuerpo).token || ''; } catch { return ''; }
    }
    return new URLSearchParams(cuerpo).get('token') || '';
  }
  return '';
}

export function leerOpcional(estado) {
  try { return JSON.parse(estado?.optional || '{}') || {}; } catch { return {}; }
}
