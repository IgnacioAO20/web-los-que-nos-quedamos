// Llama al "ayudante" de Google (Apps Script) que vive en la cuenta de Gmail
// de la marca: anota la compra en la planilla y envía el correo con el libro.
import { env } from './config.mjs';

export async function avisarGoogle(accion, datos) {
  const url = env('APPS_SCRIPT_URL');
  const secreto = env('APPS_SCRIPT_SECRET');
  if (!url || !secreto) throw new Error('Faltan APPS_SCRIPT_URL o APPS_SCRIPT_SECRET en Netlify');
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ accion, secreto, ...datos }),
    redirect: 'follow',
  });
  const texto = await res.text();
  let r;
  try { r = JSON.parse(texto); } catch { throw new Error(`Google respondió algo inesperado (${res.status}): ${texto.slice(0, 200)}`); }
  if (!r.ok) throw new Error(`Google: ${r.error || 'error desconocido'}`);
  return r;
}
