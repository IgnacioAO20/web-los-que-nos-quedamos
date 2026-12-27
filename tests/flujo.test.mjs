// Pruebas del flujo completo simulando Flow, Google (Apps Script) y Meta.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';

process.env.FLOW_API_KEY = 'APIKEY-PRUEBA';
process.env.FLOW_SECRET_KEY = 'secreto-prueba';
process.env.FLOW_ENV = 'sandbox';
process.env.SITE_URL = 'https://ejemplo.netlify.app';
process.env.APPS_SCRIPT_URL = 'https://script.google.com/macros/s/X/exec';
process.env.APPS_SCRIPT_SECRET = 'clave-google';
process.env.META_PIXEL_ID = '123';
process.env.META_CAPI_TOKEN = 'tok';

const { firmar } = await import('../netlify/functions/lib/flow.mjs');
const { usarAlmacen } = await import('../netlify/functions/lib/ordenes.mjs');
const { usarAlmacenArchivos } = await import('../netlify/functions/lib/archivos.mjs');
const archivos = new Map();
usarAlmacenArchivos({
  set: async (k, v, o) => { archivos.set(k, { data: v, metadata: o?.metadata }); },
  getWithMetadata: async (k) => archivos.get(k) ?? null,
});
const memoria = new Map();
usarAlmacen({ setJSON: async (k, v) => { memoria.set(k, v); }, get: async (k) => memoria.get(k) ?? null });
const crearPago = (await import('../netlify/functions/crear-pago.mjs')).default;
const confirmacion = (await import('../netlify/functions/flow-confirmacion.mjs')).default;
const retorno = (await import('../netlify/functions/flow-retorno.mjs')).default;
const guia = (await import('../netlify/functions/guia-gratis.mjs')).default;
const descarga = (await import('../netlify/functions/descarga.mjs')).default;

let llamadas, estadoFlow, respuestaGoogle;
const firmaOk = (params) => params.s === firmar(params, 'secreto-prueba');

beforeEach(() => {
  llamadas = [];
  estadoFlow = { status: 2, amount: 5990, currency: 'CLP', commerceOrder: 'LQNQ-1', flowOrder: 99, payer: 'Ana@Gmail.com', optional: JSON.stringify({ n: 'Ana Pérez', fbp: 'fb.1.1.1', ip: '1.2.3.4', ua: 'UA' }), paymentData: { media: 'Webpay' } };
  respuestaGoogle = { ok: true, nueva: true };
  globalThis.fetch = async (url, op = {}) => {
    const u = new URL(url);
    if (u.host === 'sandbox.flow.cl' && u.pathname === '/api/payment/create') {
      const p = Object.fromEntries(new URLSearchParams(op.body));
      llamadas.push({ a: 'flow-create', p, firmaOk: firmaOk(p) });
      return new Response(JSON.stringify({ url: 'https://sandbox.flow.cl/app/web/pay.php', token: 'TOK123', flowOrder: 1 }), { status: 200 });
    }
    if (u.host === 'sandbox.flow.cl' && u.pathname === '/api/payment/getStatus') {
      const p = Object.fromEntries(u.searchParams);
      llamadas.push({ a: 'flow-status', p, firmaOk: firmaOk(p) });
      return new Response(JSON.stringify(estadoFlow), { status: 200 });
    }
    if (u.host === 'script.google.com') {
      const d = JSON.parse(op.body);
      llamadas.push({ a: 'google', d });
      if (d.accion === 'descarga') return new Response(JSON.stringify({ ok: true, b64: Buffer.from('%PDF-libro').toString('base64'), regalos: 'https://drive.google.com/regalos' }), { status: 200 });
      return new Response(JSON.stringify(respuestaGoogle), { status: 200 });
    }
    if (u.host === 'graph.facebook.com') {
      llamadas.push({ a: 'meta', d: JSON.parse(op.body), path: u.pathname });
      return new Response('{"events_received":1}', { status: 200 });
    }
    throw new Error('fetch inesperado ' + url);
  };
});

const post = (ruta, cuerpo, tipo = 'application/json') => new Request('https://ejemplo.netlify.app' + ruta, { method: 'POST', headers: { 'content-type': tipo }, body: cuerpo });

