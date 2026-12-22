// LouWay Mada — menu mobile + formulaires de devis envoyés sur WhatsApp
(function () {
  // En-tête transparent sur le héros, blanc dès qu'on fait défiler la page
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-solid', window.scrollY > 24); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  var toggle = document.querySelector('.menu-toggle');
  var nav = document.getElementById('nav');
  if (toggle && nav) {
    toggle.addEventListener('click', function () {
      setMenu(!nav.classList.contains('open'));
    });
    nav.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  }
  function setMenu(open) {
    if (!toggle || !nav) return;
    nav.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Fermer le menu' : 'Ouvrir le menu');
  }

  // Menu déroulant « Services » : clic, clavier (Échap) et clic à l'extérieur
  var dd = document.querySelector('.dd-toggle');
  if (dd) {
    var setDd = function (open) { dd.setAttribute('aria-expanded', open ? 'true' : 'false'); };
    dd.addEventListener('click', function (e) {
      e.stopPropagation();
      setDd(dd.getAttribute('aria-expanded') !== 'true');
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.dropdown')) setDd(false);
    });
    dd.parentNode.addEventListener('mouseleave', function () {
      if (window.matchMedia('(min-width:901px)').matches) setDd(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (dd.getAttribute('aria-expanded') === 'true') { setDd(false); dd.focus(); }
      else if (nav && nav.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });
  }

  // Chaque formulaire .js-quote ouvre WhatsApp avec la demande déjà rédigée.
  // Le navigateur vérifie d'abord les champs obligatoires (attribut required).
  document.querySelectorAll('form.js-quote').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var number = form.getAttribute('data-wa');
      var get = function (name) {
        var el = form.elements[name];
        return el && el.value ? el.value.trim() : '';
      };

      var lines = ['*DEMANDE CLIENT – LouWay Mada*', ''];
      if (get('service')) lines.push('• Prestation : ' + get('service'));
      if (get('depart')) lines.push('• Départ : ' + get('depart'));
      if (get('destination')) lines.push('• Destination : ' + get('destination'));
      if (get('periode')) lines.push('• Dates / période : ' + get('periode'));
      if (get('jours')) lines.push('• Nombre de jours : ' + get('jours'));
      if (get('mois')) lines.push('• Durée : ' + get('mois') + ' mois');
      if (get('passagers')) lines.push('• Passagers : ' + get('passagers'));
      if (get('message')) lines.push('• Précisions : ' + get('message'));

      lines.push('', '*Contact du client*');
      if (get('nom')) lines.push('• Nom : ' + get('nom'));
      if (get('contact')) lines.push('• Interlocuteur : ' + get('contact'));
      if (get('tel')) lines.push('• Téléphone / WhatsApp : ' + get('tel'));
      if (get('email')) lines.push('• E-mail : ' + get('email'));
      lines.push('• Envoyé depuis : ' + document.title.split('|')[0].trim());

      var text = lines.join('\n');

      // 1) E-mail automatique à contact@louwaymada.com (FormSubmit, gratuit),
      //    envoyé quoi que fasse le client ensuite. keepalive : la requête part
      //    même si la page change d'onglet ou se recharge.
      var mail = new FormData();
      Array.prototype.forEach.call(form.elements, function (el) {
        if (el.name && el.value && el.type !== 'submit') mail.append(el.name, el.value.trim());
      });
      mail.append('_subject', 'DEMANDE CLIENT LouWay Mada – ' + (get('nom') || 'nouveau contact'));
      mail.append('_template', 'table');
      mail.append('_captcha', 'false');
      mail.append('page', location.href);
      if (get('email')) mail.append('_replyto', get('email'));

      // Secours Web3Forms (gratuit) : utilisé si FormSubmit est en panne,
      // ne répond pas en 10 s ou n'est pas activé. Actif dès que la clé est renseignée.
      var WEB3FORMS_KEY = '';
      var backupSent = false;
      var sendBackup = function () {
        if (!WEB3FORMS_KEY || backupSent) return;
        backupSent = true;
        var b = new FormData();
        b.append('access_key', WEB3FORMS_KEY);
        b.append('subject', 'DEMANDE CLIENT LouWay Mada – ' + (get('nom') || 'nouveau contact'));
        b.append('from_name', 'Site LouWay Mada');
        if (get('email')) b.append('replyto', get('email'));
        b.append('message', text);
        b.append('page', location.href);
        fetch('https://api.web3forms.com/submit', {
          method: 'POST', body: b, headers: { 'Accept': 'application/json' }, keepalive: true
        }).catch(function () {});
      };
      var ctl = window.AbortController ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); sendBackup(); }, 10000);
      fetch('https://formsubmit.co/ajax/contact@louwaymada.com', {
        method: 'POST', body: mail, headers: { 'Accept': 'application/json' }, keepalive: true,
        signal: ctl ? ctl.signal : undefined
      }).then(function (r) { return r.json(); })
        .then(function (j) {
          clearTimeout(timer);
          if (!j || String(j.success) !== 'true') sendBackup();
        })
        .catch(function () { clearTimeout(timer); sendBackup(); });

      // 2) Alerte WhatsApp automatique sur le téléphone du gérant (CallMeBot, gratuit).
      //    Active dès que CALLMEBOT_KEY est renseignée.
      var CALLMEBOT_KEY = '';
      if (CALLMEBOT_KEY) {
        fetch('https://api.callmebot.com/whatsapp.php?phone=' + number +
          '&apikey=' + CALLMEBOT_KEY + '&text=' + encodeURIComponent(text),
          { mode: 'no-cors', keepalive: true }).catch(function () {});
      }

      // 3) Le client peut aussi nous écrire directement sur WhatsApp.
      var url = 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
      var win = window.open(url, '_blank');
      if (!win) {                      // fenêtre bloquée : on ouvre WhatsApp dans l'onglet,
        sendBackup();                  // mais on envoie d'abord le secours (la page va changer)
        location.href = url;
      }
      var note = form.querySelector('.wa-note');
      if (!note) { note = document.createElement('p'); note.className = 'wa-note'; form.appendChild(note); }
      note.textContent = 'WhatsApp s\'ouvre : appuyez sur « Envoyer » pour nous transmettre votre demande.';
    });
  });


  // Prestation présélectionnée par l'URL (?prestation=Autre%20demande)
  var pre = new URLSearchParams(location.search).get('prestation');
  if (pre) document.querySelectorAll('select[name=service]').forEach(function (s) {
    for (var i = 0; i < s.options.length; i++) if (s.options[i].text === pre) s.selectedIndex = i;
  });
  var filters = document.querySelectorAll('.blog-filters button');
  filters.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var cat = btn.getAttribute('data-cat'), shown = 0;
      filters.forEach(function (b) { b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'); });
      document.querySelectorAll('.post-row').forEach(function (row) {
        var ok = !cat || row.getAttribute('data-cat') === cat;
        row.hidden = !ok; if (ok) shown++;
      });
      var empty = document.querySelector('.blog-empty');
      if (empty) empty.hidden = shown > 0;
    });
  });
})();

