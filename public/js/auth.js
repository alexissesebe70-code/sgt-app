/* =========================================================
   SELEX — Authentification Firebase
   ---------------------------------------------------------
   Écran de connexion, garde de session, déconnexion et jeton
   d'accès pour l'API. Le mot de passe est vérifié par Firebase :
   il ne transite jamais par nos serveurs ni n'est stocké ici.
   ========================================================= */
(function () {
  'use strict';

  var CONFIG = {
    apiKey: 'AIzaSyDdGzbtHzDYFzdgW740tHO1YKC8gzmiHWc',
    authDomain: 'sgt-app-5bc86.firebaseapp.com',
    projectId: 'sgt-app-5bc86',
    storageBucket: 'sgt-app-5bc86.firebasestorage.app',
    messagingSenderId: '614994686872',
    appId: '1:614994686872:web:2740ebdfb3f9d3effef1ed'
  };

  var MESSAGES = {
    'auth/invalid-email': 'Cette adresse e-mail n’est pas valide.',
    'auth/user-disabled': 'Ce compte a été désactivé.',
    'auth/user-not-found': 'Aucun compte ne correspond à cette adresse.',
    'auth/wrong-password': 'Mot de passe incorrect.',
    'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
    'auth/invalid-login-credentials': 'Adresse e-mail ou mot de passe incorrect.',
    'auth/too-many-requests': 'Trop de tentatives. Patientez quelques minutes avant de réessayer.',
    'auth/network-request-failed': 'Connexion au réseau impossible. Vérifiez votre connexion Internet.',
    'auth/missing-password': 'Saisissez votre mot de passe.',
    'auth/operation-not-allowed': 'La connexion par e-mail n’est pas activée sur ce projet Firebase.'
  };

  function messageErreur(err) {
    if (!err) return 'Connexion impossible.';
    if (err.code && MESSAGES[err.code]) return MESSAGES[err.code];
    if (err.message && /compte|autoris|désactiv/i.test(err.message)) return err.message;
    return 'Connexion impossible. Réessayez.';
  }

  var auth = null;
  var appFirebase = null;
  var utilisateurApp = null;   // compte applicatif renvoyé par /api/session
  var promesseInit = null;

  /* ---------------- Chargement du SDK ---------------- */
  function chargerSdk() {
    if (window.firebase && window.firebase.auth) return Promise.resolve();
    if (!window.__sgtSdk) {
      window.__sgtSdk = new Promise(function (resolve, reject) {
        var urls = [
          'https://www.gstatic.com/firebasejs/13.4.0/firebase-app-compat.js',
          'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth-compat.js'
        ];
        var i = 0;
        var suivant = function () {
          if (i >= urls.length) return resolve();
          var s = document.createElement('script');
          s.src = urls[i++];
          s.onload = suivant;
          s.onerror = function () { reject(new Error('sdk')); };
          document.head.appendChild(s);
        };
        suivant();
      });
    }
    return window.__sgtSdk;
  }

  function init() {
    if (promesseInit) return promesseInit;
    promesseInit = chargerSdk().then(function () {
      if (!window.firebase.apps.length) {
        appFirebase = window.firebase.initializeApp(CONFIG);
      } else {
        appFirebase = window.firebase.app();
      }
      auth = window.firebase.auth();
      return auth.setPersistence(window.firebase.auth.Auth.Persistence.LOCAL).catch(function () { });
    });
    return promesseInit;
  }

  /* ---------------- Appels API ---------------- */
  function jeton() {
    var u = auth && auth.currentUser;
    if (!u) return Promise.reject(new Error('non_authentifie'));
    return u.getIdToken();
  }

  function appelApi(chemin, options) {
    options = options || {};
    return jeton().then(function (token) {
      var entetes = Object.assign({}, options.headers || {});
      entetes['Authorization'] = 'Bearer ' + token;
      if (options.body && !entetes['Content-Type']) entetes['Content-Type'] = 'application/json';
      return fetch(chemin, Object.assign({}, options, { headers: entetes }));
    });
  }

  /* ---------------- Session applicative ---------------- */
  function ouvrirSession(force) {
    if (utilisateurApp && !force) return Promise.resolve(utilisateurApp);
    return appelApi('api/session', { method: 'POST' }).then(function (res) {
      return res.json().then(function (json) {
        if (!res.ok) {
          var e = new Error(json.message || 'Accès refusé.');
          e.code = json.erreur;
          throw e;
        }
        utilisateurApp = json.utilisateur;
        return utilisateurApp;
      });
    });
  }

  /* ---------------- Écran de connexion ---------------- */
  function ecranConnexion(message) {
    var existant = document.getElementById('authScreen');
    if (existant) existant.remove();

    var logo = new URL('images/logo-selex.png', document.baseURI).href;
    var el = document.createElement('div');
    el.className = 'auth-screen';
    el.id = 'authScreen';
    el.innerHTML =
      '<div class="auth-card">' +
        '<img class="auth-logo" src="' + logo + '" alt="Logo SELEX GÉNÉRAL TRADING">' +
        '<div class="auth-eyebrow">Espace sécurisé</div>' +
        '<h1 class="auth-title">SELEX GÉNÉRAL TRADING</h1>' +
        '<p class="auth-sub">Commerce Général · Import-Export &amp; Logistique</p>' +
        '<form class="auth-form" id="authForm" autocomplete="on" novalidate>' +
          '<div class="field">' +
            '<label for="authEmail">Adresse e-mail</label>' +
            '<input id="authEmail" name="email" type="email" autocomplete="username" ' +
              'inputmode="email" placeholder="vous@exemple.com" required>' +
          '</div>' +
          '<div class="field">' +
            '<label for="authPassword">Mot de passe</label>' +
            '<div class="auth-pass">' +
              '<input id="authPassword" name="password" type="password" autocomplete="current-password" ' +
                'placeholder="••••••••" required>' +
              '<button type="button" class="auth-eye" id="authEye" aria-label="Afficher le mot de passe">' +
                '<i class="fa-solid fa-eye"></i></button>' +
            '</div>' +
          '</div>' +
          '<div class="auth-alert" id="authAlert" role="alert" hidden></div>' +
          '<button class="btn btn-gold auth-submit" id="authSubmit" type="submit">' +
            '<i class="fa-solid fa-arrow-right-to-bracket"></i> Se connecter</button>' +
        '</form>' +
        '<button type="button" class="auth-link" id="authForgot">Mot de passe oublié ?</button>' +
        '<div class="auth-foot">' +
          '<i class="fa-solid fa-lock"></i> Connexion sécurisée par Firebase' +
          '<br>Kinshasa — RDC' +
        '</div>' +
      '</div>';

    document.body.appendChild(el);
    document.documentElement.classList.add('auth-locked');
    /* Masque l'interface derrière l'écran de connexion.
       Une classe dédiée (et non :has()) : html2pdf.js plante sur :has(). */
    document.body.classList.add('auth-screen-open');
    requestAnimationFrame(function () { el.classList.add('show'); });

    var form = el.querySelector('#authForm');
    var champEmail = el.querySelector('#authEmail');
    var champPass = el.querySelector('#authPassword');
    var alerte = el.querySelector('#authAlert');
    var bouton = el.querySelector('#authSubmit');

    function afficher(msg, kind) {
      alerte.hidden = false;
      alerte.className = 'auth-alert' + (kind === 'ok' ? ' ok' : '');
      alerte.innerHTML = '<i class="fa-solid ' +
        (kind === 'ok' ? 'fa-circle-check' : 'fa-circle-exclamation') + '"></i><span></span>';
      alerte.querySelector('span').textContent = msg;
    }

    if (message) afficher(message);

    setTimeout(function () { champEmail.focus(); }, 420);

    el.querySelector('#authEye').onclick = function () {
      var visible = champPass.type === 'text';
      champPass.type = visible ? 'password' : 'text';
      this.innerHTML = '<i class="fa-solid ' + (visible ? 'fa-eye' : 'fa-eye-slash') + '"></i>';
      this.setAttribute('aria-label', visible ? 'Afficher le mot de passe' : 'Masquer le mot de passe');
    };

    el.querySelector('#authForgot').onclick = function () {
      var email = (champEmail.value || '').trim();
      if (!email) {
        afficher('Saisissez d’abord votre adresse e-mail.');
        champEmail.focus();
        return;
      }
      var texte = this;
      texte.disabled = true;
      auth.sendPasswordResetEmail(email)
        .then(function () {
          afficher('Un e-mail de réinitialisation vient d’être envoyé à ' + email + '.', 'ok');
        })
        .catch(function (err) { afficher(messageErreur(err)); })
        .then(function () { texte.disabled = false; });
    };

    form.onsubmit = function (e) {
      e.preventDefault();
      alerte.hidden = true;
      var email = (champEmail.value || '').trim();
      var motDePasse = champPass.value || '';
      if (!email || !motDePasse) {
        afficher('Renseignez votre adresse e-mail et votre mot de passe.');
        (!email ? champEmail : champPass).focus();
        return;
      }
      bouton.disabled = true;
      bouton.innerHTML = '<span class="spinner"></span> Connexion…';

      auth.signInWithEmailAndPassword(email, motDePasse)
        .then(function () { return ouvrirSession(true); })
        .then(function () {
          el.classList.remove('show');
          document.documentElement.classList.remove('auth-locked');
          document.body.classList.remove('auth-screen-open');
          setTimeout(function () { el.remove(); }, 320);
          try {
            var cible = sessionStorage.getItem('sgt.retour');
            sessionStorage.removeItem('sgt.retour');
            if (cible && cible !== location.pathname + location.search) {
              location.replace(cible);
              return;
            }
          } catch (err) { }
          location.reload();
        })
        .catch(function (err) {
          bouton.disabled = false;
          bouton.innerHTML = '<i class="fa-solid fa-arrow-right-to-bracket"></i> Se connecter';
          if (err && (err.code === 'compte_non_autorise' || err.code === 'compte_desactive' || err.code === 'compte_inconnu')) {
            afficher(err.message);
            auth.signOut();
            return;
          }
          afficher(messageErreur(err));
        });
    };

    return el;
  }

  /* ---------------- Garde de session ----------------
     À appeler en tête de chaque page : résout dès que l'utilisateur
     est authentifié, sinon affiche l'écran de connexion et laisse la
     promesse en attente (aucune donnée n'est chargée avant). */
  var promesseSession = null;
  var connexionResolue = null;

  function exigerSession() {
    if (utilisateurApp) return Promise.resolve(utilisateurApp);
    if (promesseSession) return promesseSession;

    promesseSession = new Promise(function (resolve) {
      connexionResolue = resolve;
    });

    init()
      .then(function () {
        return auth.onAuthStateChanged(function (u) {
          if (!u) {
            ecranConnexion();
            return;
          }
          ouvrirSession().then(function (compte) {
            if (connexionResolue) connexionResolue(compte);
            connexionResolue = null;
          }).catch(function (err) {
            ecranConnexion(err.message || 'Accès refusé.');
            if (/\b(refus|autoris|désactiv)/i.test(err.message || '') || err.code) {
              auth.signOut();
            }
          });
        });
      })
      .catch(function () {
        ecranConnexion('Le service de connexion est momentanément indisponible.');
      });

    return promesseSession;
  }

  /* ---------------- Déconnexion ---------------- */
  function deconnexion() {
    var finir = function () {
      utilisateurApp = null;
      promesseSession = null;
      location.replace('index.html');
    };
    var p = appelApi('api/deconnexion', { method: 'POST' }).catch(function () { });
    p.then(function () { return auth.signOut(); }).then(finir, finir);
  }

  /* ---------------- Divers ---------------- */
  function role() { return utilisateurApp ? utilisateurApp.role : 'lecture seule'; }
  function nomAffiche() {
    if (!utilisateurApp) return '';
    return utilisateurApp.nom || utilisateurApp.email.split('@')[0];
  }
  function peutEcrire() {
    return !!utilisateurApp && (utilisateurApp.role === 'admin' || utilisateurApp.role === 'gestionnaire');
  }

  window.SGT_AUTH = {
    init: init,
    exigerSession: exigerSession,
    jeton: jeton,
    appelApi: appelApi,
    deconnexion: deconnexion,
    ecranConnexion: ecranConnexion,
    utilisateur: function () { return utilisateurApp; },
    role: role,
    nomAffiche: nomAffiche,
    peutEcrire: peutEcrire,
    rechargerSession: function () { return ouvrirSession(true); }
  };
})();