test('firma igual a la de Flow (parámetros ordenados por nombre)', () => {
  const p = { token: 'abc', apiKey: 'K' };
  assert.equal(firmar(p, 's'), createHmac('sha256', 's').update('apiKeyKtokenabc').digest('hex'));
});

test('crear pago: firma válida, datos correctos y anota el intento', async () => {
  const r = await crearPago(post('/api/crear-pago', JSON.stringify({ nombre: ' Ana  Pérez ', email: 'ANA@gmail.com', fbp: 'fb.1.x' })), { ip: '9.9.9.9' });
  const j = await r.json();
  assert.equal(r.status, 200);
  assert.equal(j.url, 'https://sandbox.flow.cl/app/web/pay.php?token=TOK123');
  const c = llamadas.find((l) => l.a === 'flow-create');
  assert.ok(c.firmaOk);
  assert.equal(c.p.amount, '5990');
  assert.equal(c.p.email, 'ana@gmail.com');
  assert.equal(c.p.urlConfirmation, 'https://ejemplo.netlify.app/api/flow-confirmacion');
  assert.equal(c.p.urlReturn, 'https://ejemplo.netlify.app/api/flow-retorno');
  assert.equal(c.p.optional, undefined, 'Flow no debe recibir datos que muestra en pantalla');
  const guardado = memoria.get(JSON.parse(JSON.stringify(j)).orden);
  assert.equal(guardado.n, 'Ana Pérez');
  assert.equal(guardado.ip, '9.9.9.9');
  const g = llamadas.find((l) => l.a === 'google');
  assert.equal(g.d.accion, 'intento');
  assert.equal(g.d.secreto, 'clave-google');
});

