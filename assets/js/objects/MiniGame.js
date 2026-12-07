/*
 * Affiche un mini-jeu en plein écran par-dessus le jeu (dans une iframe), au lieu d'ouvrir une
 * nouvelle fenêtre : les fenêtres popup sont bloquées par les navigateurs et n'existent pas sur mobile.
 *
 * Le mini-jeu prévient la page avec postMessage :
 *   { source: 'ainoneko', type: 'complete' }  -> réussi
 *   { source: 'ainoneko', type: 'quit' }      -> abandonné (touche Échap dans le mini-jeu)
 * Le bouton « Quitter » de la page abandonne aussi le mini-jeu.
 */
(function () {
    'use strict';

    var URLS = {
        memory: 'assets/games/memory/cardGame/cardGame.html',
        feu: 'assets/games/feu_cholet/main/index.html',
        flappy: 'assets/games/flappy_cat/main/index.html'
    };

    var overlay = document.getElementById('miniGame');
    var frame = document.getElementById('miniGameFrame');
    var quitBtn = document.getElementById('quitMini');
    var onFinish = null;

    function giveFocusBack() {
        // Le clavier était dans l'iframe : on le rend à la page, sinon les touches ne répondent plus
        try {
            frame.blur();
            if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
            window.focus();
            document.body.setAttribute('tabindex', '-1');
            document.body.focus({ preventScroll: true });
        } catch (e) { /* rien */ }
    }

    function close(success) {
        if (!onFinish) return;
        var done = onFinish;
        onFinish = null;
        giveFocusBack();
        overlay.hidden = true;
        quitBtn.hidden = true;
        frame.src = 'about:blank';             // arrête le mini-jeu (boucles, animations)
        document.body.classList.remove('state-minigame');
        giveFocusBack();
        // La navigation vers about:blank peut redonner le focus à l'iframe : on le reprend juste après
        frame.onload = function () { frame.onload = null; giveFocusBack(); };
        setTimeout(giveFocusBack, 80);
        done(success);
    }

    // name : 'memory' | 'feu' | 'flappy' ; options : { round, onFinish(success) }
    function open(name, options) {
        if (onFinish) return;                  // un seul mini-jeu à la fois
        options = options || {};
        onFinish = options.onFinish || function () {};
        var url = URLS[name] + '?round=' + (options.round || 0) + '&kb=' + window.Settings.keyboard;

        overlay.hidden = false;
        quitBtn.hidden = false;
        document.body.classList.add('state-minigame');
        frame.src = url;
        frame.onload = function () {
            try { frame.contentWindow.focus(); } catch (e) { /* rien */ }
        };
    }

    window.addEventListener('message', function (e) {
        var d = e.data;
        if (!d || d.source !== 'ainoneko') return;
        if (e.source !== frame.contentWindow) return;       // uniquement notre iframe
        if (d.type === 'complete') close(true);
        else if (d.type === 'quit') close(false);
    });

    quitBtn.addEventListener('click', function () { close(false); });

    window.MiniGame = { open: open, isOpen: function () { return !!onFinish; } };
})();
