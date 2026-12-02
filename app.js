(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var KEY = 'secret-santa-organizador-v1';
  var CITIES = [['221', 'La Plata'], ['264', 'San Juan'], ['261', 'Mendoza'], ['299', 'Neuquén']];
  var st = { ev: 'Papá Noel secreto', budget: '', place: 'San Juan', backedUp: false, area: '221', people: [], excl: [], draw: null, sent: {}, mode: 'link', tipClosed: false };
  try { var saved = JSON.parse(localStorage.getItem(KEY)); if (saved && typeof saved === 'object') Object.assign(st, saved); } catch (e) {}
  var SAFE = KEY + '-ultima-lista';
  var save = function () {
    try {
      var j = JSON.stringify(st);
      localStorage.setItem(KEY, j);
      if (st.people.length) localStorage.setItem(SAFE, j);
    } catch (e) {}
  };
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
  var uid = function () { return Math.random().toString(36).slice(2, 10); };
  var byId = function (id) { return st.people.find(function (p) { return p.id === id; }); };
  var toast = function (t) { var el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(function () { el.classList.remove('on'); }, 2000); };
  var firstName = function (n) { return String(n).trim(); };

  /* ---------- mensajes ---------- */
  var revealBase = new URL('ver.html', location.href).href.split('#')[0];
  function clean(t) { return t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); }
  function ev() { return st.ev.trim() || 'Papá Noel secreto'; }
  function place() { return (st.place || '').trim(); }

  // Textos que se pueden editar. Las palabras entre llaves se reemplazan solas.
  var DEF = {
    link: '🎅 ¡Hola {nombre}!\n\n{historia}\n\n👉 Tocá acá para ver a quién le regalás en el *{sorteo}*:\n{link}\n\n📍 Navidad en {lugar} ☀️\n💰 Presupuesto: {presupuesto}\n🎁 Los regalos se abren en Nochebuena, después del brindis 🥂\n✍️ En el paquete poné el nombre de quien lo recibe, ¡no el tuyo!\n\n🙏 Cuando lo abras, respondeme este mensaje así sé que pudiste ver el nombre.\n\n🤫 ¡Es secreto!\n\n🎄 ¡Gracias por sumarte! Nos vemos en Navidad.',
    direct: '🎅 ¡Hola {nombre}!\n\n{historia}\n\nEn el *{sorteo}* te toca regalarle a:\n\n🎁 *{regalo}*\n\n📍 Navidad en {lugar} ☀️\n💰 Presupuesto: {presupuesto}\n🎁 Los regalos se abren en Nochebuena, después del brindis 🥂\n✍️ En el paquete poné el nombre de quien lo recibe, ¡no el tuyo!\n\n🙏 Respondeme este mensaje así sé que te llegó.\n\n🤫 ¡Es secreto!\n\n🎄 ¡Gracias por sumarte! Nos vemos en Navidad.',
    invite: '🎅 *{sorteo}*\n\n👥 Participan: {participantes}\n📍 Navidad en {lugar} ☀️\n💰 Presupuesto: {presupuesto}\n\n📲 En estos días les llega por privado a quién le regalan. 🤫',
    stories: 'Este año Papá Noel se quedó sin duendes 🧝 y nos pidió una mano con los regalos. Y te eligió a vos para una misión especial.\n' +
      'El trineo de Papá Noel 🛷 pinchó una goma y no llega a repartir todo, así que nos pidió ayuda con los regalos de la familia.\n' +
      'Los renos de Papá Noel 🦌 se tomaron vacaciones y este año los regalos los repartimos nosotros.\n' +
      'Papá Noel revisó su lista 📜 y dice que te portaste tan bien que te nombró su ayudante oficial.'
  };
  var OLD_DEF = {
    link: '🎅 ¡Hola {nombre}!\n\n{historia}\n\n👉 Tocá acá para ver a quién le regalás en el *{sorteo}*:\n{link}\n\n📍 Navidad en {lugar} ☀️\n💰 Presupuesto: {presupuesto}\n\n🤫 ¡Es secreto!',
    direct: '🎅 ¡Hola {nombre}!\n\n{historia}\n\nEn el *{sorteo}* te toca regalarle a:\n\n🎁 *{regalo}*\n\n📍 Navidad en {lugar} ☀️\n💰 Presupuesto: {presupuesto}\n\n🤫 ¡Es secreto!'
  };
  st.tpl = Object.assign({}, DEF, st.tpl || {});
  ['link', 'direct'].forEach(function (k) { if (st.tpl[k] === OLD_DEF[k]) st.tpl[k] = DEF[k]; });
  // Una línea con un dato vacío (ej. sin presupuesto) no se manda.
  function fill(tpl, vals) {
    return clean(String(tpl).split('\n').filter(function (line) {
      var m = line.match(/\{(\w+)\}/g) || [];
      return !m.some(function (t) { var k = t.slice(1, -1); return k in vals && !String(vals[k]).trim(); });
    }).map(function (line) {
      return line.replace(/\{(\w+)\}/g, function (t, k) { return k in vals ? vals[k] : t; });
    }).join('\n'));
  }
  function stories() {
    var S = String(st.tpl.stories || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    return S.length ? S : [''];
  }
  // Reparte las historias: todas salen antes de que alguna se repita, en orden al azar.
  function dealStories() {
    var n = stories().length, order = [], out = {}, idx;
    var who = st.people.filter(function (p) { return !p.story; });
    while (order.length < who.length) {
      idx = []; for (var i = 0; i < n; i++) idx.push(i);
      for (var j = idx.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var t = idx[j]; idx[j] = idx[k]; idx[k] = t; }
      order = order.concat(idx);
    }
    who.forEach(function (p, i) { out[p.id] = order[i]; });
    return out;
  }
  function story(p) {
    if (p.story) return p.story;
    var S = stories();
    var i = st.draw && st.draw.story && st.draw.story[p.id] != null ? st.draw.story[p.id] : p.id.charCodeAt(0);
    return S[i % S.length];
  }
  function baseVals() { return { sorteo: ev(), lugar: place(), presupuesto: st.budget.trim() }; }
  function inviteText() {
    var v = baseVals(); v.participantes = st.people.map(function (p) { return p.name; }).join(', ');
    return fill(st.tpl.invite, v);
  }
  function personText(p, mode) {
    var r = byId(st.draw.pairs[p.id]), v = baseVals();
    v.nombre = firstName(p.name); v.historia = story(p); v.regalo = r.name;
    v.link = revealBase + '#' + st.draw.codes[p.id];
    return fill((mode || st.mode) === 'direct' ? st.tpl.direct : st.tpl.link, v);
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
      if (p.story) ph += '<small>📖 Historia elegida</small>';
      return '<li><div class="who"><b>' + esc(p.name) + '</b>' + ph + '</div>' +
        '<button class="iconbtn" type="button" data-edit="' + esc(p.id) + '" aria-label="Editar ' + esc(p.name) + '">✎</button>' +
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
    $('#backupCard').hidden = !st.people.length;
    if (st.people.length) $('#backupWa').href = waUrl('', '💾 Copia de seguridad del ' + ev() + ' (' + st.people.length + ' personas).\n\nSi se borra la app, tocá este link y vuelve todo, con todo lo que cargaste:\n' + backupLink());
    $('#backupDone').hidden = !st.backedUp;
    if (curTab) tplPreview();
    $('#installTip').hidden = st.tipClosed || window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    save();
  }

  /* ---------- datos ---------- */
  $('#area').innerHTML = CITIES.map(function (c) { return '<option value="' + c[0] + '">' + c[1] + ' (' + c[0] + ')</option>'; }).join('');
  $('#pArea').innerHTML = $('#area').innerHTML;
  if (!CITIES.some(function (c) { return c[0] === st.area; })) st.area = '221';
  ['ev', 'budget', 'place', 'area'].forEach(function (k) {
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
    var locked = !!st.draw && !!p;
    ['#pName', '#pPhone', '#pArea'].forEach(function (x) { $(x).disabled = locked; });
    $('#lockNote').hidden = !locked;
    var S = stories(), cur = p && p.story ? p.story : '';
    $('#pStory').innerHTML = '<option value="">🎲 Al azar (una de la lista)</option>' +
      S.map(function (x, i) { return '<option value="' + i + '">' + esc(x.length > 60 ? x.slice(0, 58) + '…' : x) + '</option>'; }).join('') +
      '<option value="custom">✏️ Escribir una especial</option>';
    var idx = S.indexOf(cur);
    $('#pStory').value = !cur ? '' : (idx >= 0 ? String(idx) : 'custom');
    $('#pStoryTxt').value = idx < 0 ? cur : '';
    $('#pStoryTxt').hidden = $('#pStory').value !== 'custom';
    $('#addErr').hidden = true; prev();
    $('#dlgAdd').showModal(); if (!locked) setTimeout(function () { $('#pName').focus(); }, 50);
  }
  $('#pStory').addEventListener('change', function () { var c = this.value === 'custom'; $('#pStoryTxt').hidden = !c; if (c) $('#pStoryTxt').focus(); });
  function chosenStory() {
    var v = $('#pStory').value;
    if (v === 'custom') return $('#pStoryTxt').value.trim();
    if (v === '') return '';
    return stories()[+v] || '';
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
    if (editing) { var p = byId(editing); p.story = chosenStory(); if (!st.draw) { p.name = name; p.raw = raw; p.phone = phone; p.area = area; } }
    else st.people.push({ id: uid(), name: name, raw: raw, phone: phone, area: area, story: chosenStory() });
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
    st.people.forEach(function (p) { codes[p.id] = AI.encode(p.name, byId(pairs[p.id]).name, place()); });
    st.draw = { pairs: pairs, codes: codes, story: dealStories(), at: Date.now() }; st.sent = {}; st.backedUp = false;
    render(); toast('¡Sorteo hecho!');
    $('#drawCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('#reStory').addEventListener('click', function () {
    st.draw.story = dealStories(); render();
    toast('Listo: ' + Math.min(stories().length, st.people.length) + ' historias distintas repartidas');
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
  twoTap($('#reset'), 'Empezar un sorteo nuevo (borra todo)', '⚠️ Se borran todas las personas. Tocá otra vez para confirmar', function () {
    st.people = []; st.excl = []; st.draw = null; st.sent = {}; render(); toast('Listo, empezamos de cero'); offerSafe();
  });

  /* ---------- editar mensajes ---------- */
  var LABEL = { nombre: 'Nombre', historia: 'Historia', link: 'Link', regalo: 'A quién le regala', sorteo: 'Nombre del sorteo', lugar: 'Lugar', presupuesto: 'Presupuesto', participantes: 'Participantes' };
  var TABS = {
    link: { chips: ['nombre', 'historia', 'link', 'sorteo', 'lugar', 'presupuesto'], need: 'link', help: 'El mensaje cuando elegís mandar el link secreto. Tocá un botón de abajo para sumar un dato donde está el cursor.' },
    direct: { chips: ['nombre', 'historia', 'regalo', 'sorteo', 'lugar', 'presupuesto'], need: 'regalo', help: 'El mensaje cuando elegís mandar el nombre directo en el WhatsApp.' },
    invite: { chips: ['sorteo', 'participantes', 'lugar', 'presupuesto'], help: 'El aviso para el grupo familiar.' },
    stories: { chips: [], help: 'Una historia por renglón. Al sortear, a cada persona le toca una distinta. Podés agregar, borrar o cambiar las que quieras.' }
  };
  var curTab = 'link';
  function sampleVals() {
    var p = st.draw && st.people[0], r = p && byId(st.draw.pairs[p.id]);
    var v = baseVals();
    v.nombre = p ? firstName(p.name) : 'Abuela';
    v.historia = p ? story(p) : stories()[0];
    v.regalo = r ? r.name : 'Tío Juan';
    v.link = revealBase + (p ? '#' + st.draw.codes[p.id] : '#…');
    v.participantes = st.people.map(function (x) { return x.name; }).join(', ') || 'Abuela, Tío Juan, Marta';
    return v;
  }
  function tplPreview() {
    var t = st.tpl[curTab], v = sampleVals();
    $('#tplPrev').textContent = curTab === 'stories' ? stories().map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n\n') : (fill(t, v) || '(vacío)');
    var need = TABS[curTab].need, w = $('#tplWarn');
    if (need && String(t).indexOf('{' + need + '}') < 0) { w.textContent = 'Ojo: falta {' + need + '}. Sin eso no van a saber a quién le regalan. Tocá "' + LABEL[need] + '" para sumarlo.'; w.hidden = false; }
    else w.hidden = true;
  }
  function showTab(t) {
    curTab = t;
    Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) { b.setAttribute('aria-selected', String(b.dataset.t === t)); });
    $('#tplHelp').textContent = TABS[t].help;
    $('#tpl').value = st.tpl[t];
    $('#chips').innerHTML = TABS[t].chips.map(function (k) { return '<button type="button" data-k="' + k + '">＋ ' + LABEL[k] + '</button>'; }).join('');
    tplPreview();
  }
  document.querySelector('.tabs').addEventListener('click', function (e) { var b = e.target.closest('[data-t]'); if (b) showTab(b.dataset.t); });
  $('#tpl').addEventListener('input', function () { st.tpl[curTab] = this.value; render(); tplPreview(); });
  $('#chips').addEventListener('mousedown', function (e) { e.preventDefault(); });
  $('#chips').addEventListener('click', function (e) {
    var b = e.target.closest('[data-k]'); if (!b) return;
    var ta = $('#tpl'), tok = '{' + b.dataset.k + '}';
    var a = ta.selectionStart == null ? ta.value.length : ta.selectionStart, z = ta.selectionEnd == null ? a : ta.selectionEnd;
    ta.value = ta.value.slice(0, a) + tok + ta.value.slice(z);
    ta.focus(); ta.selectionStart = ta.selectionEnd = a + tok.length;
    st.tpl[curTab] = ta.value; render(); tplPreview();
  });
  twoTap($('#tplReset'), 'Volver al texto original', 'Tocá otra vez para volver al original', function () {
    st.tpl[curTab] = DEF[curTab]; showTab(curTab); render(); toast('Listo, volvió el texto original');
  });
  showTab('link');

  /* ---------- copia de seguridad ---------- */
  var appBase = new URL('./', location.href).href.split('#')[0];
  function backupLink() {
    var data = { v: 1, ev: st.ev, budget: st.budget, place: st.place, area: st.area, mode: st.mode,
      people: st.people.map(function (p) { return [p.id, p.name, p.phone || '', p.area || '', p.story || '']; }),
      excl: st.excl, sent: st.sent, tpl: st.tpl,
      draw: st.draw ? { pairs: st.draw.pairs, story: st.draw.story, at: st.draw.at } : null };
    return appBase + '#copia-' + AI.pack(JSON.stringify(data));
  }
  function readBackup(text) {
    var m = /#copia-([A-Za-z0-9_-]+)/.exec(String(text || '')); if (!m) return null;
    try { var d = JSON.parse(AI.unpack(m[1])); return d && d.v === 1 && Array.isArray(d.people) ? d : null; } catch (e) { return null; }
  }
  function applyBackup(d) {
    st.ev = d.ev || st.ev; st.budget = d.budget || ''; st.place = d.place || ''; st.area = d.area || st.area; st.mode = d.mode || 'link';
    st.people = d.people.map(function (a) { return { id: a[0], name: a[1], phone: a[2], raw: a[2], area: a[3], story: a[4] || '' }; });
    st.excl = d.excl || []; st.sent = d.sent || {};
    st.tpl = Object.assign({}, DEF, d.tpl || {}); if (curTab) showTab(curTab);
    st.draw = null;
    if (d.draw && d.draw.pairs) {
      var codes = {};
      st.people.forEach(function (p) { var r = byId(d.draw.pairs[p.id]); if (r) codes[p.id] = AI.encode(p.name, r.name, place()); });
      st.draw = { pairs: d.draw.pairs, codes: codes, story: d.draw.story || {}, at: d.draw.at };
    }
    st.backedUp = true;
    ['ev', 'budget', 'place', 'area'].forEach(function (k) { $('#' + k).value = st[k]; });
    render(); toast('¡Sorteo recuperado!');
  }
  $('#backupWa').addEventListener('click', function () { st.backedUp = true; setTimeout(render, 400); });
  function offerSafe() {
    if (st.people.length) return;
    var snap = null; try { snap = JSON.parse(localStorage.getItem(SAFE)); } catch (e) {}
    if (!snap || !snap.people || !snap.people.length) return;
    $('#restoreTxt').textContent = 'Encontré tu última lista guardada: ' + snap.people.length + ' personas' + (snap.draw ? ', con el sorteo hecho' : '') + '. ¿La recuperás?';
    $('#restoreBar').hidden = false;
    $('#restoreYes').onclick = function () {
      Object.assign(st, snap); st.tpl = Object.assign({}, DEF, snap.tpl || {});
      ['ev', 'budget', 'place', 'area'].forEach(function (k) { $('#' + k).value = st[k] || ''; });
      showTab(curTab); $('#restoreBar').hidden = true; render(); toast('¡Lista recuperada!');
    };
    $('#restoreNo').onclick = function () { $('#restoreBar').hidden = true; };
  }
  var pending = readBackup(location.hash);
  if (pending) {
    history.replaceState(null, '', location.pathname);
    $('#restoreTxt').textContent = 'Encontré una copia del ' + (pending.ev || 'sorteo') + ' con ' + pending.people.length + ' personas' + (pending.draw ? ' y el sorteo ya hecho' : '') + '.';
    $('#restoreBar').hidden = false;
    $('#restoreYes').addEventListener('click', function () { applyBackup(pending); $('#restoreBar').hidden = true; });
    $('#restoreNo').addEventListener('click', function () { $('#restoreBar').hidden = true; });
  }
  $('#openRestore').addEventListener('click', function () { $('#restoreIn').value = ''; $('#restoreErr').hidden = true; $('#dlgRestore').showModal(); });
  $('#restoreCancel').addEventListener('click', function () { $('#dlgRestore').close(); });
  $('#restoreOk').addEventListener('click', function () {
    var d = readBackup($('#restoreIn').value);
    if (!d) { $('#restoreErr').hidden = false; return; }
    $('#dlgRestore').close(); applyBackup(d);
  });

  /* ---------- cargar varios de una ---------- */
  $('#openBulk').addEventListener('click', function () { $('#bulkIn').value = ''; $('#dlgBulk').showModal(); });
  $('#bulkCancel').addEventListener('click', function () { $('#dlgBulk').close(); });
  $('#bulkOk').addEventListener('click', function () {
    var added = 0, skipped = [];
    $('#bulkIn').value.split('\n').forEach(function (line) {
      line = line.trim(); if (!line) return;
      var m = /^(.*?)[\s,;:–-]*(\+?[\d][\d\s().-]{5,})$/.exec(line);
      var name = (m ? m[1] : line).trim(), raw = m ? m[2].trim() : '';
      if (!name) return;
      if (st.people.some(function (p) { return p.name.toLowerCase() === name.toLowerCase(); })) { skipped.push(name); return; }
      st.people.push({ id: uid(), name: name, raw: raw, phone: AI.normPhone(raw, st.area), area: '' });
      added++;
    });
    $('#dlgBulk').close(); render();
    toast(added ? 'Agregaste ' + added + (skipped.length ? ' (ya estaban: ' + skipped.join(', ') + ')' : '') : 'No agregaste a nadie nuevo');
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () {});
  render();
  if (!pending) offerSafe();
})();
