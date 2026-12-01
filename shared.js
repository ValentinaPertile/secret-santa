/* Lógica compartida: códigos de los links, números de Argentina, contactos .vcf y sorteo. */
(function (root) {
  'use strict';
  var K = [23, 151, 88, 201, 42, 117, 64, 233, 9, 180, 77, 140, 31, 99, 212, 5];
  function mix(x, i, s) { return x ^ K[i % 16] ^ ((s * (i + 3)) & 255); }
  function sum(arr) { return arr.reduce(function (a, x) { return (a + x) & 255; }, 0); }

  function pack(text) {
    var b = Array.from(new TextEncoder().encode(text));
    var s = Math.floor(Math.random() * 256);
    var raw = [s, sum(b)].concat(b).map(function (x, i) { return i ? mix(x, i, s) : x; });
    var bin = '';
    for (var i = 0; i < raw.length; i++) bin += String.fromCharCode(raw[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function unpack(code) {
    try {
      var t = String(code || '').trim().replace(/-/g, '+').replace(/_/g, '/');
      t += '='.repeat((4 - (t.length % 4)) % 4);
      var raw = Array.from(atob(t)).map(function (c) { return c.charCodeAt(0); });
      if (raw.length < 3) return null;
      var s = raw[0];
      var b = raw.map(function (x, i) { return i ? mix(x, i, s) : x; });
      var body = b.slice(2);
      if (sum(body) !== b[1]) return null;
      return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(body));
    } catch (e) { return null; }
  }
  // Link de cada familiar: quién regala, a quién y dónde. Ofuscado para que nadie lo lea "de casualidad"; no es cifrado fuerte.
  function encode(g, r, p) { return pack(g + '\u001f' + r + (p ? '\u001f' + p : '')); }
  function decode(code) {
    var txt = unpack(code); if (!txt) return null;
    var parts = txt.split('\u001f');
    if (parts.length < 2 || parts.length > 3 || !parts[1]) return null;
    return { g: parts[0], r: parts[1], p: parts[2] || '' };
  }

  // Lleva un número como lo guardás en la agenda al formato que pide WhatsApp: 549 + característica + número.
  function normPhone(input, area) {
    var s = String(input || '').trim();
    if (!s) return '';
    area = String(area || '').replace(/\D/g, '').replace(/^0/, '');
    var intl = s.charAt(0) === '+';
    var d = s.replace(/\D/g, '');
    if (d.indexOf('00') === 0) { d = d.slice(2); intl = true; }
    if (intl && d.indexOf('54') !== 0) return d; // número de otro país: se deja igual
    if (d.indexOf('54') === 0 && (intl || d.length >= 12)) { d = d.slice(2); if (d.charAt(0) === '9') d = d.slice(1); }
    else if (d.charAt(0) === '0') d = d.slice(1);
    if (d.length === 12) { // característica + 15 + número
      for (var L = 2; L <= 4; L++) { if (d.substr(L, 2) === '15') { d = d.slice(0, L) + d.slice(L + 2); break; } }
    }
    if (d.length === 10) return '549' + d;
    if (area) {
      if (d.indexOf('15') === 0 && d.length - 2 + area.length === 10) d = d.slice(2);
      if (d.length + area.length === 10) return '549' + area + d;
    }
    return d;
  }
  function phoneOk(n) { return /^549\d{10}$/.test(n) || (/^\d{8,15}$/.test(n) && n.indexOf('54') !== 0); }
  function prettyPhone(n) {
    var m = /^549(\d{10})$/.exec(n);
    if (!m) return n ? '+' + n : '';
    var x = m[1], L = x.indexOf('11') === 0 ? 2 : 3;
    var rest = x.slice(L);
    return '+54 9 ' + x.slice(0, L) + ' ' + rest.slice(0, rest.length - 4) + '-' + rest.slice(-4);
  }

  // Lee un archivo de contactos (.vcf) exportado desde el iPhone u otro lado.
  function qp(v) {
    try {
      var bytes = [], str = v.replace(/=\r?\n/g, '');
      for (var i = 0; i < str.length; i++) {
        if (str[i] === '=' && /^[0-9A-F]{2}$/i.test(str.substr(i + 1, 2))) { bytes.push(parseInt(str.substr(i + 1, 2), 16)); i += 2; }
        else bytes.push(str.charCodeAt(i));
      }
      return new TextDecoder('utf-8').decode(new Uint8Array(bytes));
    } catch (e) { return v; }
  }
  function unesc(v) { return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim(); }
  function parseVcf(text) {
    var un = String(text).replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\n[ \t]/g, '');
    var cards = un.split(/BEGIN:VCARD/i).slice(1), out = [];
    cards.forEach(function (c) {
      var fn = '', n = '', org = '', tels = [];
      c.split('\n').forEach(function (l) {
        var i = l.indexOf(':'); if (i < 0) return;
        var key = l.slice(0, i), up = key.toUpperCase(), val = l.slice(i + 1);
        if (/QUOTED-PRINTABLE/.test(up)) val = qp(val);
        var prop = up.split(';')[0].replace(/^ITEM\d+\./, '');
        if (prop === 'FN') fn = unesc(val);
        else if (prop === 'N') n = val.split(';').slice(0, 2).reverse().map(unesc).filter(Boolean).join(' ');
        else if (prop === 'ORG') org = unesc(val.split(';')[0]);
        else if (prop === 'TEL') tels.push({ v: val.trim(), mobile: /CELL|IPHONE|MOBILE/.test(up) });
      });
      var name = fn || n || org;
      if (!name) return;
      tels.sort(function (a, b) { return (b.mobile ? 1 : 0) - (a.mobile ? 1 : 0); });
      out.push({ name: name, phone: tels.length ? tels[0].v : '', phones: tels.map(function (t) { return t.v; }) });
    });
    return out;
  }

  // Sorteo: nadie se regala a sí mismo ni a su pareja/exclusión. Devuelve {idQueRegala: idQueRecibe} o null.
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function draw(ids, excl) {
    var bad = {};
    (excl || []).forEach(function (p) { bad[p[0] + '>' + p[1]] = 1; bad[p[1] + '>' + p[0]] = 1; });
    for (var t = 0; t < 30; t++) {
      var order = shuffle(ids.slice()), used = {}, res = {}, steps = 0;
      var bt = function (i) {
        if (i === order.length) return true;
        if (++steps > 60000) return false;
        var g = order[i];
        var opts = shuffle(ids.filter(function (r) { return r !== g && !used[r] && !bad[g + '>' + r]; }));
        for (var k = 0; k < opts.length; k++) {
          var r = opts[k]; used[r] = 1; res[g] = r;
          if (bt(i + 1)) return true;
          delete used[r]; delete res[g];
        }
        return false;
      };
      if (bt(0)) return res;
    }
    return null;
  }

  root.AI = { encode: encode, decode: decode, pack: pack, unpack: unpack, normPhone: normPhone, phoneOk: phoneOk, prettyPhone: prettyPhone, parseVcf: parseVcf, draw: draw };
})(typeof window !== 'undefined' ? window : globalThis);
