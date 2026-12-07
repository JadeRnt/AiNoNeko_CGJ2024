/*
 * Un chat (noir ou blanc).
 *
 * Le chat noir marche vers la droite, le chat blanc vers la gauche : ils vont l'un vers l'autre.
 * Le chat reste à la même place à l'écran, c'est le décor qui défile. Ce qui compte, c'est `distance`,
 * la distance parcourue depuis le départ (0 -> goal). Quand les deux chats ont atteint leur but, ils se retrouvent.
 *
 * Toutes les vitesses sont en pixels par seconde : le jeu va à la même vitesse sur un écran 60 Hz ou 144 Hz.
 */
(function () {
    'use strict';

    var FRAME_W = 160, FRAME_H = 150;      // taille d'une image dans les feuilles de sprites (4 images de 160 x 150)
    var GROUND_TOP = 350;                  // haut du sprite quand le chat est au sol (le bas est à 500)
    var WALK_SPEED = 130;                  // px/s
    var JUMP_SPEED = 600;                  // px/s vers le haut
    var GRAVITY = 1080;                    // px/s^2
    var FRONT = 140;                       // distance entre le bord gauche du sprite et le nez du chat

    function Player(game, side, goal) {
        this.game = game;
        this.side = side;                                  // 'black' ou 'white'
        this.forward = side === 'black' ? 1 : -1;          // sens de la marche à l'écran
        this.goal = goal;
        this.distance = 0;                                 // progression (pixels)
        this.homeX = side === 'black' ? 40 : 500 - 40 - FRAME_W;
        this.screenX = this.homeX;                         // position du sprite dans le canvas

        this.moveDir = 0;                                  // direction demandée : -1 gauche, 0, +1 droite
        this.facing = this.forward;
        this.walking = false;

        this.z = 0;                                        // hauteur au-dessus du sol
        this.vz = 0;

        this.blocked = false;                              // arrêté par un obstacle (mini-jeu en attente)
        this.done = false;                                 // but atteint
        this.autoTargetX = null;                           // marche automatique (scène finale)
        this.arrived = false;

        this.animTime = 0;
    }

    Player.FRONT = FRONT;
    Player.FRAME_W = FRAME_W;

    Player.prototype.canControl = function () {
        return !this.blocked && !this.done && this.autoTargetX === null;
    };

    Player.prototype.jump = function () {
        if (!this.canControl() || this.z > 0) return;
        this.vz = JUMP_SPEED;
        this.z = 0.01;
        window.Sound.sfx('jump');
    };

    Player.prototype.update = function (dt) {
        this.animTime += dt;
        this.walking = false;

        // ----- Marche automatique (scène finale) -----
        if (this.autoTargetX !== null) {
            var dx = this.autoTargetX - this.screenX;
            var step = WALK_SPEED * 1.2 * dt;
            if (Math.abs(dx) <= step) {
                this.screenX = this.autoTargetX;
                this.autoTargetX = null;
                this.arrived = true;
                this.facing = this.forward;
            } else {
                this.screenX += Math.sign(dx) * step;
                this.facing = Math.sign(dx);
                this.walking = true;
            }
        }
        // ----- Marche normale : le décor défile -----
        else if (this.canControl() && this.moveDir !== 0) {
            this.facing = this.moveDir;
            var wanted = this.distance + this.moveDir * this.forward * WALK_SPEED * dt;
            wanted = Math.max(0, Math.min(this.goal, wanted));
            var limit = this.game.distanceLimit(this);      // un obstacle peut barrer la route
            if (wanted > limit) wanted = limit;
            this.walking = Math.abs(wanted - this.distance) > 0.01;
            this.distance = wanted;
        }

        // ----- Saut -----
        if (this.z > 0 || this.vz > 0) {
            this.vz -= GRAVITY * dt;
            this.z += this.vz * dt;
            if (this.z <= 0) {
                this.z = 0;
                this.vz = 0;
                window.Sound.sfx('land');
            }
        }

        if (!this.done && this.distance >= this.goal - 0.01) {
            this.done = true;
            this.facing = this.forward;
        }
    };

    // Nom de l'image à utiliser : C + (S stay | W walk | J jump) + (N noir | B blanc) + (I = version retournée)
    // Sens des images de base : repos noir = droite, repos blanc = gauche, marche = droite, saut = gauche.
    Player.prototype.spriteId = function () {
        var color = this.side === 'black' ? 'N' : 'B';
        var kind, flip;
        if (this.z > 0) {
            kind = 'J';
            flip = this.facing > 0;
        } else if (this.walking) {
            kind = 'W';
            flip = this.facing < 0;
        } else {
            kind = 'S';
            flip = this.side === 'black' ? this.facing < 0 : this.facing > 0;
        }
        return 'C' + kind + color + (flip ? 'I' : '');
    };

    Player.prototype.frameIndex = function () {
        if (this.z > 0) {
            // 0 : montée, 1 : sommet, 2 : descente, 3 : réception
            var v = this.vz;
            if (v > 250) return 0;
            if (v > -150) return 1;
            return this.z > 45 ? 2 : 3;
        }
        if (this.walking) return Math.floor(this.animTime / 0.2) % 2;
        return 0;
    };

    var imageCache = {};
    function sprite(id) {
        if (!imageCache[id]) imageCache[id] = document.getElementById(id);
        return imageCache[id];
    }

    Player.prototype.draw = function (ctx) {
        var img = sprite(this.spriteId());
        if (!img || !img.naturalWidth) return;
        ctx.drawImage(img, this.frameIndex() * FRAME_W, 0, FRAME_W, FRAME_H,
            this.screenX, GROUND_TOP - this.z, FRAME_W, FRAME_H);
    };

    window.Player = Player;
})();
