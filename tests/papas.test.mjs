// Libro de papas: mismo cobro, otro precio, otro libro y vuelta a su propia web.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

Object.assign(process.env, { FLOW_API_KEY: 'K', FLOW_SECRET_KEY: 's', FLOW_ENV: 'sandbox', SITE_URL: 'https://ebook1.netlify.app', APPS_SCRIPT_URL: 'https://script.google.com/x', APPS_SCRIPT_SECRET: 'g', META_PIXEL_ID: '1', META_CAPI_TOKEN: 't' });
const F = '../netlify/functions/';
const { usarAlmacen } = await import(F + 'lib/ordenes.mjs');
const { usarAlmacenArchivos } = await import(F + 'lib/archivos.mjs');
const m = new Map(), a = new Map();
usarAlmacen({ setJSON: async (k, v) => { m.set(k, v); }, get: async (k) => m.get(k) ?? null });
usarAlmacenArchivos({ set: async (k, data, o) => { a.set(k, { data, metadata: o.metadata }); }, getWithMetadata: async (k) => a.get(k) ?? null });
const [crear, confirmar, volver, bajar] = await Promise.all(['crear-pago', 'flow-confirmacion', 'flow-retorno', 'descarga'].map(async (x) => (await import(F + x + '.mjs')).default));

const libros = { 'descarga-papas': Buffer.alloc(9e6, 'p'), descarga: Buffer.from('ebook1') };
let vistas, estado;
beforeEach(() => {
  vistas = []; estado = { status: 2, amount: 7990, currency: 'CLP', commerceOrder: 'PAPAS-1', payer: 'a@b.cl' };
  globalThis.fetch = async (url, op = {}) => {
    const u = new URL(url), r = (o) => new Response(JSON.stringify(o));
    if (u.pathname.endsWith('/payment/create')) { vistas.push(['flow', Object.fromEntries(new URLSearchParams(op.body))]); return r({ url: 'https://flow/p', token: 'T' }); }
    if (u.pathname.endsWith('/payment/getStatus')) return r(estado);
    if (u.host === 'script.google.com') { const d = JSON.parse(op.body); vistas.push(['google', d]); return r({ ok: true, nueva: true, b64: libros[d.accion]?.toString('base64') }); }
    vistas.push(['meta', JSON.parse(op.body).data[0]]); return r({});
  };
});
const post = (b, tipo = 'application/json') => new Request('https://ebook1.netlify.app/api/x', { method: 'POST', headers: { 'content-type': tipo }, body: b });
const aviso = () => post('token=T', 'application/x-www-form-urlencoded');

test('papas: cobra 7.990 con su nombre y su número de orden', async () => {
  const j = await (await crear(post(JSON.stringify({ email: 'a@b.cl', producto: 'papas', precio: 1 })), {})).json();
  const p = vistas.find((v) => v[0] === 'flow')[1];
  assert.equal(p.amount, '7990'); assert.match(p.subject, /papas/); assert.match(j.orden, /^PAPAS-/);
  assert.equal(vistas.find((v) => v[0] === 'google')[1].accion, 'intento-papas');
});
test('producto desconocido: no cobra', async () => {
  for (const producto of ['otro', 'toString']) assert.equal((await crear(post(JSON.stringify({ email: 'a@b.cl', producto })), {})).status, 400);
  assert.equal(vistas.length, 0);
});
test('papas pagado: pide el libro de papas y avisa a Meta con el libro correcto', async () => {
  assert.equal((await confirmar(aviso())).status, 200);
  assert.deepEqual(vistas.map((v) => v[1]?.accion ?? v[0]), ['compra-papas', 'meta']);
  const e = vistas[1][1];
  assert.equal(e.event_name, 'Purchase'); assert.equal(e.event_id, 'PAPAS-1'); assert.equal(e.custom_data.value, 7990);
  assert.deepEqual(e.custom_data.content_ids, ['libro-papas']); assert.match(e.event_source_url, /100formasdehacerpapas/);
});
test('orden de papas pagada con el precio del ebook 1: solo alerta', async () => {
  estado.amount = 5990; await confirmar(aviso());
  assert.deepEqual(vistas.map((v) => v[1].accion), ['alerta']);
});
test('papas: después de pagar vuelve a la web de papas', async () => {
  for (const [s, pag] of [[2, 'gracias'], [1, 'pago-pendiente'], [3, 'pago-fallido']]) {
    estado.status = s;
    assert.ok((await volver(aviso())).headers.get('location').startsWith(`https://100formasdehacerpapas.netlify.app/${pag}.html`));
  }
});
test('cada orden descarga solo su libro, aunque sea grande', async () => {
  const pedir = async () => { const r = await bajar(new Request('https://ebook1.netlify.app/api/descarga?t=T')); return [Buffer.from(await r.arrayBuffer()), r.headers.get('content-disposition')]; };
  for (let i = 0; i < 2; i++) { // la segunda vez sale de la copia guardada
    estado.commerceOrder = 'PAPAS-1'; let [b, n] = await pedir(); assert.ok(b.equals(libros['descarga-papas'])); assert.match(n, /papas/);
    estado.commerceOrder = 'LQNQ-1'; [b, n] = await pedir(); assert.ok(b.equals(libros.descarga)); assert.match(n, /quedamos/);
  }
});
