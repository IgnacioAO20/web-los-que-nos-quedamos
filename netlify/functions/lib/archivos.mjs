// Copia del libro guardada en Netlify Blobs, para no pedírsela a Google en cada descarga.
// Se renueva cada 12 horas: si cambias el PDF en Drive, la web lo toma sola.
import { getStore } from '@netlify/blobs';
import { avisarGoogle } from './entrega.mjs';
import { PRODUCTO } from './config.mjs';

const VIGENCIA = 12 * 60 * 60 * 1000;
let almacen = null;
export function usarAlmacenArchivos(otro) { almacen = otro; } // solo para pruebas
function store() { if (!almacen) almacen = getStore({ name: 'archivos', consistency: 'strong' }); return almacen; }

/** Devuelve { pdf: Uint8Array, regalos: string } con el libro y el enlace de los regalos. */
export async function libroYRegalos(producto = PRODUCTO) {
  const llave = 'libro' + producto.accion;
  try {
    const guardado = await store().getWithMetadata(llave, { type: 'arrayBuffer' });
    if (guardado && Date.now() - Number(guardado.metadata?.fecha || 0) < VIGENCIA) {
      return { pdf: new Uint8Array(guardado.data), regalos: guardado.metadata.regalos || '' };
    }
  } catch (e) { console.warn('No se pudo leer la copia del libro:', e.message); }

  const r = await avisarGoogle('descarga' + producto.accion, {});
  if (!r.b64) throw new Error('Google no devolvió el libro');
  const pdf = new Uint8Array(Buffer.from(r.b64, 'base64'));
  try {
    await store().set(llave, pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength), { metadata: { fecha: Date.now(), regalos: r.regalos || '' } });
  } catch (e) { console.warn('No se pudo guardar la copia del libro:', e.message); }
  return { pdf, regalos: r.regalos || '' };
}
