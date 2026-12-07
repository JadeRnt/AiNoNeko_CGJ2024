/*
 * Commandes : clavier ET boutons tactiles.
 *
 *   Chat noir  : Q / D pour marcher, Z pour sauter (AZERTY) ; A / D et W (QWERTY)
 *   Chat blanc : flèches gauche / droite pour marcher, flèche haut pour sauter
 *
 * Le chat noir utilise Q/D/Z (AZERTY) ou A/D/W (QWERTY), au choix dans les réglages.
 * Le sens des flèches correspond au sens à l'écran.
 */
(function () {
    'use strict';

    var KEYS = {
        ArrowLeft: ['white', 'left'],
        ArrowRight: ['white', 'right'],
        ArrowUp: ['white', 'jump']
    };

    function InputHandler(game, padsRoot) {
        this.game = game;
        // held[cote][action] = { k: touche enfoncée, p: bouton tactile enfoncé }
        this.held = {
            black: { left: { k: false, p: false }, right: { k: false, p: false } },
            white: { left: { k: false, p: false }, right: { k: false, p: false } }
        };
        var self = this;

        // Flèches : chat blanc. Lettres : chat noir, selon la disposition choisie (AZERTY / QWERTY)
        function lookup(e) {
            if (KEYS[e.code]) return KEYS[e.code];
            var k = (e.key || '').toLowerCase(), b = window.Settings.blackKeys();
            if (k === b.left) return ['black', 'left'];
            if (k === b.right) return ['black', 'right'];
            if (k === b.jump) return ['black', 'jump'];
            return null;
        }

        this.onKeyDown = function (e) {
            var m = lookup(e);
            if (!m) return;
            e.preventDefault();
            self.press(m[0], m[1], 'k', e.repeat);
        };
        this.onKeyUp = function (e) {
            var m = lookup(e);
            if (!m) return;
            self.release(m[0], m[1], 'k');
        };
        this.onBlur = function () { self.clear(); };

        window.addEventListener('keydown', this.onKeyDown);
        window.addEventListener('keyup', this.onKeyUp);
        window.addEventListener('blur', this.onBlur);

        // Boutons tactiles (pointer events : plusieurs doigts en même temps, souris aussi)
        if (padsRoot) {
            var buttons = padsRoot.querySelectorAll('.pad button');
            Array.prototype.forEach.call(buttons, function (btn) {
                var side = btn.parentNode.getAttribute('data-side');
                var act = btn.getAttribute('data-act');
                function down(e) { e.preventDefault(); btn.classList.add('on'); self.press(side, act, 'p', false); }
                function up(e) { e.preventDefault(); btn.classList.remove('on'); self.release(side, act, 'p'); }
                btn.addEventListener('pointerdown', down);
                btn.addEventListener('pointerup', up);
                btn.addEventListener('pointercancel', up);
                btn.addEventListener('pointerleave', up);
                btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
            });
        }
    }

    InputHandler.prototype.player = function (side) {
        return side === 'black' ? this.game.black : this.game.white;
    };

    InputHandler.prototype.press = function (side, act, source, isRepeat) {
        if (act === 'jump') {
            if (!isRepeat) this.player(side).jump();
            return;
        }
        this.held[side][act][source] = true;
        this.apply(side);
    };

    InputHandler.prototype.release = function (side, act, source) {
        if (act === 'jump') return;
        this.held[side][act][source] = false;
        this.apply(side);
    };

    // Traduit les touches enfoncées en direction demandée pour le chat
    InputHandler.prototype.apply = function (side) {
        var h = this.held[side];
        var left = h.left.k || h.left.p;
        var right = h.right.k || h.right.p;
        this.player(side).moveDir = (right ? 1 : 0) - (left ? 1 : 0);
    };

    // Relâche tout (changement d'écran, mini-jeu, perte du focus...)
    InputHandler.prototype.clear = function () {
        var self = this;
        ['black', 'white'].forEach(function (side) {
            ['left', 'right'].forEach(function (act) {
                self.held[side][act].k = false;
                self.held[side][act].p = false;
            });
            self.apply(side);
        });
        var on = document.querySelectorAll('.pad button.on');
        Array.prototype.forEach.call(on, function (b) { b.classList.remove('on'); });
    };

    InputHandler.prototype.destroy = function () {
        window.removeEventListener('keydown', this.onKeyDown);
        window.removeEventListener('keyup', this.onKeyUp);
        window.removeEventListener('blur', this.onBlur);
    };

    window.InputHandler = InputHandler;
})();
