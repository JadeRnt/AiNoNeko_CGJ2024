/*
 * Réglages du joueur (enregistrés dans le navigateur) :
 *   - disposition du clavier : 'azerty' (Q D Z) ou 'qwerty' (A D W) pour le chat noir ;
 *   - volume de la musique et des bruitages.
 */
(function () {
    'use strict';

    var KEY = 'ainoneko.settings';
    var defaults = { keyboard: 'azerty', music: 0.8, sfx: 1 };
    var data = {};

    try { data = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { data = {}; }
    Object.keys(defaults).forEach(function (k) { if (data[k] === undefined) data[k] = defaults[k]; });
    if (data.keyboard !== 'qwerty') data.keyboard = 'azerty';

    var listeners = [];

    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* stockage indisponible */ }
        listeners.forEach(function (fn) { fn(data); });
    }

    // Touches du chat noir selon la disposition (valeur de event.key, en minuscules)
    function blackKeys() {
        return data.keyboard === 'qwerty'
            ? { left: 'a', right: 'd', jump: 'w' }
            : { left: 'q', right: 'd', jump: 'z' };
    }

    window.Settings = {
        get keyboard() { return data.keyboard; },
        get music() { return data.music; },
        get sfx() { return data.sfx; },
        set: function (name, value) { data[name] = value; save(); },
        blackKeys: blackKeys,
        onChange: function (fn) { listeners.push(fn); }
    };
})();
