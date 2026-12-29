/* 100 formas de hacer papas · juego, compra y medición */
{
  // Mismo píxel y mismo Clarity del ebook 1; el libro se distingue por LIBRO y por la dirección de la web.
  const PIXEL_ID = '2106959336941518', CLARITY_ID = 'zx678o5vcn';
  const LIBRO = { value: 7990, currency: 'CLP', content_name: '100 formas de hacer papas', content_ids: ['libro-papas'], content_type: 'product' };
  !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', PIXEL_ID);
  fbq('track', 'PageView');
  // Clarity solo en la portada: la página de gracias lleva en su dirección el código para descargar el libro.
  if (document.getElementById('pagarForm')) {
    (function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,'clarity','script',CLARITY_ID);
  }
  const evento = (nombre, id) => { if (window.clarity) clarity('event', nombre); fbq('track', nombre, LIBRO, id ? { eventID: id } : undefined); };
  const cookie = (n) => decodeURIComponent((document.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1] || '');
  const fbc = () => {
    const id = new URLSearchParams(location.search).get('fbclid');
    return cookie('_fbc') || (id ? `fb.1.${Date.now()}.${id}` : '');
  };

  const juego = document.getElementById('juego');
  if (juego) {
    const res = document.getElementById('res');
    juego.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true');
      const n = juego.querySelectorAll('[aria-pressed=true]').length;
      res.textContent = n === 0 ? 'Estas son 8 de las 100.'
        : n === 8 ? '¡Las 8! Te quedan 92 por descubrir en el libro.'
        : `Has hecho ${n} de estas 8. En el libro hay 100.`;
    });
  }

  // El teclado del celular suele agregar espacios, comas o un punto al final.
  const limpiar = (v) => v.replace(/\s+/g, '').replace(/,/g, '.').replace(/\.+$/, '').toLowerCase();
  const problema = (email) => {
    if (!email) return 'Escribe tu correo aquí para enviarte el libro.';
    const [u, d, ...mas] = email.split('@');
    if (mas.length) return 'Tu correo tiene más de una @. Deja solo una.';
    if (d === undefined || !d) return 'A tu correo le falta el final. Toca el tuyo o escríbelo:';
    if (!u) return 'Falta la primera parte de tu correo, antes de la @.';
    if (!/^[^.]+(\.[^.]+)*\.[^.]{2,}$/.test(d)) return 'Falta el final de tu correo, por ejemplo .com o .cl';
    return '';
  };

  const DOMINIOS = { 'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gnail.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.cl': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmai.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmil.com': 'hotmail.com', 'outlok.com': 'outlook.com', 'yaho.com': 'yahoo.com' };
  const sugerir = (email) => {
    const [u, d] = email.trim().toLowerCase().split('@');
    if (!u || !d) return '';
    if (DOMINIOS[d]) return `${u}@${DOMINIOS[d]}`;
    return /\.con$/.test(d) ? `${u}@${d.replace(/\.con$/, '.com')}` : '';
  };

  const form = document.getElementById('pagarForm');
  if (form) {
    const btn = form.querySelector('[type=submit]'), err = form.querySelector('.err'), sug = form.querySelector('.sug');
    let vio = false, avisado = '';
    const interes = () => { if (!vio) { vio = true; evento('ViewContent'); } };
    form.addEventListener('focusin', interes);
    document.querySelectorAll('[data-buy]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault(); interes();
      document.getElementById('comprar').scrollIntoView();
    }));
    const opcion = (texto, valor) => {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = texto;
      b.addEventListener('click', () => { form.email.value = valor; err.textContent = ''; sug.hidden = true; });
      return b;
    };
    const revisar = () => {
      const email = limpiar(form.email.value), s = sugerir(email);
      form.email.value = email;
      sug.textContent = ''; sug.className = 'sug'; sug.hidden = true;
      if (s) { sug.append(opcion(`¿Quisiste decir ${s}?`, s)); sug.hidden = false; }
      else if (email && !/@.*[^@.]/.test(email)) {
        // Falta la parte final: se completa con un toque.
        const usuario = email.replace(/@.*$/, '');
        sug.classList.add('fin');
        sug.append(...['gmail.com', 'hotmail.com', 'outlook.com', 'yahoo.com'].map((d) => opcion('@' + d, `${usuario}@${d}`)));
        sug.hidden = false;
      }
    };
    // Con pausa: si la ayuda aparece justo al tocar el botón, lo mueve y el toque se pierde.
    let espera;
    form.email.addEventListener('blur', () => { espera = setTimeout(revisar, 400); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '';
      clearTimeout(espera); revisar();
      const email = form.email.value, falla = problema(email);
      // Un dominio mal escrito se pregunta una sola vez; si insiste, se respeta.
      if (!falla && !sug.hidden && avisado !== email) { avisado = email; err.textContent = 'Mira bien tu correo antes de seguir:'; return; }
      if (falla) {
        err.textContent = falla;
        if (window.clarity) clarity('event', 'CorreoConError'); // solo que hubo un error, nunca el correo
        if (!sug.classList.contains('fin') || sug.hidden) form.email.focus();
        return;
      }
      const antes = btn.textContent; btn.disabled = true; btn.textContent = 'Abriendo el pago…';
      evento('InitiateCheckout');
      try {
        const r = await fetch('/api/crear-pago', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, producto: 'papas', fbp: cookie('_fbp'), fbc: fbc() }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.error || 'No pudimos abrir el pago. Intenta de nuevo en un minuto.');
        location.href = j.url;
      } catch (x) {
        err.textContent = x instanceof TypeError ? 'No pudimos abrir el pago. Revisa tu internet e intenta de nuevo.' : x.message;
        btn.disabled = false; btn.textContent = antes;
      }
    });
    // Si vuelve atrás desde Flow, el botón debe quedar listo otra vez.
    addEventListener('pageshow', (e) => { if (e.persisted) { btn.disabled = false; btn.textContent = 'Quiero mi recetario'; } });
  }

  if (document.body.dataset.pagina === 'gracias') {
    const q = new URLSearchParams(location.search), t = q.get('t');
    const orden = q.get('o'), clave = 'papas-compra-' + orden;
    if (orden) document.getElementById('nOrden').textContent = orden;
    if (orden && t && !localStorage.getItem(clave)) {
      evento('Purchase', orden); // mismo código que manda el servidor: Meta la cuenta una sola vez
      try { localStorage.setItem(clave, '1'); } catch (_) {}
    }
    if (t) {
      document.getElementById('btnLibro').href = '/api/descarga?q=libro&t=' + encodeURIComponent(t);
      document.getElementById('descarga').hidden = false;
    }
  }
}
