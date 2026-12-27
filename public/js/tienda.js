/* Los que nos quedamos · compra, guía gratis y píxel de Meta */
(() => {
  // Cuando tengas tu píxel de Meta, pega aquí su número (solo números). Vacío = sin píxel.
  const PIXEL_ID = '2106959336941518';
  // ID del proyecto de Microsoft Clarity (graba cómo se usa la página). Vacío = apagado.
  const CLARITY_ID = 'zx678o5vcn';
  const PRECIO = 5990;

  // ---------- Píxel de Meta ----------
  if (PIXEL_ID) {
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
    fbq('init', PIXEL_ID);
    fbq('track', 'PageView');
  }
  // ---------- Microsoft Clarity ----------
  // Solo en la portada: la dirección de la página de gracias lleva el código para descargar el libro.
  if (CLARITY_ID && document.getElementById('pagarForm')) {
    (function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,'clarity','script',CLARITY_ID);
  }
  const evento = (nombre, datos, id) => { if (window.clarity) clarity('event', nombre); if (window.fbq) fbq('track', nombre, datos || {}, id ? { eventID: id } : undefined); };
  const cookie = (n) => (document.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1] || '';
  const fbc = () => {
    const c = cookie('_fbc'); if (c) return decodeURIComponent(c);
    const id = new URLSearchParams(location.search).get('fbclid');
    return id ? `fb.1.${Date.now()}.${id}` : '';
  };
  const idEvento = (p) => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  // ---------- Corrector de correos mal escritos ----------
  const DOMINIOS = { 'gmial.com':'gmail.com','gmai.com':'gmail.com','gmal.com':'gmail.com','gamil.com':'gmail.com','gnail.com':'gmail.com','gmail.co':'gmail.com','gmail.cl':'gmail.com','gmail.con':'gmail.com','gmail.cpm':'gmail.com','hotmial.com':'hotmail.com','hotmal.com':'hotmail.com','hotmai.com':'hotmail.com','hotmail.con':'hotmail.com','hotmail.co':'hotmail.com','hotmil.com':'hotmail.com','outlok.com':'outlook.com','outlook.con':'outlook.com','yahoo.con':'yahoo.com','yaho.com':'yahoo.com','icloud.con':'icloud.com','live.con':'live.com' };
  const sugerir = (email) => {
    const [u, d] = email.trim().toLowerCase().split('@');
    if (!u || !d) return '';
    if (DOMINIOS[d]) return `${u}@${DOMINIOS[d]}`;
    if (/\.con$/.test(d)) return `${u}@${d.replace(/\.con$/, '.com')}`;
    return '';
  };
  const emailValido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim());

  async function enviar(url, datos) {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(datos) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.ok) throw new Error(j.error || 'Hubo un problema. Intenta de nuevo.');
    return j;
  }

  document.addEventListener('DOMContentLoaded', () => {
    // ---------- Compra: recuadro en la página (o ventana, en versiones antiguas) ----------
    const form = document.getElementById('pagarForm');
    if (form) {
      const dlg = document.getElementById('pagar');
      const btn = form.querySelector('button[type=submit]');
      const err = form.querySelector('.err');
      const sug = form.querySelector('.sug');
      let vio = false;
      const interes = () => { if (vio) return; vio = true; evento('ViewContent', { content_name: 'Los que nos quedamos', value: PRECIO, currency: 'CLP' }); };
      const abrir = (e) => {
        if (e) e.preventDefault();
        err.textContent = '';
        if (dlg) { if (typeof dlg.showModal === 'function') { if (!dlg.open) dlg.showModal(); } else dlg.setAttribute('open', ''); }
        else (document.getElementById('oferta') || form).scrollIntoView({ behavior: 'smooth', block: 'start' });
        setTimeout(() => (form.nombre || form.email).focus({ preventScroll: !dlg }), dlg ? 50 : 600);
        interes();
      };
      form.addEventListener('focusin', interes);
      document.querySelectorAll('[data-buy]').forEach((a) => a.addEventListener('click', abrir));
      if (dlg) {
        const cerrar = () => { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); if (location.hash === '#pagar') history.replaceState(null, '', location.pathname + location.search); };
        dlg.querySelector('[data-cerrar]').addEventListener('click', cerrar);
        dlg.addEventListener('click', (e) => { if (e.target === dlg) cerrar(); });
      }
      if (location.hash === '#pagar') abrir();

      const revisar = () => {
        const s = sugerir(form.email.value);
        if (s) { sug.hidden = false; sug.innerHTML = `¿Quisiste decir <b></b>? <button type="button">Sí, corregir</button>`; sug.querySelector('b').textContent = s; sug.querySelector('button').onclick = () => { form.email.value = s; sug.hidden = true; }; }
        else sug.hidden = true;
      };
      form.email.addEventListener('blur', revisar);
      form.email.addEventListener('input', () => { if (!sug.hidden) revisar(); });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        err.textContent = '';
        const nombre = form.nombre ? form.nombre.value.trim() : '';
        const email = form.email.value.trim();
        if (form.nombre && !nombre) { err.textContent = 'Escribe tu nombre.'; form.nombre.focus(); return; }
        if (!emailValido(email)) { err.textContent = 'Revisa tu correo: parece que está mal escrito.'; form.email.focus(); return; }
        btn.disabled = true; const original = btn.textContent; btn.textContent = 'Abriendo el pago…';
        evento('InitiateCheckout', { value: PRECIO, currency: 'CLP', num_items: 1 }, idEvento('ic'));
        try {
          const r = await enviar('/api/crear-pago', { nombre, email, fbp: decodeURIComponent(cookie('_fbp')), fbc: fbc() });
          location.href = r.url;
        } catch (x) {
          err.textContent = x.message;
          btn.disabled = false; btn.textContent = original;
        }
      });
    }

    // ---------- Guía gratis ----------
    const gf = document.getElementById('guiaForm');
    if (gf) {
      const msg = gf.querySelector('.msg');
      const b = gf.querySelector('button[type=submit]');
      gf.addEventListener('submit', async (e) => {
        e.preventDefault();
        msg.className = 'msg'; msg.textContent = '';
        const nombre = gf.nombre.value.trim();
        let email = gf.email.value.trim();
        if (!nombre) { msg.className = 'msg no'; msg.textContent = 'Escribe tu nombre.'; return; }
        if (!emailValido(email)) { msg.className = 'msg no'; msg.textContent = 'Revisa tu correo: parece que está mal escrito.'; return; }
        const s = sugerir(email); if (s) { email = s; gf.email.value = s; }
        b.disabled = true; const original = b.textContent; b.textContent = 'Enviando…';
        const id = idEvento('lead');
        try {
          await enviar('/api/guia-gratis', { nombre, email, sitio: gf.sitio.value, eventId: id, fbp: decodeURIComponent(cookie('_fbp')), fbc: fbc() });
          evento('Lead', { content_name: 'Guía 7 señales' }, id);
          msg.className = 'msg ok';
          msg.textContent = `¡Listo, ${nombre.split(' ')[0]}! Te la enviamos a ${email}. Si no la ves en unos minutos, revisa las carpetas de spam o promociones.`;
          gf.reset();
        } catch (x) {
          msg.className = 'msg no'; msg.textContent = x.message;
        } finally { b.disabled = false; b.textContent = original; }
      });
    }

    // ---------- Página de gracias: compra para Meta (una sola vez) ----------
    if (document.body.dataset.pagina === 'gracias') {
      const q = new URLSearchParams(location.search);
      const orden = q.get('o');
      const valor = Number(q.get('v')) || PRECIO;
      const clave = 'lqnq-compra-' + orden;
      if (orden && !localStorage.getItem(clave)) {
        evento('Purchase', { value: valor, currency: 'CLP', content_name: 'Los que nos quedamos', content_ids: ['libro-lqnq'], content_type: 'product' }, orden);
        try { localStorage.setItem(clave, '1'); } catch (_) {}
      }
      const n = document.getElementById('nOrden'); if (n && orden) n.textContent = orden;
      const t = q.get('t');
      const caja = document.getElementById('descargas');
      if (t && caja) {
        const base = '/api/descarga?t=' + encodeURIComponent(t);
        document.getElementById('btnLibro').href = base + '&q=libro';
        document.getElementById('btnRegalos').href = base + '&q=regalos';
        caja.hidden = false;
      }
    }
  });
})();
