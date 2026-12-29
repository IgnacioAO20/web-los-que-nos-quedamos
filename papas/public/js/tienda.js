/* 100 formas de hacer papas · juego y compra */
{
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
    document.querySelectorAll('[data-buy]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      document.getElementById('comprar').scrollIntoView();
    }));
    const revisar = () => {
      const s = sugerir(form.email.value);
      sug.hidden = !s; sug.textContent = '';
      if (!s) return;
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = `¿Quisiste decir ${s}?`;
      b.addEventListener('click', () => { form.email.value = s; sug.hidden = true; });
      sug.append(b);
    };
    form.email.addEventListener('blur', revisar);
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); err.textContent = '';
      const email = form.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { err.textContent = 'Revisa tu correo: parece que está mal escrito.'; form.email.focus(); return; }
      const antes = btn.textContent; btn.disabled = true; btn.textContent = 'Abriendo el pago…';
      try {
        const r = await fetch('/api/crear-pago', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, producto: 'papas' }) });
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
    if (q.get('o')) document.getElementById('nOrden').textContent = q.get('o');
    if (t) {
      document.getElementById('btnLibro').href = '/api/descarga?q=libro&t=' + encodeURIComponent(t);
      document.getElementById('descarga').hidden = false;
    }
  }
}