test('confirmación: usa el nombre guardado de la orden (sin optional en Flow)', async () => {
  memoria.set('LQNQ-2', { n: 'Rosa Díaz', ip: '5.5.5.5', ua: 'UA2', fbp: '', fbc: '' });
  estadoFlow = { ...estadoFlow, commerceOrder: 'LQNQ-2', optional: undefined };
  const r = await confirmacion(post('/api/flow-confirmacion', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(r.status, 200);
  const g = llamadas.find((l) => l.a === 'google');
  assert.equal(g.d.nombre, 'Rosa Díaz');
  const ev = llamadas.find((l) => l.a === 'meta').d.data[0];
  assert.equal(ev.user_data.client_ip_address, '5.5.5.5');
});

test('crear pago: correo mal escrito se rechaza sin llamar a Flow', async () => {
  const r = await crearPago(post('/api/crear-pago', JSON.stringify({ nombre: 'Ana', email: 'ana@gmail' })));
  assert.equal(r.status, 400);
  assert.equal(llamadas.length, 0);
});

test('crear pago: solo con el correo, sin nombre', async () => {
  const r = await crearPago(post('/api/crear-pago', JSON.stringify({ email: 'rosa@gmail.com' })));
  assert.equal(r.status, 200);
  assert.ok((await r.json()).url);
});

test('crear pago: si Google falla igual se abre el pago', async () => {
  respuestaGoogle = { ok: false, error: 'x' };
  const r = await crearPago(post('/api/crear-pago', JSON.stringify({ nombre: 'Ana', email: 'ana@gmail.com' })));
  assert.equal(r.status, 200);
});

test('confirmación pagada: entrega el libro y avisa a Meta una vez', async () => {
  const r = await confirmacion(post('/api/flow-confirmacion', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(r.status, 200);
  assert.ok(llamadas.find((l) => l.a === 'flow-status').firmaOk);
  const g = llamadas.find((l) => l.a === 'google');
  assert.deepEqual([g.d.accion, g.d.orden, g.d.nombre, g.d.email, g.d.monto], ['compra', 'LQNQ-1', 'Ana Pérez', 'ana@gmail.com', 5990]);
  const m = llamadas.filter((l) => l.a === 'meta');
  assert.equal(m.length, 1);
  const ev = m[0].d.data[0];
  assert.equal(ev.event_name, 'Purchase');
  assert.equal(ev.event_id, 'LQNQ-1');
  assert.equal(ev.custom_data.value, 5990);
  assert.equal(ev.user_data.client_ip_address, '1.2.3.4');
  assert.match(ev.user_data.em[0], /^[a-f0-9]{64}$/);
});

test('confirmación repetida: no vuelve a avisar a Meta', async () => {
  respuestaGoogle = { ok: true, nueva: false };
  await confirmacion(post('/api/flow-confirmacion', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(llamadas.filter((l) => l.a === 'meta').length, 0);
});

test('confirmación con monto distinto: no entrega', async () => {
  estadoFlow.amount = 10;
  await confirmacion(post('/api/flow-confirmacion', 'token=TOK123', 'application/x-www-form-urlencoded'));
  const g = llamadas.filter((l) => l.a === 'google');
  assert.equal(g.length, 1);
  assert.equal(g[0].d.accion, 'alerta');
});

test('confirmación rechazada: no hace nada', async () => {
  estadoFlow.status = 3;
  const r = await confirmacion(post('/api/flow-confirmacion', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(r.status, 200);
  assert.equal(llamadas.filter((l) => l.a !== 'flow-status').length, 0);
});

test('confirmación: si Google falla responde 500 para que Flow reintente', async () => {
  respuestaGoogle = { ok: false, error: 'cuota' };
  const r = await confirmacion(post('/api/flow-confirmacion', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(r.status, 500);
});

test('retorno: pagado → gracias, pendiente → pendiente, rechazado → fallido', async () => {
  let r = await retorno(post('/api/flow-retorno', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), '/gracias.html?o=LQNQ-1&v=5990&t=TOK123');
  estadoFlow.status = 1;
  r = await retorno(post('/api/flow-retorno', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(r.headers.get('location'), '/pago-pendiente.html?o=LQNQ-1');
  estadoFlow.status = 4;
  r = await retorno(post('/api/flow-retorno', 'token=TOK123', 'application/x-www-form-urlencoded'));
  assert.equal(r.headers.get('location'), '/pago-fallido.html');
});

test('guía gratis: anota, envía y avisa Lead a Meta', async () => {
  const r = await guia(post('/api/guia-gratis', JSON.stringify({ nombre: 'Rosa', email: 'rosa@hotmail.com', eventId: 'lead-1' })));
  assert.equal(r.status, 200);
  assert.equal(llamadas.find((l) => l.a === 'google').d.accion, 'guia');
  const m = llamadas.find((l) => l.a === 'meta');
  assert.equal(m.d.data[0].event_name, 'Lead');
  assert.equal(m.d.data[0].event_id, 'lead-1');
});

test('guía gratis: robots (campo trampa) se ignoran', async () => {
  const r = await guia(post('/api/guia-gratis', JSON.stringify({ nombre: 'x', email: 'x@x.com', sitio: 'spam' })));
  assert.equal(r.status, 200);
  assert.equal(llamadas.length, 0);
});

const get = (ruta) => new Request('https://ejemplo.netlify.app' + ruta);

test('descarga: pagado entrega el PDF y guarda copia; la segunda vez no llama a Google', async () => {
  archivos.clear();
  estadoFlow.paymentData = { media: 'Webpay', date: new Date().toISOString() };
  let r = await descarga(get('/api/descarga?t=TOK123&q=libro'));
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('content-type'), 'application/pdf');
  assert.equal(Buffer.from(await r.arrayBuffer()).toString(), '%PDF-libro');
  assert.ok(archivos.get('libro').data instanceof ArrayBuffer);
  assert.equal(llamadas.filter((l) => l.a === 'google').length, 1);
  r = await descarga(get('/api/descarga?t=TOK123&q=regalos'));
  assert.equal(r.status, 303);
  assert.equal(r.headers.get('location'), 'https://drive.google.com/regalos');
  assert.equal(llamadas.filter((l) => l.a === 'google').length, 1, 'usa la copia guardada');
});

test('descarga: sin pagar, sin código o vencido no entrega nada', async () => {
  let r = await descarga(get('/api/descarga?q=libro'));
  assert.equal(r.status, 400);
  estadoFlow.status = 1;
  r = await descarga(get('/api/descarga?t=TOK123&q=libro'));
  assert.equal(r.status, 403);
  estadoFlow.status = 2;
  estadoFlow.paymentData = { date: '2026-01-01 10:00:00' };
  r = await descarga(get('/api/descarga?t=TOK123&q=libro'));
  assert.equal(r.status, 410);
  assert.equal(llamadas.filter((l) => l.a === 'google').length, 0);
});
