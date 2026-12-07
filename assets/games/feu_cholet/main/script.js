/*
 * Feux follets : le chat attrape 5 feux follets bleus (+1) en évitant les violets (-1).
 * Contrôles : flèches ou Q/D/Z (AZERTY) / A/D/W (QWERTY) selon les réglages, Espace pour sauter,
 * boutons tactiles sur mobile.
 *
 * Toute la physique tourne à pas fixe de 1/60 s : le jeu a la même vitesse sur tous les écrans.
 */
(function () {
    'use strict';

    var canvas = document.getElementById('canvas1');
    var ctx = canvas.getContext('2d');
    var W = 1000, H = 1000;

    // La résolution du canvas suit sa taille affichée (net sur tous les écrans) ;
    // on dessine toujours en coordonnées 1000 x 1000.
    function fit() {
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var px = Math.max(300, Math.round(canvas.clientWidth * dpr));
        if (canvas.width !== px) { canvas.width = px; canvas.height = px; }
        ctx.setTransform(px / W, 0, 0, px / H, 0, 0);
        ctx.imageSmoothingQuality = 'high';
    }

    var WINNING_SCORE = 5 + Math.min(Mini.round, 3);
    var CAT_W = 160, CAT_H = 150, FEET = 147;        // taille d'une image du chat, et position des pattes dedans
    var GROUND_Y = H - CAT_H;                        // haut du sprite quand le chat est au sol
    var SPR_W = 4000 / 9, SPR_H = 1499;              // une image de feu follet : 9 images sur la feuille

    var MAX_ENEMIES = 7, MAX_BAD = 3, MIN_GOOD = 3;     // le violet ne doit pas envahir l'écran
    var BAD_LIFETIME = 60 * 14;                         // un violet s'éteint au bout de 14 secondes

    var img = {};
    var keys = {};
    var game;

    // ---------- Chat ----------
    function Player() {
        this.x = W / 2 - CAT_W / 2;
        this.y = GROUND_Y;
        this.vx = 0;
        this.vy = 0;
        this.onGround = true;
        this.facing = -1;          // les images "blanches" par défaut regardent à gauche
        this.animTime = 0;
        this.maxSpeed = 7;
        this.jumpStrength = 22;
        this.gravity = 0.8;
    }

    Player.prototype.hitbox = function () {
        return { x: this.x + 35, y: this.y + 30, w: 90, h: 115 };
    };

    Player.prototype.jump = function () {
        if (this.onGround) {
            this.vy = -this.jumpStrength;
            this.onGround = false;
        }
    };

    Player.prototype.update = function (platforms) {
        var left = keys.left, right = keys.right;
        this.vx = left && !right ? -this.maxSpeed : (right && !left ? this.maxSpeed : 0);
        if (this.vx) this.facing = this.vx > 0 ? 1 : -1;

        this.x += this.vx;
        this.x = Math.max(-20, Math.min(W - CAT_W + 20, this.x));

        var prevFeet = this.y + FEET;
        this.vy += this.gravity;
        this.y += this.vy;
        var feet = this.y + FEET;

        var landed = false;

        // Sol
        if (feet >= GROUND_Y + FEET) {
            this.y = GROUND_Y;
            this.vy = 0;
            landed = true;
        } else if (this.vy >= 0) {
            // Nuages : plateformes que l'on traverse par en dessous et sur lesquelles on atterrit par le dessus
            var cx = this.x + CAT_W / 2;
            for (var i = 0; i < platforms.length; i++) {
                var p = platforms[i];
                var top = p.y + 14;
                if (cx > p.x + 10 && cx < p.x + p.w - 10 && prevFeet <= top + 6 && feet >= top) {
                    this.y = top - FEET;
                    this.vy = 0;
                    landed = true;
                    break;
                }
            }
        }
        this.onGround = landed;
        this.animTime += 1 / 60;
    };

    // Choix de l'image selon l'état. Les images "I" sont les versions retournées.
    Player.prototype.draw = function () {
        var sheet, frame = 0;
        var right = this.facing > 0;

        if (!this.onGround) {
            sheet = right ? img.jumpI : img.jump;                 // saut : l'image de base regarde à gauche
            frame = this.vy < -8 ? 0 : (this.vy < 6 ? 1 : (this.vy < 15 ? 2 : 3));
        } else if (this.vx !== 0) {
            sheet = right ? img.walk : img.walkI;                 // marche : l'image de base regarde à droite
            frame = Math.floor(this.animTime / 0.2) % 2;
        } else {
            sheet = right ? img.stayI : img.stay;                 // repos : l'image de base regarde à gauche
        }
        ctx.drawImage(sheet, frame * CAT_W, 0, CAT_W, CAT_H, this.x, this.y, CAT_W, CAT_H);
    };

    // ---------- Feux follets ----------
    function Enemy(type) {
        this.type = type;                 // 'good' (bleu) ou 'bad' (violet)
        this.w = 59;
        this.h = 200;
        this.image = type === 'good' ? img.blue : img.violet;

        var side = Math.random();
        if (side < 0.33) {                // en haut
            this.x = Math.random() * (W - this.w);
            this.y = 10;
        } else if (side < 0.67) {         // à gauche
            this.x = 10;
            this.y = Math.random() * (H - this.h - 150);
        } else {                          // à droite
            this.x = W - this.w - 10;
            this.y = Math.random() * (H - this.h - 150);
        }
        // Vitesse aléatoire mais jamais quasi immobile
        function speed() {
            var s = 1 + Math.random() * 1.6;
            return Math.random() < 0.5 ? -s : s;
        }
        this.vx = speed();
        this.vy = speed();
        this.frame = Math.floor(Math.random() * 9);
        this.frameTimer = 0;
        this.dead = false;
        this.age = 0;
    }

    Enemy.prototype.hitbox = function () {
        return { x: this.x + 8, y: this.y + 70, w: this.w - 16, h: this.h - 75 };
    };

    Enemy.prototype.update = function () {
        if (this.type === 'bad' && ++this.age > BAD_LIFETIME) this.dead = true;
        this.x += this.vx;
        this.y += this.vy;
        if (this.x < 0) { this.x = 0; this.vx = Math.abs(this.vx); }
        if (this.x + this.w > W) { this.x = W - this.w; this.vx = -Math.abs(this.vx); }
        if (this.y < 0) { this.y = 0; this.vy = Math.abs(this.vy); }
        if (this.y + this.h > H) { this.y = H - this.h; this.vy = -Math.abs(this.vy); }

        if (++this.frameTimer >= 5) {
            this.frameTimer = 0;
            this.frame = (this.frame + 1) % 9;
        }
    };

    Enemy.prototype.draw = function () {
        ctx.drawImage(this.image, this.frame * SPR_W, 0, SPR_W, SPR_H, this.x, this.y, this.w, this.h);
    };

    // ---------- Jeu ----------
    function Game() {
        this.player = new Player();
        this.enemies = [];
        this.score = 0;
        this.timer = 0;
        this.over = false;
        // Nuages (images de 151 x 54, affichés plus grands pour être faciles à atteindre)
        this.platforms = [
            { x: 60,  y: 760, w: 230, h: 66 },
            { x: 390, y: 560, w: 230, h: 66 },
            { x: 700, y: 360, w: 230, h: 66 }
        ];
        this.banner = Mini.banner();
    }

    function overlap(a, b) {
        return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    // Choix du prochain feu follet : jamais plus de MAX_BAD violets en même temps,
    // et toujours au moins MIN_GOOD bleus à attraper.
    Game.prototype.nextType = function () {
        var bad = 0, good = 0;
        this.enemies.forEach(function (e) { if (e.type === 'bad') bad++; else good++; });
        if (bad >= MAX_BAD || good < MIN_GOOD) return 'good';
        return Math.random() < 0.35 ? 'bad' : 'good';
    };

    Game.prototype.update = function () {
        this.player.update(this.platforms);

        var ph = this.player.hitbox(), self = this;
        this.enemies.forEach(function (e) {
            e.update();
            if (!self.over && overlap(ph, e.hitbox())) {
                e.dead = true;
                if (e.type === 'good') self.score++;
                else self.score = Math.max(0, self.score - 1);
            }
        });
        this.enemies = this.enemies.filter(function (e) { return !e.dead; });

        if (!this.over) {
            this.timer++;
            if (this.enemies.length < MAX_ENEMIES && this.timer >= 60) {
                this.timer = 0;
                this.enemies.push(new Enemy(this.nextType()));
            }
            if (this.score >= WINNING_SCORE) this.win();
        }
    };

    Game.prototype.win = function () {
        this.over = true;
        this.banner.show('Bien joué !', 'Les feux follets bleus ont guidé le chat.',
            Mini.inFrame ? null : 'Rejouer',
            Mini.inFrame ? null : function () { game = new Game(); });
        if (Mini.inFrame) setTimeout(Mini.complete, 1500);
    };

    function drawText(text, x, y, size, color, align) {
        ctx.save();
        ctx.font = 'bold ' + size + 'px system-ui, Arial, sans-serif';
        ctx.textAlign = align || 'left';
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(0,0,0,.5)';
        ctx.fillStyle = color || '#fff';
        ctx.strokeText(text, x, y);
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    Game.prototype.draw = function () {
        fit();
        ctx.clearRect(0, 0, W, H);
        // Décor : ciel + sol de nuages, collé en bas du canvas
        var bg = img.bg;
        ctx.drawImage(bg, 0, 0, W, bg.naturalHeight, 0, H - bg.naturalHeight, W, bg.naturalHeight);

        this.player.draw();
        this.enemies.forEach(function (e) { e.draw(); });
        this.platforms.forEach(function (p) { ctx.drawImage(img.cloud, p.x, p.y, p.w, p.h); });

        drawText('Âmes : ' + this.score + ' / ' + WINNING_SCORE, 24, 52, 38);
        drawText('bleu +1   violet −1', 24, 94, 26, '#e8f6ff');
    };

    // ---------- Commandes ----------
    // Flèches, plus Q/D/Z (AZERTY) ou A/D/W (QWERTY) selon les réglages
    var qwerty = Mini.keyboard === 'qwerty';
    var KEYMAP = { ArrowLeft: 'left', ArrowRight: 'right', d: 'right' };
    KEYMAP[qwerty ? 'a' : 'q'] = 'left';
    var JUMP_KEYS = { ' ': 1, ArrowUp: 1 };
    JUMP_KEYS[qwerty ? 'w' : 'z'] = 1;

    function keyName(e) { return e.key.length === 1 ? e.key.toLowerCase() : e.key; }

    window.addEventListener('keydown', function (e) {
        var k = keyName(e);
        if (KEYMAP[k]) keys[KEYMAP[k]] = true;
        if (JUMP_KEYS[k] && game && !e.repeat) game.player.jump();
    });
    window.addEventListener('keyup', function (e) {
        var k = keyName(e);
        if (KEYMAP[k]) keys[KEYMAP[k]] = false;
    });
    window.addEventListener('blur', function () { keys = {}; });

    Mini.pad(['left', 'jump', 'right'], function (action, down) {
        if (action === 'jump') { if (down && game) game.player.jump(); }
        else keys[action] = down;
    });

    // ---------- Démarrage ----------
    var WP = '../../../frames/White%20Player/';      // images du chat blanc du jeu principal
    Mini.loadImages({
        bg: 'asserts/layer.png',
        cloud: 'asserts/nuage.png',
        blue: 'asserts/feuFolletBleu.png',
        violet: 'asserts/feuFolletPasSympa.png',
        stay: WP + 'CSB.png',   stayI: WP + 'CSBI.png',
        walk: WP + 'CWB.png',   walkI: WP + 'CWBI.png',
        jump: WP + 'CJB.png',   jumpI: WP + 'CJBI.png'
    }).then(function (images) {
        img = images;
        game = new Game();
        Mini.loop(function () { game.update(); }, function () { game.draw(); });
    });
})();
