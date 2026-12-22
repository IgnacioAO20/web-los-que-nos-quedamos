// Después de pagar, Flow devuelve a la compradora aquí.
// Revisamos el estado real del pago y la mandamos a la página que corresponde.
import { PRODUCTO, redirigir } from './lib/config.mjs';
import { estadoPago, leerToken, ESTADO } from './lib/flow.mjs';

export default async (req) => {
  const token = await leerToken(req);
  if (!token) return redirigir('/pago-fallido.html');
  try {
    const estado = await estadoPago(token);
    const s = Number(estado.status);
    const orden = encodeURIComponent(estado.commerceOrder || '');
    if (s === ESTADO.PAGADO) return redirigir(`/gracias.html?o=${orden}&v=${PRODUCTO.precio}&t=${encodeURIComponent(token)}`);
    if (s === ESTADO.PENDIENTE) return redirigir(`/pago-pendiente.html?o=${orden}`);
    return redirigir('/pago-fallido.html');
  } catch (e) {
    console.error('Error en retorno:', e.message);
    return redirigir('/pago-pendiente.html');
  }
};
