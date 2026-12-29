// Catálogo, ayuda para elegir, pedido y panel de la maqueta. Los productos salen de las fichas del HTML.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pesos = n => '$' + String(n).replace(/\B(?=(\d{3})+$)/g, '.');
  const plano = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const CLAVE = 'vivero-maqueta', TOPE = 99, MAX = 9999999;
  const P = Object.fromEntries($$('.fichas .ficha').map(el => [el.dataset.id, { el, id: el.dataset.id, nombre: el.dataset.nombre, tipo: el.dataset.tipo,
    luz: el.dataset.luz.split(' '), riego: el.dataset.riego, base: +el.dataset.precio, res: $('.ficha__res', el).textContent, foto: $('img', el).getAttribute('src') }]));

  // Lo guardado puede venir roto o de otra versión: solo entra lo que cumple.
  const E = { pedido: {}, cambios: {}, nombre: '' };
  try {
    const g = JSON.parse(localStorage.getItem(CLAVE)) || {};
    for (const id in P) {
      const n = g.pedido?.[id], c = g.cambios?.[id];
      if (Number.isInteger(n) && n > 0 && n <= TOPE) E.pedido[id] = n;
      if (c && Number.isInteger(c.precio) && c.precio > 0 && c.precio <= MAX) E.cambios[id] = { precio: c.precio, hay: c.hay !== false };
    }
    if (typeof g.nombre === 'string') E.nombre = g.nombre.slice(0, 60);
  } catch {}
  for (const id in E.pedido) if (E.cambios[id]?.hay === false) delete E.pedido[id];
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(E)); } catch {} };
  const precio = id => E.cambios[id]?.precio ?? P[id].base;
  const hay = id => E.cambios[id]?.hay ?? true;
  const avisar = t => { $('[data-aviso]').textContent = t; };

  function boton(b, id) {
    const n = E.pedido[id] || 0, ok = hay(id);
    b.textContent = !ok ? 'Preguntar cuándo entra' : n ? `Agregar más (${n})` : 'Agregar';
    b.setAttribute('aria-label', !ok ? `Preguntar cuándo entra ${P[id].nombre}` : `${n ? `Agregar más, ${n} en el pedido` : 'Agregar'}: ${P[id].nombre}`);
  }

  // Catálogo
  const ff = $('#filtros');
  function filtrar() {
    const q = plano(ff.q.value), t = ff.tipo.value, l = ff.luz.value; let n = 0;
    for (const p of Object.values(P)) {
      const ve = (!t || p.tipo === t) && (!l || p.luz.includes(l)) && plano(p.nombre + ' ' + p.res).includes(q);
      p.el.hidden = !ve; n += ve;
    }
    $('[data-cuenta]').textContent = n === 1 ? '1 producto' : n + ' productos';
    $('[data-vacio]').hidden = n > 0;
  }
  const limpiar = tipo => { ff.reset(); ff.tipo.value = tipo || ''; filtrar(); };
  ff.addEventListener('input', filtrar);
  ff.addEventListener('submit', e => e.preventDefault());

  // Ayuda para elegir: la luz manda; si no puede regar seguido, solo las de poco riego.
  const fa = $('#ayuda-f');
  const elegir = (luz, riego) => Object.values(P).filter(p => p.luz.includes(luz) && (riego === 'seguido' || p.riego === 'poco') && hay(p.id))
    .sort((a, b) => (b.riego === riego) - (a.riego === riego)).slice(0, 3);
  function sugerir() {
    const r = elegir(fa.luz.value, fa.riego.value);
    $('[data-ay-n]').textContent = r.length > 1 ? `Te van bien estas ${r.length}` : r.length ? 'Te va bien esta' : 'Hoy no hay una para ese lugar. Escribinos y te avisamos cuando entre.';
    $('[data-ay]').replaceChildren(...r.map(p => {
      const li = $('#t-sug').content.cloneNode(true).firstElementChild, b = $('button', li);
      $('img', li).src = p.foto; $('h3', li).textContent = p.nombre; $('.muted', li).textContent = p.res; $('.ficha__precio', li).textContent = pesos(precio(p.id));
      b.dataset.sumar = p.id; boton(b, p.id); return li;
    }));
  }
  fa.addEventListener('change', sugerir);
  fa.addEventListener('submit', e => e.preventDefault());

  // Pedido
  const fp = $('#pedido-f');
  const mensaje = () => {
    const ids = Object.keys(E.pedido), dia = fp.dia.selectedOptions[0]?.textContent.split(',')[0] || '', n = fp.nombre.value.trim();
    return [`Hola, soy ${n || '(tu nombre)'}. Quiero reservar:`, ...ids.map(id => `${E.pedido[id]} x ${P[id].nombre}, ${pesos(precio(id) * E.pedido[id])}`),
      `Total: ${pesos(total())}`, `Paso a retirar: ${dia}. ¿Me lo confirman?`].join('\n');
  };
  const total = () => Object.entries(E.pedido).reduce((s, [id, n]) => s + n * precio(id), 0);
  function verPedido() {
    const ids = Object.keys(E.pedido), n = ids.reduce((s, id) => s + E.pedido[id], 0);
    $$('[data-n]').forEach(x => { x.hidden = !n; x.textContent = n; });
    $('[data-pe-vacio]').hidden = n > 0; fp.hidden = !n;
    $('[data-lineas]').replaceChildren(...ids.map(id => {
      const li = $('#t-linea').content.cloneNode(true).firstElementChild, a = $('[data-menos]', li), b = $('[data-mas]', li);
      $('.linea__n', li).textContent = P[id].nombre; $('[data-cant]', li).textContent = E.pedido[id]; $('.linea__p', li).textContent = pesos(precio(id) * E.pedido[id]);
      a.dataset.menos = b.dataset.mas = id; a.setAttribute('aria-label', 'Sacar uno: ' + P[id].nombre); b.setAttribute('aria-label', 'Sumar uno: ' + P[id].nombre); return li;
    }));
    $('[data-total]').textContent = pesos(total()); $('[data-msg]').textContent = mensaje(); $('[data-enviado]').textContent = '';
  }
  function cambiar(id, d) {
    const n = Math.min(TOPE, (E.pedido[id] || 0) + d);
    if (n > 0) E.pedido[id] = n; else delete E.pedido[id];
    guardar(); pintar();
    avisar(n > 0 ? `${P[id].nombre}: ${n} en tu pedido` : `${P[id].nombre} salió del pedido`);
  }
  // Próximos 7 días según el calendario de Buenos Aires; hoy solo si todavía está abierto.
  (() => {
    const tz = 'America/Argentina/Buenos_Aires', hoy = Date.now();
    for (let i = 0; i < 8 && fp.dia.length < 7; i++) {
      const d = new Date(hoy + i * 864e5), v = o => new Intl.DateTimeFormat('es-AR', { timeZone: tz, ...o }).format(d);
      const sem = v({ weekday: 'long' }), cierra = sem === 'domingo' ? 14 : 19;
      if (!i && +new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hourCycle: 'h23' }).format(d) >= cierra) continue;
      fp.dia.add(new Option(`${i ? '' : 'hoy '}${sem} ${v({ day: 'numeric', month: 'numeric' })}, de 9 a ${cierra}`));
    }
  })();
  fp.nombre.value = E.nombre;
  const error = (campo, texto) => { campo.setAttribute('aria-invalid', !!texto); document.getElementById(campo.getAttribute('aria-describedby')).textContent = texto; };
  fp.addEventListener('input', () => { E.nombre = fp.nombre.value; if (E.nombre.trim()) error(fp.nombre, ''); guardar(); $('[data-msg]').textContent = mensaje(); $('[data-enviado]').textContent = ''; });
  fp.addEventListener('submit', async e => {
    e.preventDefault();
    if (!fp.nombre.value.trim()) { error(fp.nombre, 'Escribí tu nombre para que sepan de quién es el pedido.'); fp.nombre.focus(); return; }
    let copiado = false; try { await navigator.clipboard.writeText(mensaje()); copiado = true; } catch {}
    $('[data-enviado]').textContent = 'En la página real, acá se abre WhatsApp con este mensaje escrito.' + (copiado ? ' Ya te lo copiamos para que lo pruebes.' : '');
  });

  // Panel del vivero
  const pf = $('#panel-f');
  function vista() {
    const id = pf.prod.value;
    $('[data-v-nombre]').textContent = P[id].nombre; $('[data-v-precio]').textContent = pesos(precio(id)); $('[data-v-hay]').textContent = hay(id) ? 'Se puede agregar al pedido' : 'Sin stock por hoy';
    $('[data-vista]').classList.toggle('no-hay', !hay(id)); $('[data-vista] img').src = P[id].foto;
  }

  const leer = t => { const n = /^\$?\s*(\d{1,3}(\.\d{3})+|\d+)$/.test(t.trim()) ? +t.replace(/\D/g, '') : 0; return n > 0 && n <= MAX ? n : 0; };
  function cargar() {
    const id = pf.prod.value;
    pf.precio.value = pesos(precio(id)).slice(1); pf.hay.checked = hay(id); error(pf.precio, ''); vista();
  }
  pf.addEventListener('input', e => {
    if (e.target === pf.prod) return cargar();
    const id = pf.prod.value, n = leer(pf.precio.value);
    if (n) error(pf.precio, '');
    E.cambios[id] = { precio: n || precio(id), hay: pf.hay.checked };
    if (!pf.hay.checked && E.pedido[id]) { delete E.pedido[id]; avisar(`${P[id].nombre} salió del pedido porque no hay stock`); }
    guardar(); pintar();
  });
  pf.addEventListener('change', e => { if (e.target === pf.precio && !leer(pf.precio.value)) error(pf.precio, 'Poné el precio en números, por ejemplo 4.500.'); });
  pf.addEventListener('submit', e => e.preventDefault());

  // Las listas se vuelven a armar en cada cambio: el foco vuelve al mismo botón, o a Cerrar si la línea ya no está.
  function pintar() {
    const a = document.activeElement?.closest('[data-ay] button, [data-lineas] button'), k = a && Object.keys(a.dataset)[0], v = a?.dataset[k];
    for (const id in P) { const f = P[id].el; $('[data-ver-precio]', f).textContent = hay(id) ? pesos(precio(id)) : 'Sin stock por hoy'; f.classList.toggle('no-hay', !hay(id)); boton($('[data-sumar]', f), id); }
    const enPedido = !!a?.closest('[data-lineas]');
    sugerir(); verPedido(); vista();
    if (a) ($(`${enPedido ? '[data-lineas]' : '[data-ay]'} [data-${k}="${v}"]`) || (enPedido ? $('#pedido .hoja__cab button') : null))?.focus();
  }

  // Clics de toda la página
  const wa = $('#wa .wa__msg p:last-child'), waTexto = wa.textContent;
  document.addEventListener('click', e => {
    const b = e.target.closest('button, a'); if (!b) return;
    const d = b.dataset;
    if (d.sumar) {
      if (hay(d.sumar)) return cambiar(d.sumar, 1);
      wa.textContent = `Hola, vi la página. ¿Cuándo vuelven a tener ${P[d.sumar].nombre}?`; $('#wa').showPopover();
    } else if (d.menos) cambiar(d.menos, -1);
    else if (d.mas) cambiar(d.mas, 1);
    else if ('limpiar' in d) { limpiar(); ff.q.focus(); }
    else if ('cierra' in d) $('#pedido').hidePopover();
    else if ('restaurar' in d) { E.cambios = {}; guardar(); pintar(); cargar(); avisar('Volvieron los precios y el stock de ejemplo'); }
    else if (d.tipoIr) limpiar(d.tipoIr);
    else if (b.getAttribute('popovertarget') === 'wa') wa.textContent = waTexto;
  });

  cargar(); filtrar(); pintar();
})();
