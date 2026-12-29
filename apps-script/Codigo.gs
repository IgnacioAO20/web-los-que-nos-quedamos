/**
 * AYUDANTE DE "LOS QUE NOS QUEDAMOS"
 * Vive dentro de la planilla de Google de la marca (cuenta losquenosquedamoscontacto@gmail.com).
 * Hace 3 cosas cuando la web le avisa:
 *   1) Anota cada compra, cada intento de compra y cada persona que pide la guía gratis.
 *   2) Envía el correo con el libro (PDF adjunto) y el enlace a los 5 regalos.
 *   3) Envía la guía gratis "7 señales".
 *
 * SOLO TIENES QUE CAMBIAR LO QUE ESTÁ EN "CONFIG" (las 6 líneas de abajo).
 */
const CONFIG = {
  SECRETO: 'PEGA_AQUI_LA_CLAVE_SECRETA',          // la misma que pongas en Netlify como APPS_SCRIPT_SECRET
  ID_PDF_LIBRO: 'PEGA_AQUI_EL_ID_DEL_PDF_DEL_LIBRO', // de Google Drive (ver la guía)
  ID_PDF_GUIA: 'PEGA_AQUI_EL_ID_DEL_PDF_GRATIS',     // de Google Drive
  ENLACE_REGALOS: 'PEGA_AQUI_EL_ENLACE_DE_LA_CARPETA_DE_REGALOS',
  NOMBRE_REMITENTE: 'Los que nos quedamos',
  ID_CARPETA_PAPAS: 'PEGA_AQUI_EL_ID_DE_LA_CARPETA_DE_PAPAS', // carpeta de Drive con el libro de papas y sus 3 regalos
};

const HOJAS = {
  Compras: ['Fecha', 'Orden', 'Nombre', 'Correo', 'Monto', 'Medio de pago', 'N° Flow', 'Correo enviado'],
  Intentos: ['Fecha', 'Orden', 'Nombre', 'Correo', 'Monto', '¿Pagó?'],
  Interesados: ['Fecha', 'Nombre', 'Correo', 'Origen'],
  Alertas: ['Fecha', 'Orden', 'Mensaje'],
};

function doPost(e) {
  let datos;
  try { datos = JSON.parse(e.postData.contents); } catch (err) { return responder({ ok: false, error: 'json' }); }
  if (!datos || datos.secreto !== CONFIG.SECRETO) return responder({ ok: false, error: 'clave incorrecta' });

  // El libro de papas llega con las mismas acciones terminadas en "-papas"
  const papas = /-papas$/.test(datos.accion || '');
  if (papas) datos.accion = datos.accion.replace(/-papas$/, '');

  // Descarga desde la página de gracias (no escribe en la planilla, no necesita candado)
  if (datos.accion === 'descarga') {
    const pdf = (papas ? archivosPapas()[0] : DriveApp.getFileById(CONFIG.ID_PDF_LIBRO).getBlob()).getBytes();
    return responder({ ok: true, b64: Utilities.base64Encode(pdf), regalos: papas ? '' : CONFIG.ENLACE_REGALOS });
  }

  const candado = LockService.getScriptLock();
  candado.waitLock(20000);
  try {
    if (datos.accion === 'compra') return responder(registrarCompra(datos, papas));
    if (datos.accion === 'intento') return responder(registrarIntento(datos));
    if (datos.accion === 'guia') return responder(enviarGuia(datos));
    if (datos.accion === 'alerta') { hoja('Alertas').appendRow([new Date(), datos.orden || '', datos.mensaje || '']); return responder({ ok: true }); }
    return responder({ ok: false, error: 'acción desconocida' });
  } catch (err) {
    hoja('Alertas').appendRow([new Date(), datos.orden || '', 'Error: ' + err.message]);
    return responder({ ok: false, error: err.message });
  } finally {
    candado.releaseLock();
  }
}

function doGet() {
  return responder({ ok: true, mensaje: 'El ayudante está funcionando.' });
}

// ---------- Compras ----------
function registrarCompra(d, papas) {
  const h = hoja('Compras');
  const fila = buscarFila(h, 2, d.orden);
  if (fila && h.getRange(fila, 8).getValue() === 'Sí') return { ok: true, nueva: false };

  const filaFinal = fila || (h.appendRow([new Date(), d.orden, d.nombre, d.email, d.monto, d.medio || '', d.flowOrder || '', 'Enviando…']), h.getLastRow());
  marcarIntentoPagado(d.orden);

  if (MailApp.getRemainingDailyQuota() < 1) {
    h.getRange(filaFinal, 8).setValue('NO (sin cupo de correos hoy, envíalo a mano)');
    throw new Error('Sin cupo diario de correos');
  }
  if (papas) {
    enviarPapas(d.email, d);
    h.getRange(filaFinal, 8).setValue('Sí');
    return { ok: true, nueva: true };
  }
  const libro = DriveApp.getFileById(CONFIG.ID_PDF_LIBRO).getBlob().setName('Los que nos quedamos.pdf');
  GmailApp.sendEmail(d.email, 'Tu libro "Los que nos quedamos" ya está aquí', textoPlanoCompra(d), {
    name: CONFIG.NOMBRE_REMITENTE,
    htmlBody: correoCompra(d),
    attachments: [libro],
  });
  h.getRange(filaFinal, 8).setValue('Sí');
  return { ok: true, nueva: true }; // primera vez que se entrega: se avisa a Meta
}

