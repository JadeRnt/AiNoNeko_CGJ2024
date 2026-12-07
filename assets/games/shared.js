/*
 * Utilitaires communs aux mini-jeux (memory, feu follet, flappy cat).
 *
 * - dialogue avec la page principale (le mini-jeu tourne dans une iframe) ;
 * - boucle de jeu à pas fixe (le jeu va à la même vitesse sur un écran 60 Hz, 120 Hz, 144 Hz...) ;
 * - boutons tactiles ;
 * - bandeau de message (victoire, défaite...).
 */
(function () {
    'use strict';

    var params = new URLSearchParams(location.search);
    var inFrame = window.parent && window.parent !== window;
    var isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);

    var root = document.documentElement;
    if (isTouch) root.classList.add('touch');

    // ---- CSS commun (injecté pour ne pas multiplier les fichiers) ----
    var css = [
        ':root{--padH:0px}',
        'html.touch{--padH:84px}',
        'html,body{margin:0;height:100%;overflow:hidden;overscroll-behavior:none;',
        '  -webkit-user-select:none;user-select:none;-webkit-touch-callout:none;',
        '  -webkit-tap-highlight-color:transparent;touch-action:manipulation;',
        '  font-family:system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}',
        '.mini-pad{position:fixed;left:0;right:0;bottom:0;height:var(--padH);box-sizing:border-box;',
        '  display:flex;gap:10px;padding:8px 10px calc(8px + env(safe-area-inset-bottom));',
        '  background:rgba(0,0,0,.4);touch-action:none;z-index:20}',
        '.mini-pad button{flex:1;border:0;border-radius:14px;font-size:30px;line-height:1;color:#fff;',
        '  background:rgba(255,255,255,.2);touch-action:none;cursor:pointer;font-family:inherit}',
        '.mini-pad button.on{background:rgba(255,255,255,.55)}',
        '.mini-banner{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;',
        '  justify-content:center;gap:14px;padding:20px;box-sizing:border-box;text-align:center;',
        '  background:rgba(5,15,30,.8);color:#fff;z-index:30}',
        '.mini-banner[hidden]{display:none}',
        '.mini-banner h2{margin:0;font-size:clamp(26px,7vw,48px)}',
        '.mini-banner p{margin:0;font-size:clamp(14px,3.6vw,20px);opacity:.92;max-width:34em}',
        '.mini-banner button{margin-top:6px;padding:12px 28px;font-size:20px;border:0;border-radius:12px;',
        '  background:linear-gradient(45deg,#fff,#d0e4ff);color:#0b2540;cursor:pointer}'
    ].join('\n');
    var style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);

    function post(type) {
        if (!inFrame) return;
        try { window.parent.postMessage({ source: 'ainoneko', type: type }, '*'); } catch (e) { /* rien */ }
    }

    var Mini = {
        inFrame: inFrame,
        isTouch: isTouch,
        // Niveau de difficulté (0, 1, 2...) transmis par la page principale
        round: Math.max(0, parseInt(params.get('round'), 10) || 0),
        // Disposition du clavier choisie dans les réglages : 'azerty' ou 'qwerty'
        keyboard: params.get('kb') === 'qwerty' ? 'qwerty' : 'azerty',

        // Dit à la page principale que le mini-jeu est réussi
        complete: function () { post('complete'); },
        // Demande à la page principale de fermer le mini-jeu sans l'avoir réussi
        quit: function () { post('quit'); },

        // Charge des images : { nom: 'chemin.png' } -> Promise({ nom: Image })
        loadImages: function (map) {
            var names = Object.keys(map), out = {};
            return Promise.all(names.map(function (n) {
                return new Promise(function (resolve) {
                    var img = new Image();
                    img.onload = img.onerror = function () { resolve(); };
                    img.src = map[n];
                    out[n] = img;
                });
            })).then(function () { return out; });
        },

        // Boucle à pas fixe de 1/60 s : step(ms) pour la logique, render() pour le dessin
        loop: function (step, render) {
            var STEP = 1000 / 60, acc = 0, last = performance.now();
            function frame(t) {
                var d = Math.min(100, t - last);
                last = t;
                acc += d;
                while (acc >= STEP) { step(STEP); acc -= STEP; }
                render();
                requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
        },

        // Boutons tactiles. actions : ['left','jump','right'] ; onChange(action, estAppuye)
        pad: function (actions, onChange) {
            if (!isTouch) return null;
            var symbols = { left: '◀', right: '▶', jump: '▲' };
            var el = document.createElement('div');
            el.className = 'mini-pad';
            actions.forEach(function (a) {
                var b = document.createElement('button');
                b.type = 'button';
                b.textContent = symbols[a] || a;
                b.setAttribute('aria-label', a);
                function press(e) { e.preventDefault(); b.classList.add('on'); onChange(a, true); }
                function release(e) { e.preventDefault(); b.classList.remove('on'); onChange(a, false); }
                b.addEventListener('pointerdown', press);
                b.addEventListener('pointerup', release);
                b.addEventListener('pointercancel', release);
                b.addEventListener('pointerleave', release);
                b.addEventListener('contextmenu', function (e) { e.preventDefault(); });
                el.appendChild(b);
            });
            document.body.appendChild(el);
            return el;
        },

        // Bandeau de message. Retourne { show(titre, texte, bouton, action), hide() }
        banner: function () {
            var el = document.createElement('div');
            el.className = 'mini-banner';
            el.hidden = true;
            el.innerHTML = '<h2></h2><p></p><button type="button"></button>';
            document.body.appendChild(el);
            var h = el.querySelector('h2'), p = el.querySelector('p'), b = el.querySelector('button');
            var handler = null;
            b.addEventListener('click', function () { if (handler) handler(); });
            return {
                el: el,
                show: function (title, text, buttonLabel, action) {
                    h.textContent = title || '';
                    p.textContent = text || '';
                    p.style.display = text ? '' : 'none';
                    b.textContent = buttonLabel || '';
                    b.style.display = buttonLabel ? '' : 'none';
                    handler = action || null;
                    el.hidden = false;
                },
                hide: function () { el.hidden = true; handler = null; }
            };
        }
    };

    // Échap : quitter le mini-jeu
    window.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') Mini.quit();
    });

    // Évite le défilement de la page avec les flèches / espace
    window.addEventListener('keydown', function (e) {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].indexOf(e.key) !== -1) e.preventDefault();
    });

    window.Mini = Mini;
})();
