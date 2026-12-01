/* ════════════════════════════════════════════════════════════════
   HebraTech — Mensajes del sistema (cliente, operario, admin)
   Se usa junto a static/css/feedback.css.

   API (window.HT):
     HT.notify({ type, title, message, items, action, icon, duration, delay, sticky })
         Aviso flotante. type: success | error | warning | info
         action: { label, href }  |  { label, modal: '#idModal' }  |  { label, onClick }
     HT.dismiss(el)                      Cierra un aviso flotante.
     HT.banner(host, opts)               Aviso dentro de un formulario o modal (host = elemento).
     HT.clearBanner(host)
     HT.fieldError(input, msg)           Marca un campo con error (y pone el texto si hay contenedor).
     HT.clearFieldErrors(formOrEl)
     HT.errorFrom(data, fallback)        Texto de error de una respuesta JSON (error | mensaje | message | detail).
     HT.flash()                          Convierte los mensajes de Django (#ht-flash) en avisos.

   Mensajes de Django: si el texto trae un salto de línea, la primera línea es el
   título y el resto el detalle:   messages.error(request, 'No se pudo X\nPorque Y.')

   Todo el texto se inserta con textContent (nunca innerHTML).
   ════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var HT = root.HT = root.HT || {};

  var ICONS = {
    success: 'bi-check-circle-fill',
    error: 'bi-exclamation-octagon-fill',
    warning: 'bi-exclamation-triangle-fill',
    info: 'bi-info-circle-fill'
  };
  var DURATION = { success: 5000, info: 5500, warning: 7000, error: 9000 };
  var MAX_VISIBLE = 4;

  function norm(type) {
    type = String(type || 'info').toLowerCase();
    if (type === 'danger') type = 'error';
    return ICONS[type] ? type : 'info';
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null && text !== '') n.textContent = text;
    return n;
  }

  function stack() {
    var s = document.getElementById('htFeedbackStack');
    if (!s) {
      s = el('div', 'ht-fb-stack');
      s.id = 'htFeedbackStack';
      s.setAttribute('role', 'region');
      s.setAttribute('aria-label', 'Notificaciones');
      document.body.appendChild(s);
    }
    return s;
  }

  function openModal(target) {
    var node = typeof target === 'string'
      ? document.querySelector(target.charAt(0) === '#' ? target : '#' + target)
      : target;
    if (node && root.bootstrap && root.bootstrap.Modal) root.bootstrap.Modal.getOrCreateInstance(node).show();
  }

  // Construye el aviso. `inline` = dentro de un formulario (sin cierre, sin hilo).
  function build(o, inline) {
    var type = norm(o.type);
    var title = o.title;
    var message = o.message;
    var items = o.items || [];

    if (!title) {
      if (type === 'error' || items.length) {
        title = type === 'error' ? 'No se pudo completar' : 'Revisa esto';
      } else {
        title = message;     // aviso corto: el mensaje hace de título
        message = '';
      }
    }

    var node = el('div', 'ht-fb ht-fb--' + type + (inline ? ' ht-fb--inline' : ''));
    node.setAttribute('role', type === 'error' || type === 'warning' ? 'alert' : 'status');

    var icon = el('i', 'bi ' + (o.icon || ICONS[type]) + ' ht-fb__icon');
    icon.setAttribute('aria-hidden', 'true');
    node.appendChild(icon);

    var body = el('div', 'ht-fb__body');
    if (title) body.appendChild(el('p', 'ht-fb__title', title));
    if (message) body.appendChild(el('p', 'ht-fb__msg', message));
    if (items.length) {
      var ul = el('ul', 'ht-fb__list');
      items.forEach(function (t) { ul.appendChild(el('li', '', t)); });
      body.appendChild(ul);
    }
    if (o.action && o.action.label) {
      var a = o.action, btn;
      if (a.href) {
        btn = el('a', 'ht-fb__action', a.label);
        btn.href = a.href;
      } else {
        btn = el('button', 'ht-fb__action', a.label);
        btn.type = 'button';
        btn.addEventListener('click', function () {
          if (a.modal) openModal(a.modal);
          if (typeof a.onClick === 'function') a.onClick();
          if (!inline) HT.dismiss(node);
        });
      }
      body.appendChild(btn);
    }
    node.appendChild(body);
    return node;
  }

  HT.notify = function (o) {
    o = o || {};
    if (o.delay) {
      var d = o.delay;
      o = Object.assign({}, o, { delay: 0 });
      setTimeout(function () { HT.notify(o); }, d);
      return null;
    }

    var type = norm(o.type);
    var node = build(o, false);
    node.classList.add('ht-fb--enter');

    var close = el('button', 'ht-fb__close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Cerrar aviso');
    close.innerHTML = '<i class="bi bi-x-lg" aria-hidden="true"></i>';
    close.addEventListener('click', function () { HT.dismiss(node); });
    node.appendChild(close);

    var host = stack();
    while (host.children.length >= MAX_VISIBLE) host.removeChild(host.firstChild);
    host.appendChild(node);

    var duration = o.sticky ? 0 : (o.duration != null ? o.duration : DURATION[type]);
    if (duration > 0) {
      var thread = el('span', 'ht-fb__thread');
      thread.setAttribute('aria-hidden', 'true');
      thread.style.setProperty('--dur', duration + 'ms');
      node.appendChild(thread);

      var remaining = duration, startedAt = 0, timer = null;
      var start = function () {
        startedAt = Date.now();
        timer = setTimeout(function () { HT.dismiss(node); }, remaining);
      };
      var pause = function () {
        if (timer == null) return;
        clearTimeout(timer); timer = null;
        remaining -= Date.now() - startedAt;
        thread.style.animationPlayState = 'paused';
      };
      var resume = function () {
        if (timer != null) return;
        thread.style.animationPlayState = 'running';
        start();
      };
      node.addEventListener('mouseenter', pause);
      node.addEventListener('mouseleave', resume);
      node.addEventListener('focusin', pause);
      node.addEventListener('focusout', resume);
      start();
    }
    return node;
  };

  HT.dismiss = function (node) {
    if (!node || !node.parentNode || node.classList.contains('ht-fb--leave')) return;
    node.classList.remove('ht-fb--enter');
    node.classList.add('ht-fb--leave');
    var gone = function () { if (node.parentNode) node.parentNode.removeChild(node); };
    node.addEventListener('animationend', gone, { once: true });
    setTimeout(gone, 260);   // por si el navegador reduce el movimiento
  };

  // ── Aviso dentro de un formulario / modal ──
  HT.banner = function (host, o) {
    if (!host) return null;
    var built = build(o || {}, true);
    host.className = (host.className.replace(/\bht-fb[\w-]*\b/g, '').replace(/\bd-none\b/g, '') + ' ' + built.className)
      .replace(/\s+/g, ' ').trim();
    host.setAttribute('role', built.getAttribute('role'));
    while (host.firstChild) host.removeChild(host.firstChild);
    while (built.firstChild) host.appendChild(built.firstChild);
    return host;
  };

  HT.clearBanner = function (host) {
    if (!host) return;
    host.className = host.className.replace(/\bht-fb[\w-]*\b/g, '').replace(/\s+/g, ' ').trim() + ' d-none';
    host.removeAttribute('role');
    while (host.firstChild) host.removeChild(host.firstChild);
  };

  // ── Errores de campo ──
  HT.fieldError = function (input, msg) {
    if (!input) return;
    input.classList.add('is-invalid');
    var scope = input.closest('.input-group, .ht-form-group, .mb-3, .col-12, [class*="col-"]') || input.parentElement;
    var slot = scope && scope.querySelector('.invalid-feedback, .ht-field-error');
    if (slot && msg) slot.textContent = msg;
  };

  HT.clearFieldErrors = function (scope) {
    if (!scope) return;
    scope.querySelectorAll('.is-invalid').forEach(function (n) { n.classList.remove('is-invalid'); });
    scope.querySelectorAll('.ht-field-error').forEach(function (n) { n.textContent = ''; });
  };

  // ── Texto de error de una respuesta JSON del servidor ──
  HT.errorFrom = function (data, fallback) {
    if (data && typeof data === 'object') {
      var t = data.error || data.mensaje || data.message || data.detail;
      if (typeof t === 'string' && t) return t;
    }
    return fallback || 'Ocurrió un problema. Intenta de nuevo.';
  };

  // ── Mensajes de Django → avisos ──
  var TAGS = { success: 'success', error: 'error', danger: 'error', warning: 'warning', info: 'info', debug: 'info' };

  function splitText(text) {
    text = String(text || '').trim();
    var i = text.indexOf('\n');
    if (i < 0) return { title: '', message: text };
    return { title: text.slice(0, i).trim(), message: text.slice(i + 1).trim() };
  }

  HT.flash = function () {
    var tag = document.getElementById('ht-flash');
    if (!tag) return;
    var list = [];
    try { list = JSON.parse(tag.textContent || '[]'); } catch (e) { list = []; }
    tag.parentNode.removeChild(tag);
    if (!list.length) return;

    var errors = [], others = [];
    list.forEach(function (m) {
      var type = 'info';
      String(m.tag || '').split(/\s+/).some(function (t) { if (TAGS[t]) { type = TAGS[t]; return true; } return false; });
      var parts = splitText(m.text);
      if (type === 'error') errors.push(parts); else others.push({ type: type, parts: parts });
    });

    var delay = 0;
    // Varios errores a la vez (p. ej. un formulario con campos vacíos): un solo aviso con lista
    if (errors.length > 1) {
      HT.notify({
        type: 'error',
        title: 'Revisa estos datos',
        items: errors.map(function (p) { return p.title && p.message ? p.title + '. ' + p.message : (p.title || p.message); }),
        delay: delay
      });
      delay += 140;
    } else if (errors.length === 1) {
      HT.notify({ type: 'error', title: errors[0].title, message: errors[0].message, delay: delay });
      delay += 140;
    }
    others.forEach(function (n) {
      HT.notify({ type: n.type, title: n.parts.title, message: n.parts.message, delay: delay });
      delay += 140;
    });
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', HT.flash);
  else HT.flash();
})(window);