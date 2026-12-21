// Guarda los datos de cada orden (nombre y datos para Meta) en Netlify Blobs.
// Antes iban en el campo "optional" de Flow, pero Flow los muestra en la
// página de pago, así que ahora se quedan aquí, invisibles para la compradora.
import { getStore } from '@netlify/blobs';

let almacen = null;
export function usarAlmacen(otro) { almacen = otro; } // solo para pruebas

function store() {
  if (!almacen) almacen = getStore({ name: 'ordenes', consistency: 'strong' });
  return almacen;
}

export async function guardarOrden(orden, datos) {
  try { await store().setJSON(orden, { ...datos, creada: Date.now() }); return true; }
  catch (e) { console.warn('No se pudo guardar la orden', orden, e.message); return false; }
}

export async function leerOrden(orden) {
  try { return (await store().get(orden, { type: 'json' })) || {}; }
  catch (e) { console.warn('No se pudo leer la orden', orden, e.message); return {}; }
}
