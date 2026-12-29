// Flow llama aquí (de servidor a servidor) cuando un pago cambia de estado.
// Solo se entrega el libro si Flow confirma que está PAGADO y que el monto es el correcto.
import { productoDeOrden, urlSitio } from './lib/config.mjs';
import { estadoPago, leerToken, leerOpcional, ESTADO } from './lib/flow.mjs';
import { avisarGoogle } from './lib/entrega.mjs';
import { enviarEventoMeta } from './lib/meta.mjs';
import { leerOrden } from './lib/ordenes.mjs';

const texto = (t, status = 200) => new Response(t, { status, headers: { 'content-type': 'text/plain' } });

export default async (req) => {
  const token = await leerToken(req);
  if (!token) return texto('falta token', 400);

  let estado;
  try { estado = await estadoPago(token); } catch (e) {
    console.error('No se pudo consultar Flow:', e.message);
    return texto('error consultando estado', 500); // Flow volverá a intentar
  }

  if (Number(estado.status) !== ESTADO.PAGADO) return texto('ok'); // pendiente, rechazado o anulado

  const producto = productoDeOrden(estado.commerceOrder);
  if (Number(estado.amount) !== producto.precio || (estado.currency && estado.currency !== producto.moneda)) {
    console.error('Monto inesperado', estado.commerceOrder, estado.amount, estado.currency);
    await avisarGoogle('alerta', { orden: estado.commerceOrder, mensaje: `Pago con monto distinto: ${estado.amount} ${estado.currency}` }).catch(() => {});
    return texto('ok');
  }

  const guardado = await leerOrden(estado.commerceOrder);
  const extra = Object.keys(guardado).length ? guardado : leerOpcional(estado); // órdenes antiguas traen los datos en Flow
  const email = String(estado.payer || '').toLowerCase();
  let r;
  try {
    r = await avisarGoogle('compra' + producto.accion, {
      orden: estado.commerceOrder,
      flowOrder: estado.flowOrder,
      nombre: extra.n || '',
      email,
      monto: Number(estado.amount),
      medio: estado.paymentData?.media || '',
    });
  } catch (e) {
    console.error('No se pudo entregar el libro:', e.message);
    return texto('error entregando', 500); // Flow volverá a intentar; Google evita correos repetidos
  }

  if (r.nueva) {
    await enviarEventoMeta({
      nombre: 'Purchase', id: estado.commerceOrder, email, nombrePersona: extra.n,
      valor: Number(estado.amount), moneda: producto.moneda,
      contenido: producto.nombre, idContenido: producto.contenidoMeta,
      ip: extra.ip, ua: extra.ua, fbp: extra.fbp, fbc: extra.fbc,
      url: `${producto.sitio || urlSitio(req)}/`,
    });
  }
  return texto('ok');
};
