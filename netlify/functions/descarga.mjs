// Descarga del libro y de los regalos desde la página de gracias.
// Solo funciona con el código del pago (token de Flow) si Flow confirma que está pagado,
// y durante 30 días desde la compra.
import { estadoPago, ESTADO } from './lib/flow.mjs';
import { productoDeOrden } from './lib/config.mjs';
import { libroYRegalos } from './lib/archivos.mjs';

const DIAS = 30;

function pagina(titulo, texto, status = 200) {
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title>
<style>body{margin:0;background:#F6EEE2;color:#2F2F2F;font:19px/1.6 system-ui,sans-serif}main{max-width:560px;margin:0 auto;padding:48px 24px}h1{font-family:Georgia,serif;font-size:28px}a{color:#C4704F}</style></head>
<body><main><h1>${titulo}</h1><p>${texto}</p><p>Escríbenos a <a href="mailto:losquenosquedamoscontacto@gmail.com">losquenosquedamoscontacto@gmail.com</a> y te lo enviamos.</p></main></body></html>`;
  return new Response(html, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}

function fechaDe(estado) {
  const t = estado.paymentData?.date || estado.requestDate || '';
  const d = new Date(String(t).replace(' ', 'T') + (/[zZ+]/.test(t) ? '' : '-03:00'));
  return Number.isNaN(d.getTime()) ? null : d;
}

function porPartes(bytes, tam = 256 * 1024) {
  let i = 0;
  return new ReadableStream({
    pull(c) {
      if (i >= bytes.length) return c.close();
      c.enqueue(bytes.subarray(i, i + tam));
      i += tam;
    },
  });
}

export default async (req) => {
  const u = new URL(req.url);
  const token = (u.searchParams.get('t') || '').slice(0, 200);
  const que = u.searchParams.get('q') === 'regalos' ? 'regalos' : 'libro';
  if (!token) return pagina('Falta el código de tu compra', 'Este enlace está incompleto.', 400);

  let estado;
  try { estado = await estadoPago(token); } catch (e) {
    console.error('descarga: Flow no respondió', e.message);
    return pagina('No pudimos revisar tu pago', 'Intenta de nuevo en unos minutos. Igual te enviamos el libro a tu correo.', 502);
  }
  if (Number(estado.status) !== ESTADO.PAGADO) return pagina('Este pago no está confirmado', 'Si ya pagaste, espera unos minutos y vuelve a intentar.', 403);
  const fecha = fechaDe(estado);
  if (fecha && Date.now() - fecha.getTime() > DIAS * 86400000) return pagina('Este enlace ya venció', 'Los enlaces de descarga duran 30 días. Tu libro también te llegó al correo.', 410);

  const producto = productoDeOrden(estado.commerceOrder);
  try {
    const { pdf, regalos } = await libroYRegalos(producto);
    if (que === 'regalos') {
      if (!regalos) throw new Error('sin enlace de regalos');
      return new Response(null, { status: 303, headers: { location: regalos, 'cache-control': 'no-store' } });
    }
    // Por partes: Netlify corta las respuestas de más de 6 MB si van de una sola vez.
    return new Response(porPartes(pdf), {
      status: 200,
      headers: {
        'content-type': 'application/pdf',
        'content-disposition': `inline; filename="${producto.nombre}.pdf"`,
        'cache-control': 'private, no-store',
      },
    });
  } catch (e) {
    console.error('descarga: error', e.message);
    return pagina('No pudimos abrir tu libro', 'Intenta de nuevo en unos minutos. Igual te lo enviamos a tu correo.', 502);
  }
};