// Bandeau cookies : Google Analytics ne mesure qu'après « Accepter » (Consent Mode v2)
(function () {
  var KEY = 'lw-consent';
  var get = function () { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  var set = function (v) { try { localStorage.setItem(KEY, v); } catch (e) {} };
  var bar;
  function choose(v) {
    set(v);
    if (typeof gtag === 'function') gtag('consent', 'update', { analytics_storage: v });
    if (bar) bar.hidden = true;
  }
  function show() {
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'cookie-bar';
      bar.setAttribute('role', 'dialog');
      bar.setAttribute('aria-label', 'Cookies');
      bar.innerHTML = '<p>Nous utilisons des cookies de mesure d’audience (Google Analytics) pour savoir quelles pages vous sont utiles. Aucune publicité. <a href="/mentions-legales/">En savoir plus</a></p>' +
        '<div class="cookie-actions"><button type="button" class="btn btn-outline" data-v="denied">Refuser</button>' +
        '<button type="button" class="btn btn-primary" data-v="granted">Accepter</button></div>';
      bar.addEventListener('click', function (e) {
        var b = e.target.closest('button[data-v]');
        if (b) choose(b.getAttribute('data-v'));
      });
      document.body.appendChild(bar);
    }
    bar.hidden = false;
  }
  if (!get()) show();
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-cookie-reopen]')) { e.preventDefault(); show(); }
  });
})();

/* Minibus 3D : le script n'est chargé qu'à l'approche de la section */
(function () {
  var van = document.querySelector('[data-van3d]');
  if (!van || !('IntersectionObserver' in window)) return;
  // extrait de l'accueil : la photo suffit sur un téléphone très faible ou une connexion lente
  var c = navigator.connection || {};
  if (!van.querySelector('[data-inside]') && (navigator.deviceMemory <= 2 || c.saveData || /2g/.test(c.effectiveType || ''))) return;
  new IntersectionObserver(function (e, o) {
    if (!e.some(function (x) { return x.isIntersecting; })) return;
    o.disconnect();
    var s = document.createElement('script');
    s.src = van.getAttribute('data-van3d');
    document.body.appendChild(s);
  }, { rootMargin: '600px' }).observe(van);
})();
