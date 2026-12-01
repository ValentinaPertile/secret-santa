(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'secret-santa-organizador-v1';
  var CITIES = [['221', 'La Plata'], ['264', 'San Juan'], ['261', 'Mendoza'], ['299', 'Neuquén']];
  var st = { ev: 'Papá Noel secreto', budget: '', date: '', area: '221', people: [], excl: [], draw: null, sent: {}, mode: 'link', tipClosed: false };
  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && typeof saved === 'object') Object.assign(st, saved); } catch (e) {}
  var save = function () { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {} };
  var uid = function () { return Math.random().toString(36).slice(2, 10); };
  var byId = function (id) { return st.people.find(function (p) { return p.id === id; }); };
  var toast = function (t) { var el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { el.classList.remove('on'); }, 2000); };
  var firstName = function (n) { return String(n).trim(); };

  /* ---------- mensajes ---------- */
  var revealBase = new URL('ver.html', location.href).href.split('#')[0];
  function extras() {
    var l = [];
    if (st.budget.trim()) l.push('💰 Presupuesto: ' + st.budget.trim());
    return l.join('\n');
  }
  function clean(t) { return t.replace(/\n{3,}/g, '\n\n').trim(); }
  function ev() { return st.ev.trim() || 'Papá Noel secreto'; }
  function inviteText() {
    var names = st.people.map(function (p) { return p.name; }).join(', ');
    return clean('🎅 *' + ev() + '*\n\n' +
      (names ? '👥 Participan: ' + names + '\n' : '') + extras() +
      '\n\n📲 En estos días les llega por privado a quién le regalan. 🤫');
  }
  var STORIES = [
    'Este año Papá Noel se quedó sin duendes 🧝 y nos pidió una mano con los regalos. Y te eligió a vos para una misión especial.',
    'El trineo de Papá Noel 🛷 pinchó una goma y no llega a repartir todo, así que nos pidió ayuda con los regalos de la familia.',
    'Los renos de Papá Noel 🦌 se tomaron vacaciones y este año los regalos los repartimos nosotros.',
    'Papá Noel revisó su lista 📜 y dice que te portaste tan bien que te nombró su ayudante oficial.'
  ];
  function story(p) {
    var i = st.draw.story && st.draw.story[p.id] != null ? st.draw.story[p.id] : p.id.charCodeAt(0) % STORIES.length;
    return STORIES[i % STORIES.length];
  }
  function personText(p) {
    var r = byId(st.draw.pairs[p.id]);
    var head = '🎅 ¡Hola ' + firstName(p.name) + '!\n\n' + story(p) + '\n\n';
    var tail = '\n\n' + extras() + '\n\n🤫 ¡Es secreto!';
    if (st.mode === 'direct') {
      return clean(head + 'En el *' + ev() + '* te toca regalarle a:\n\n🎁 *' + r.name.toUpperCase() + '*' + tail);
    }
    return clean(head + '👉 Tocá acá para ver a quién le regalás en el *' + ev() + '*:\n' + revealBase + '#' + st.draw.codes[p.id] + tail);
  }
  function waUrl(phone, text) { return 'https://wa.me/' + (phone || '') + '?text=' + encodeURIComponent(text); }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('Copiado'); }, function () { toast('No se pudo copiar'); });
    } else toast('No se pudo copiar');
  }

  /* ---------- render ---------- */
  function render() {
    var locked = !!st.draw;
    $('#title').textContent = st.ev || 'Amigo invisible';
    $('#count').textContent = st.people.length ? st.people.length + (st.people.length === 1 ? ' persona' : ' personas') : '';
    $('#count').hidden = !st.people.length;

    $('#people').innerHTML = st.people.length ? st.people.map(function (p) {
      var ph = p.phone ? (AI.phoneOk(p.phone) ? '<small>' + esc(AI.prettyPhone(p.phone)) + '</small>' : '<small class="bad">Revisá el número (tocá ✎): ' + esc(p.raw || p.phone) + '</small>') : '<small>Sin número (elegís el chat al enviar)</small>';
      return '<li><div class="who"><b>' + esc(p.name) + '</b>' + ph + '</div>' +
        '<button class="iconbtn" type="button" data-edit="' + esc(p.id) + '" aria-label="Editar ' + esc(p.name) + '"' + (locked ? ' disabled' : '') + '>✎</button>' +
        '<button class="iconbtn" type="button" data-del="' + esc(p.id) + '" aria-label="Quitar ' + esc(p.name) + '"' + (locked ? ' disabled' : '') + '>✕</button></li>';
    }).join('') : '<li class="empty">Todavía no hay nadie. Importá tus contactos o agregalos a mano.</li>';

    var opts = st.people.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.name) + '</option>'; }).join('');
    var a = $('#xa').value, b = $('#xb').value;
    $('#xa').innerHTML = opts; $('#xb').innerHTML = opts;
    if (byId(a)) $('#xa').value = a;
    if (byId(b)) $('#xb').value = b; else if (st.people[1]) $('#xb').selectedIndex = 1;
    st.excl = st.excl.filter(function (x) { return byId(x[0]) && byId(x[1]); });
    $('#excls').innerHTML = st.excl.map(function (x, i) {
      return '<li><span>' + esc(byId(x[0]).name) + ' ⇄ ' + esc(byId(x[1]).name) + '</span><button class="btn ghost sm" type="button" data-dx="' + i + '"' + (locked ? ' disabled' : '') + '>Quitar</button></li>';
    }).join('');
    ['#xa', '#xb', '#addX', '#openAdd'].forEach(function (s) { $(s).disabled = locked; });
    $('label[for=vcf]').classList.toggle('off', locked);

    var it = inviteText(); $('#invite').textContent = it; $('#inviteWa').href = waUrl('', it);

    $('#pre').hidden = locked; $('#post').hidden = !locked;
    if (locked) {
      Array.prototype.forEach.call(document.querySelectorAll('.seg button'), function (bt) { bt.setAttribute('aria-checked', String(bt.dataset.mode === st.mode)); });
      var n = st.people.length, done = st.people.filter(function (p) { return st.sent[p.id]; }).length;
      $('#bar').style.width = (n ? done / n * 100 : 0) + '%';
      $('#progTxt').textContent = done === n ? '¡Listo! Les mandaste a todos.' : 'Enviados: ' + done + ' de ' + n + '. Tocá el botón verde de cada uno.';
      $('#send').innerHTML = st.people.map(function (p) {
        var ok = p.phone && AI.phoneOk(p.phone);
        return '<li class="' + (st.sent[p.id] ? 'sent' : '') + '"><div class="who"><b>' + esc(p.name) + '</b><small>' + (ok ? 'Se abre su chat directo' : 'Vas a elegir el chat en WhatsApp') + '</small></div>' +
          '<a class="btn wa sm" target="_blank" rel="noopener" data-send="' + esc(p.id) + '" href="' + esc(waUrl(ok ? p.phone : '', personText(p))) + '">' + (st.sent[p.id] ? 'Reenviar' : 'Enviar') + '</a>' +
          '<button class="iconbtn" type="button" data-cp="' + esc(p.id) + '" aria-label="Copiar mensaje de ' + esc(p.name) + '">⧉</button></li>';
      }).join('');
      $('#spoil').innerHTML = st.people.map(function (p) { return '<li>' + esc(p.name) + ' → <b>' + esc(byId(st.draw.pairs[p.id]).name) + '</b></li>'; }).join('');
    }
    $('#installTip').hidden = st.tipClosed || window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    save();
  }

  /* ---------- datos ---------- */
  $('#area').innerHTML = CITIES.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + ' (' + c[0] + ')</option>'; }).join('');
  $('#pArea').innerHTML = $('#area').innerHTML;
  if (!CITIES.some(function (c) { return c[0] === st.area; })) st.area = '221';
  ['ev', 'budget', 'area'].forEach(function (k) {
    var el = $('#' + k); el.value = st[k];
    el.addEventListener(k === 'area' ? 'change' : 'input', function () {
      st[k] = el.value;
      if (k === 'area') st.people.forEach(function (p) { if (p.raw && !p.area) p.phone = AI.normPhone(p.raw, st.area); });
      render();
    });
  });
  $('#closeTip').addEventListener('click', function () { st.tipClosed = true; render(); });

  /* ---------- agregar / editar ---------- */
  var editing = null;
  function openAdd(p) {
    editing = p ? p.id : null;
    $('#addTitle').textContent = p ? 'Editar participante' : 'Agregar participante';
    $('#pName').value = p ? p.name : ''; $('#pPhone').value = p ? (p.raw || p.phone) : ''; $('#pArea').value = (p && p.area) || st.area;
    $('#addErr').hidden = true; prev();
    $('#dlgAdd').showModal(); setTimeout(function () { $('#pName').focus(); }, 50);
  }
  function prev() {
    var raw = $('#pPhone').value.trim(); if (!raw) { $('#pPrev').textContent = 'Si no ponés número, al enviar elegís el chat vos.'; return; }
    var n = AI.normPhone(raw, $('#pArea').value);
    $('#pPrev').textContent = AI.phoneOk(n) ? 'WhatsApp: ' + AI.prettyPhone(n) : 'No reconozco el número: poné característica y número, ej. 221 555-1234';
  }
  $('#pPhone').addEventListener('input', prev); $('#pArea').addEventListener('change', prev);
  $('#openAdd').addEventListener('click', function () { openAdd(null); });
  $('#addCancel').addEventListener('click', function () { $('#dlgAdd').close(); });
  $('#addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var name = $('#pName').value.trim(), raw = $('#pPhone').value.trim(), err = $('#addErr');
    if (!name) { err.textContent = 'Escribí un nombre.'; err.hidden = false; return; }
    var clash = st.people.find(function (p) { return p.id !== editing && p.name.toLowerCase() === name.toLowerCase(); });
    if (clash) { err.textContent = 'Ya hay alguien con ese nombre. Sumale una inicial o apodo.'; err.hidden = false; return; }
    var area = $('#pArea').value, phone = AI.normPhone(raw, area);
    if (editing) { var p = byId(editing); p.name = name; p.raw = raw; p.phone = phone; p.area = area; }
    else st.people.push({ id: uid(), name: name, raw: raw, phone: phone, area: area });
    $('#dlgAdd').close(); render(); toast(editing ? 'Guardado' : 'Agregado');
  });
  $('#people').addEventListener('click', function (e) {
    var d = e.target.closest('[data-del]'), ed = e.target.closest('[data-edit]');
    if (d) { var p = byId(d.dataset.del); st.people = st.people.filter(function (x) { return x !== p; }); render(); toast('Quitaste a ' + p.name); }
    if (ed) openAdd(byId(ed.dataset.edit));
  });

  /* ---------- importar .vcf ---------- */
  var imported = [];
  $('#vcf').addEventListener('change', function () {
    var files = Array.prototype.slice.call(this.files || []); this.value = '';
    if (!files.length) return;
    Promise.all(files.map(function (f) { return f.text(); })).then(function (texts) {
      imported = [];
      texts.forEach(function (t) { imported = imported.concat(AI.parseVcf(t)); });
      if (!imported.length) { toast('No encontré contactos en ese archivo'); return; }
      imported.sort(function (a, b) { return a.name.localeCompare(b.name, 'es'); });
      imported.forEach(function (c, i) {
        c.i = i; c.norm = AI.normPhone(c.phone, st.area);
        c.dup = st.people.some(function (p) { return p.name.toLowerCase() === c.name.toLowerCase() || (c.norm && p.phone === c.norm); });
        c.on = !c.dup && imported.length <= 40;
      });
      $('#impSearch').value = ''; drawImp(); $('#dlgImp').showModal();
    }).catch(function () { toast('No pude leer el archivo'); });
  });
  function drawImp() {
    var q = $('#impSearch').value.trim().toLowerCase();
    $('#impList').innerHTML = imported.filter(function (c) { return !q || c.name.toLowerCase().indexOf(q) >= 0; }).map(function (c) {
      return '<li><label class="' + (c.dup ? 'dup' : '') + '"><input type="checkbox" data-i="' + c.i + '"' + (c.on ? ' checked' : '') + (c.dup ? ' disabled' : '') + '><span>' + esc(c.name) +
        '<small>' + (c.dup ? 'Ya está en la lista' : (c.phone ? esc(AI.phoneOk(c.norm) ? AI.prettyPhone(c.norm) : c.phone) : 'Sin número')) + '</small></span></label></li>';
    }).join('');
  }
  $('#impSearch').addEventListener('input', drawImp);
  $('#impList').addEventListener('change', function (e) { var i = e.target.dataset.i; if (i != null) imported[+i].on = e.target.checked; });
  $('#impAll').addEventListener('click', function () { imported.forEach(function (c) { if (!c.dup) c.on = true; }); drawImp(); });
  $('#impNone').addEventListener('click', function () { imported.forEach(function (c) { c.on = false; }); drawImp(); });
  $('#impCancel').addEventListener('click', function () { $('#dlgImp').close(); });
  $('#impOk').addEventListener('click', function () {
    var add = imported.filter(function (c) { return c.on && !c.dup; });
    add.forEach(function (c) { st.people.push({ id: uid(), name: c.name, raw: c.phone, phone: c.norm }); });
    $('#dlgImp').close(); render(); toast(add.length ? 'Agregaste ' + add.length : 'No elegiste a nadie');
  });

  /* ---------- exclusiones ---------- */
  $('#addX').addEventListener('click', function () {
    var a = $('#xa').value, b = $('#xb').value;
    if (!a || !b || a === b) return toast('Elegí dos personas distintas');
    if (st.excl.some(function (x) { return (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a); })) return toast('Esa ya está');
    st.excl.push([a, b]); render(); toast('Listo');
  });
  $('#excls').addEventListener('click', function (e) { var i = e.target.closest('[data-dx]'); if (i) { st.excl.splice(+i.dataset.dx, 1); render(); } });

  /* ---------- aviso al grupo ---------- */
  $('#inviteCopy').addEventListener('click', function () { copy(inviteText()); });

  /* ---------- sorteo y envío ---------- */
  $('#doDraw').addEventListener('click', function () {
    var err = $('#drawErr');
    if (st.people.length < 3) { err.textContent = 'Hacen falta al menos 3 personas.'; err.hidden = false; return; }
    var pairs = AI.draw(st.people.map(function (p) { return p.id; }), st.excl);
    if (!pairs) { err.textContent = 'Con esas exclusiones no hay forma de sortear. Quitá alguna y probá de nuevo.'; err.hidden = false; return; }
    err.hidden = true;
    var codes = {};
    st.people.forEach(function (p) { codes[p.id] = AI.encode(p.name, byId(pairs[p.id]).name); });
    var order = []; while (order.length < st.people.length) order = order.concat([0, 1, 2, 3].sort(function () { return Math.random() - 0.5; }));
    var stories = {}; st.people.forEach(function (p, i) { stories[p.id] = order[i]; });
    st.draw = { pairs: pairs, codes: codes, story: stories, at: Date.now() }; st.sent = {};
    render(); toast('¡Sorteo hecho!');
    $('#drawCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelector('.seg').addEventListener('click', function (e) { var b = e.target.closest('[data-mode]'); if (b) { st.mode = b.dataset.mode; render(); } });
  $('#send').addEventListener('click', function (e) {
    var s = e.target.closest('[data-send]'), c = e.target.closest('[data-cp]');
    if (s) { st.sent[s.dataset.send] = true; setTimeout(render, 400); }
    if (c) { copy(personText(byId(c.dataset.cp))); st.sent[c.dataset.cp] = true; render(); }
  });
  function twoTap(btn, label, ask, fn) {
    btn.addEventListener('click', function () {
      if (btn.dataset.sure !== '1') { btn.dataset.sure = '1'; btn.textContent = ask; setTimeout(function () { btn.dataset.sure = ''; btn.textContent = label; }, 5000); return; }
      btn.dataset.sure = ''; btn.textContent = label; fn();
    });
  }
  twoTap($('#undo'), 'Deshacer sorteo', '¿Seguro? Los links ya enviados siguen mostrando el resultado viejo. Tocá otra vez', function () { st.draw = null; st.sent = {}; render(); });
  twoTap($('#reset'), 'Empezar un sorteo nuevo (borra todo)', 'Tocá otra vez para borrar todo', function () {
    st.people = []; st.excl = []; st.draw = null; st.sent = {}; render(); toast('Listo, empezamos de cero');
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  render();
})();
