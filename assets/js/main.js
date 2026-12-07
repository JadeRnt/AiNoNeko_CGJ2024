/*
 * Déroulement : écran titre -> animatique -> Flappy Cat -> jeu des deux chats
 * (obstacles = mini-jeux) -> les deux chats se retrouvent.
 */
(function () {
    'use strict';

    var body = document.getElementById('body');
    var screens = {
        title: document.getElementById('screenTitle'),
        animatic: document.getElementById('screenAnimatic'),
        game: document.getElementById('screenGame'),
        end: document.getElementById('screenEnd')
    };

    var game = null;

    // Écran tactile ? Alors on affiche les boutons de commande.
    if (('ontouchstart' in window) || navigator.maxTouchPoints > 0) {
        body.classList.add('touch');
    }
    window.addEventListener('touchstart', function () { body.classList.add('touch'); }, { once: true, passive: true });

    function showScreen(name) {
        Object.keys(screens).forEach(function (k) {
            if (k === 'end') return;                    // l'écran de fin se superpose au jeu
            screens[k].hidden = (k !== name);
        });
        body.classList.remove('state-title', 'state-animatic', 'state-game');
        body.classList.add('state-' + name);
        window.scrollTo(0, 0);
    }

    // ---------- Préchargement des images ----------
    var assetsReady = (function () {
        var imgs = Array.prototype.slice.call(document.querySelectorAll('#assets img, .frame'));
        return Promise.all(imgs.map(function (img) {
            return new Promise(function (resolve) {
                if (img.complete && img.naturalWidth) return resolve();
                img.addEventListener('load', resolve);
                img.addEventListener('error', resolve);      // une image manquante ne bloque pas le jeu
            });
        }));
    })();

    // ---------- Bouton son ----------
    var muteBtn = document.getElementById('muteBtn');
    function refreshMute() {
        var m = window.Sound.isMuted();
        muteBtn.innerHTML = m ? '&#128263;' : '&#128266;';
        muteBtn.setAttribute('aria-label', m ? 'Remettre le son' : 'Couper le son');
    }
    muteBtn.addEventListener('click', function () {
        window.Sound.setMuted(!window.Sound.isMuted());
        refreshMute();
    });
    refreshMute();

    // ---------- Réglages (clavier, son) ----------
    var settingsEl = document.getElementById('settings');
    var musicVol = document.getElementById('musicVol');
    var sfxVol = document.getElementById('sfxVol');
    var kbRadios = document.querySelectorAll('input[name="kb"]');

    function refreshHelp() {
        var k = window.Settings.blackKeys();
        document.getElementById('helpBlack').textContent =
            k.left.toUpperCase() + ' / ' + k.right.toUpperCase() + ' pour marcher, ' + k.jump.toUpperCase() + ' pour sauter';
    }

    function openSettings() {
        musicVol.value = Math.round(window.Settings.music * 100);
        sfxVol.value = Math.round(window.Settings.sfx * 100);
        Array.prototype.forEach.call(kbRadios, function (r) { r.checked = (r.value === window.Settings.keyboard); });
        settingsEl.hidden = false;
        if (game) { game.paused = true; game.input.clear(); }    // le jeu s'arrête pendant les réglages
    }
    function closeSettings() {
        settingsEl.hidden = true;
        if (game) game.paused = false;
    }

    document.getElementById('settingsBtn').addEventListener('click', openSettings);
    document.getElementById('settingsClose').addEventListener('click', closeSettings);
    settingsEl.addEventListener('click', function (e) { if (e.target === settingsEl) closeSettings(); });
    musicVol.addEventListener('input', function () { window.Settings.set('music', musicVol.value / 100); });
    sfxVol.addEventListener('input', function () {
        window.Settings.set('sfx', sfxVol.value / 100);
    });
    sfxVol.addEventListener('change', function () { window.Sound.sfx('land'); });     // petit aperçu du volume
    Array.prototype.forEach.call(kbRadios, function (r) {
        r.addEventListener('change', function () { if (r.checked) window.Settings.set('keyboard', r.value); });
    });
    window.Settings.onChange(refreshHelp);
    refreshHelp();

    // ---------- Ecran titre : nuages animés ----------
    var cloudContainer = document.getElementById('circle');
    var cloudLayers = [];
    var cloudRaf = null;

    var titleImages = [
        'assets/layers/main/AcceuilLayer0.png',
        'assets/layers/main/AcceuilLayer1.png',
        'assets/layers/main/AcceuilLayer2.png',
        'assets/layers/main/AcceuilLayer3.png',
        'assets/layers/main/AcceuilLayer4.png'
    ];
    // Vitesse et amplitude du mouvement de chaque calque (le plus loin bouge le moins)
    var layerProperties = [
        { speed: 0, verticalRange: 0, zindex: 1 },
        { speed: 4, verticalRange: 4, zindex: 5 },     // calque avec les chats
        { speed: 3, verticalRange: 3.5, zindex: 4 },
        { speed: 2, verticalRange: 3, zindex: 3 },
        { speed: 1, verticalRange: 2, zindex: 2 }
    ];

    titleImages.forEach(function (url, i) {
        var img = document.createElement('img');
        img.src = url;
        img.alt = '';
        img.className = 'layer';
        img.style.zIndex = layerProperties[i].zindex;
        cloudContainer.appendChild(img);
        cloudLayers.push(new window.LayerMainPage(img, 0, 0, layerProperties[i].speed, layerProperties[i].verticalRange));
    });

    var lastCloudTime = performance.now();
    function animateClouds(t) {
        var dt = Math.min(0.1, (t - lastCloudTime) / 1000);
        lastCloudTime = t;
        cloudLayers.forEach(function (layer) { layer.update(dt); });
        cloudRaf = requestAnimationFrame(animateClouds);
    }
    cloudRaf = requestAnimationFrame(animateClouds);

    // ---------- Bouton Play ----------
    var playButton = document.getElementById('playButton');
    playButton.addEventListener('click', function () {
        playButton.disabled = true;
        window.Sound.music('menu');
        assetsReady.then(function () {
            if (cloudRaf) cancelAnimationFrame(cloudRaf);      // plus besoin d'animer le titre
            startAnimatic();
        });
    });

    // ---------- Animatique ----------
    var animaticActive = false;

    function startAnimatic() {
        var frames = Array.prototype.slice.call(document.querySelectorAll('.frame'));
        var current = 0;
        var timer = null;
        var lastAdvance = 0;
        animaticActive = true;

        showScreen('animatic');
        show(0);
        schedule();

        function show(i) {
            frames.forEach(function (f, k) { f.classList.toggle('visible', k === i); });
        }

        function schedule() {
            clearTimeout(timer);
            timer = setTimeout(next, 5000);     // avance toute seule au bout de 5 secondes
        }

        function next() {
            var now = Date.now();
            if (now - lastAdvance < 250) return;        // évite les doubles déclenchements (clic + touche)
            lastAdvance = now;
            current++;
            if (current >= frames.length) return finish();
            show(current);
            schedule();
        }

        function finish() {
            clearTimeout(timer);
            animaticActive = false;
            cleanup();
            frames.forEach(function (f) { f.classList.remove('visible'); });
            // L'âme du chaton s'échappe : premier mini-jeu (Flappy Cat), puis le jeu des deux chats
            openMiniGame('flappy', 0, startGame);
        }

        function onKey(e) {
            if (e.code === 'Space' || e.key === ' ') {
                e.preventDefault();
                if (!e.repeat) next();
            }
        }
        function onClick(e) {
            if (e.target.id === 'skipAnimatic') return;
            next();
        }
        function onSkip(e) {
            e.stopPropagation();
            current = frames.length;
            finish();
        }
        function cleanup() {
            document.removeEventListener('keydown', onKey);
            screens.animatic.removeEventListener('click', onClick);
            skipBtn.removeEventListener('click', onSkip);
        }

        var skipBtn = document.getElementById('skipAnimatic');
        document.addEventListener('keydown', onKey);
        screens.animatic.addEventListener('click', onClick);
        skipBtn.addEventListener('click', onSkip);
    }

    // ---------- Mini-jeux ----------
    // onDone est appelé quand le mini-jeu est fermé (réussi ou non)
    function openMiniGame(name, round, onDone) {
        window.Sound.music('mini');
        screens.animatic.hidden = true;
        window.MiniGame.open(name, {
            round: round,
            onFinish: function (success) {
                window.Sound.music('main');
                onDone(success);
            }
        });
    }

    // ---------- Jeu des deux chats ----------
    function startGame() {
        showScreen('game');
        window.Sound.music('main');

        game = new window.Game({
            canvasBlack: document.getElementById('canvas1'),
            canvasWhite: document.getElementById('canvas2'),
            padsRoot: screens.game,
            onMiniGame: function (obstacle) {
                openMiniGame(obstacle.miniGame, 0, function (success) {
                    game.resolveMiniGame(success);
                });
            },
            onEnd: function () {
                screens.end.hidden = false;
            }
        });
        game.start();
    }

    document.getElementById('replayButton').addEventListener('click', function () {
        window.location.reload();       // le plus simple pour tout remettre à zéro
    });

    // Exposé pour les tests / le débogage dans la console : window.AiNoNeko.game
    window.AiNoNeko = {
        get game() { return game; },
        startGame: startGame
    };
})();