function registrarIntento(d) {
  hoja('Intentos').appendRow([new Date(), d.orden, d.nombre, d.email, d.monto, 'No']);
  return { ok: true };
}

function marcarIntentoPagado(orden) {
  const h = hoja('Intentos');
  const fila = buscarFila(h, 2, orden);
  if (fila) h.getRange(fila, 6).setValue('Sí');
}

// ---------- Guía gratis ----------
function enviarGuia(d) {
  const h = hoja('Interesados');
  const yaEsta = buscarFila(h, 3, d.email);
  if (!yaEsta) h.appendRow([new Date(), d.nombre, d.email, 'Guía 7 señales']);
  if (MailApp.getRemainingDailyQuota() < 1) throw new Error('Sin cupo diario de correos');
  const guia = DriveApp.getFileById(CONFIG.ID_PDF_GUIA).getBlob().setName('7 señales de que estás agotada de cuidar.pdf');
  GmailApp.sendEmail(d.email, 'Tu guía gratis: 7 señales de que estás agotada de cuidar', textoPlanoGuia(d), {
    name: CONFIG.NOMBRE_REMITENTE,
    htmlBody: correoGuia(d),
    attachments: [guia],
  });
  return { ok: true };
}

// ---------- Correos ----------
function primerNombre(n) { return String(n || '').trim().split(' ')[0] || ''; }
function esc(t) { return String(t || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

function marco(contenido) {
  return '<div style="background:#F6EEE2;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#2F2F2F">' +
    '<div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:10px;padding:28px 24px;font-size:18px;line-height:1.6">' +
    contenido +
    '<p style="margin-top:28px;color:#625950;font-size:15px">Con cariño,<br><b>Los que nos quedamos</b><br>Instagram, TikTok y Facebook: @losquenosquedamos.cuidar</p>' +
    '<p style="color:#9a8f84;font-size:13px">Si sientes que ya no puedes más, busca ayuda hoy. En Chile, la línea de prevención del suicidio es *4141.</p>' +
    '</div></div>';
}

function boton(texto, enlace) {
  return '<p style="text-align:center;margin:26px 0"><a href="' + enlace + '" style="background:#C4704F;color:#ffffff;text-decoration:none;font-weight:bold;font-size:20px;padding:16px 26px;border-radius:8px;display:inline-block">' + texto + '</a></p>';
}

function correoCompra(d) {
  const n = esc(primerNombre(d.nombre));
  return marco(
    '<h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 12px">Hola' + (n ? ', ' + n : '') + '</h1>' +
    '<p>Gracias por tu compra. Aquí está tu libro <b>"Los que nos quedamos"</b>.</p>' +
    '<p><b>1. Tu libro:</b> va <b>adjunto en este correo</b> (es el archivo PDF que aparece abajo). Tócalo para abrirlo. En el celular se abre solo; si te pregunta con qué abrirlo, elige "Drive" o "Lector de PDF".</p>' +
    '<p><b>2. Tus 5 regalos:</b> toca el botón para verlos. Puedes guardar cada imagen en tu celular.</p>' +
    boton('Ver mis 5 regalos', CONFIG.ENLACE_REGALOS) +
    '<p>Guarda este correo para volver a abrir el libro cuando quieras.</p>' +
    '<p>¿Tienes algún problema? Solo responde este correo y te ayudamos.</p>' +
    '<p style="color:#625950;font-size:15px">N° de compra: ' + esc(d.orden) + '</p>'
  );
}

function textoPlanoCompra(d) {
  return 'Hola ' + primerNombre(d.nombre) + ',\n\nGracias por tu compra. Tu libro "Los que nos quedamos" va adjunto en este correo (archivo PDF).\n\n' +
    'Tus 5 regalos: ' + CONFIG.ENLACE_REGALOS + '\n\nSi tienes algún problema, responde este correo.\n\nN° de compra: ' + d.orden + '\n\nLos que nos quedamos';
}

function correoGuia(d) {
  const n = esc(primerNombre(d.nombre));
  return marco(
    '<h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 12px">Hola' + (n ? ', ' + n : '') + '</h1>' +
    '<p>Aquí está tu guía gratis <b>"7 señales de que estás agotada de cuidar"</b>. Va <b>adjunta en este correo</b> (el archivo PDF de abajo). Se lee en 10 minutos.</p>' +
    '<p>Léela con calma, cuando tengas un momento para ti.</p>' +
    '<p>Si te sirvió y quieres ir más allá, nuestro libro "Los que nos quedamos" te acompaña paso a paso con tus hermanos, la culpa y el cansancio.</p>' +
    boton('Conocer el libro', 'https://losquenosquedamos.netlify.app/')
  );
}

function textoPlanoGuia(d) {
  return 'Hola ' + primerNombre(d.nombre) + ',\n\nAquí está tu guía gratis "7 señales de que estás agotada de cuidar". Va adjunta en este correo (archivo PDF).\n\nLos que nos quedamos';
}

// ---------- Libro de papas ----------
// Devuelve los PDF de la carpeta, con el libro primero. Avisa si falta algo, para no enviar un correo incompleto.
function archivosPapas() {
  const archivos = DriveApp.getFolderById(CONFIG.ID_CARPETA_PAPAS).getFilesByType('application/pdf');
  const lista = [];
  while (archivos.hasNext()) lista.push(archivos.next().getBlob());
  lista.sort(function (a, b) { return a.getName() < b.getName() ? -1 : 1; });
  if (lista.length !== 4 || lista[0].getName().indexOf('100 formas') !== 0) {
    throw new Error('La carpeta de papas debe tener solo 4 PDF: el libro y los 3 regalos. Ahora tiene ' + lista.length);
  }
  return lista;
}

function enviarPapas(para, d, prueba) {
  const n = primerNombre(d.nombre);
  const correo = 'losquenosquedamoscontacto@gmail.com';
  GmailApp.sendEmail(para, (prueba ? '[PRUEBA] ' : '') + 'Tu libro "100 formas de hacer papas" ya está aquí',
    'Hola' + (n ? ' ' + n : '') + ',\n\nGracias por tu compra. Tu libro y tus 3 regalos van adjuntos en este correo (archivos PDF).\n\nSi tienes algún problema, responde este correo.\n\nN° de compra: ' + d.orden, {
    name: '100 formas de hacer papas',
    htmlBody: '<div style="background:#ffc93c;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#23152b"><div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:14px;padding:28px 24px;font-size:18px;line-height:1.5">' +
      '<h1 style="font-size:30px;line-height:1.1;margin:0 0 14px;color:#4b1f5e">Hola' + (n ? ', ' + esc(n) : '') + '. Tu libro ya está aquí</h1>' +
      '<p>Gracias por comprar <b>100 formas de hacer papas</b>.</p>' +
      '<p>Tu libro y tus <b>3 regalos</b> van <b>adjuntos en este correo</b>. Son los 4 archivos PDF que aparecen abajo: tócalos para abrirlos en tu celular.</p>' +
      '<p>Si no sabes por dónde partir, busca la página «¿Qué hago hoy?». Ahí las recetas están ordenadas para elegir rápido.</p>' +
      '<p>Guarda este correo para volver a abrir el libro cuando quieras.</p>' +
      '<p>¿Tienes algún problema? Responde este correo o escribe a ' + correo + '.</p>' +
      '<p style="font-size:15px;color:#6b5476">N° de compra: ' + esc(d.orden) + '</p></div></div>',
    attachments: archivosPapas(),
  });
}

/** PRUEBA del libro de papas: elige "probarPapas" arriba y aprieta "Ejecutar". Te llega el correo a ti. */
function probarPapas() {
  enviarPapas(Session.getActiveUser().getEmail(), { nombre: 'Prueba', orden: 'PRUEBA-PAPAS' }, true);
}

// ---------- Utilidades ----------
function hoja(nombre) {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  let h = libro.getSheetByName(nombre);
  if (!h) {
    h = libro.insertSheet(nombre);
    h.appendRow(HOJAS[nombre]);
    h.getRange(1, 1, 1, HOJAS[nombre].length).setFontWeight('bold');
    h.setFrozenRows(1);
  }
  return h;
}

function buscarFila(h, columna, valor) {
  const ultima = h.getLastRow();
  if (ultima < 2 || !valor) return 0;
  const valores = h.getRange(2, columna, ultima - 1, 1).getValues();
  for (let i = valores.length - 1; i >= 0; i--) {
    if (String(valores[i][0]).toLowerCase() === String(valor).toLowerCase()) return i + 2;
  }
  return 0;
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/**
 * PRUEBA: elige "probar" arriba y aprieta "Ejecutar".
 * Crea las pestañas de la planilla y te manda a ti mismo los dos correos de ejemplo.
 */
function probar() {
  Object.keys(HOJAS).forEach(hoja);
  const yo = Session.getActiveUser().getEmail();
  enviarGuia({ nombre: 'Prueba', email: yo });
  const libro = DriveApp.getFileById(CONFIG.ID_PDF_LIBRO).getBlob().setName('Los que nos quedamos.pdf');
  GmailApp.sendEmail(yo, '[PRUEBA] Tu libro "Los que nos quedamos" ya está aquí', textoPlanoCompra({ nombre: 'Prueba', orden: 'PRUEBA-1' }), {
    name: CONFIG.NOMBRE_REMITENTE, htmlBody: correoCompra({ nombre: 'Prueba', orden: 'PRUEBA-1' }), attachments: [libro],
  });
  Logger.log('Listo: revisa tu correo ' + yo + '. Te quedan ' + MailApp.getRemainingDailyQuota() + ' correos hoy.');
}
