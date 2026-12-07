/*
 * Gestion du son : musiques (menu, jeu, mini-jeux) et bruitages des chats.
 *
 * - Tous les fichiers sont en .mp3 / .wav (lisibles sur tous les navigateurs, Safari et iPhone compris ;
 *   les .ogg d'origine sont conservés dans le dossier mais ne sont plus utilisés).
 * - Les navigateurs interdisent de lancer un son sans action de la personne : si la lecture est refusée,
 *   elle est relancée automatiquement au premier toucher / clic / touche.
 * - Un son qui ne se charge pas ne doit jamais bloquer le jeu.
 */
(function () {
    'use strict';

    var SOURCES = {
        menu: { src: 'assets/audio/Music3_Menu.mp3', volume: 0.7, loop: true },
        main: { src: 'assets/audio/Music1-General.mp3', volume: 0.8, loop: true },
        mini: { src: 'assets/audio/Music2_MiniJeux.mp3', volume: 0.7, loop: true },
        jump: { src: 'assets/audio/Cat_Jump.wav', volume: 1 },
        land: { src: 'assets/audio/Cat_Land.wav', volume: 1 }
    };

    var audios = {};
    var muted = false;
    var wanted = null;           // musique qui devrait être en train de jouer

    try { muted = localStorage.getItem('ainoneko.muted') === '1'; } catch (e) { /* stockage indisponible */ }

    // Volume réel = volume du fichier x réglage du joueur (musique ou bruitages)
    function volumeFor(name) {
        var setting = SOURCES[name].loop ? window.Settings.music : window.Settings.sfx;
        return Math.max(0, Math.min(1, SOURCES[name].volume * setting));
    }

    function refreshVolumes() {
        Object.keys(audios).forEach(function (k) { audios[k].volume = volumeFor(k); });
    }
    window.Settings.onChange(refreshVolumes);

    function get(name) {
        if (!audios[name]) {
            var cfg = SOURCES[name];
            var a = new Audio();
            a.preload = cfg.loop ? 'none' : 'auto';
            a.src = cfg.src;
            a.loop = !!cfg.loop;
            a.volume = volumeFor(name);
            a.muted = muted;
            audios[name] = a;
        }
        return audios[name];
    }

    function safePlay(a) {
        try {
            var p = a.play();
            if (p && p.catch) p.catch(function () { /* refusé : on réessaiera au prochain geste */ });
        } catch (e) { /* rien */ }
    }

    // Démarre une musique (et met les autres en pause). music(null) coupe toutes les musiques.
    function music(name) {
        wanted = name;
        Object.keys(SOURCES).forEach(function (k) {
            if (SOURCES[k].loop && k !== name && audios[k]) audios[k].pause();
        });
        if (name) safePlay(get(name));
    }

    function sfx(name) {
        var a = get(name);
        try { a.currentTime = 0; } catch (e) { /* rien */ }
        safePlay(a);
    }

    function setMuted(value) {
        muted = !!value;
        Object.keys(audios).forEach(function (k) { audios[k].muted = muted; });
        try { localStorage.setItem('ainoneko.muted', muted ? '1' : '0'); } catch (e) { /* rien */ }
    }

    // Relance la musique si le navigateur l'avait bloquée
    function resume() {
        if (wanted && audios[wanted] && audios[wanted].paused) safePlay(audios[wanted]);
    }
    ['pointerdown', 'keydown', 'touchend'].forEach(function (ev) {
        window.addEventListener(ev, resume, { passive: true });
    });

    window.Sound = {
        music: music,
        sfx: sfx,
        setMuted: setMuted,
        isMuted: function () { return muted; }
    };
})();
