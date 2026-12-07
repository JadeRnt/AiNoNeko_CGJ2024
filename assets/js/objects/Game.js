/*
 * Le jeu principal : deux chats, deux mondes, côte à côte.
 *
 *  - Chat noir (à gauche) : marche vers la droite. Un mur lui barre la route : mini-jeu Memory.
 *  - Chat blanc (à droite) : marche vers la gauche. Un pilier de nuages lui barre la route : mini-jeu des feux follets.
 *  - Chaque mini-jeu n'apparaît qu'une fois. Une fois réussi, l'obstacle disparaît.
 *  - Quand les deux chats ont atteint leur but, ils courent l'un vers l'autre et se retrouvent.
 *
 * États : 'play' (jeu), 'minigame' (un mini-jeu est ouvert, tout est figé),
 *         'meeting' (scène finale), 'ended'.
 */
(function () {
    'use strict';

    var SIZE = 500;                 // taille logique (carrée) d'un plateau, quel que soit son affichage
    var GOAL_BLACK = 2900;          // distance à parcourir par le chat noir
    var GOAL_WHITE = 2900;          // distance à parcourir par le chat blanc
    var TRIGGER_DELAY = 1.3;        // secondes entre le contact avec l'obstacle et l'ouverture du mini-jeu
    var STEP_BACK = 60;             // recul (px) si on quitte un mini-jeu sans le réussir

    function img(id) { return document.getElementById(id); }

    function Game(options) {
        this.opts = options;
        this.canvases = [options.canvasBlack, options.canvasWhite];
        this.contexts = this.canvases.map(function (c) { return c.getContext('2d'); });

        this.state = 'play';
        this.paused = false;
        this.running = false;
        this.pending = null;            // { obstacle, player, timer } : mini-jeu sur le point de s'ouvrir
        this.currentObstacle = null;
        this.currentPlayer = null;
        this.endTimer = 0;

        // Décor du monde noir (du fond vers le sol) et du monde blanc
        var left = [
            { img: img('layerLeft1'), speed: 0.05 },
            { img: img('layerLeft2'), speed: 0.1 },
            { img: img('layerLeft3'), speed: 0.25 },
            { img: img('layerLeft4'), speed: 0.35 },
            { img: img('layerLeft5'), speed: 0.5 },
            { img: img('layerLeft6'), speed: 1 }
        ];
        var right = [
            { img: img('layerRight1'), speed: 0.05 },
            { img: img('layerRight2'), speed: 0.12 },
            { img: img('layerRight3'), speed: 0.3 },
            { img: img('layerRight4'), speed: 1 }       // le sol de nuages défile à la vitesse de la marche
        ];
        this.backgroundBlack = new window.Background(left, 1, 0);
        this.backgroundWhite = new window.Background(right, -1, 2200);

        this.black = new window.Player(this, 'black', GOAL_BLACK);
        this.white = new window.Player(this, 'white', GOAL_WHITE);

        var blackNose = this.black.homeX + window.Player.FRONT;
        var whiteNose = this.white.homeX + window.Player.FRAME_W - window.Player.FRONT;

        // Monde noir : un seul obstacle (le mur -> Memory), le reste est du décor.
        // hit0 / hit1 : partie visible de chaque image.
        var blackDefs = [
            { id: 'table1',   x: 350,  y: 170, w: 300, h: 300, hit0: 4,   hit1: 232 },
            { id: 'poubelle', x: 1000, y: 200, w: 150, h: 300, hit0: 3,   hit1: 142 },
            { id: 'mur',      x: 1300, y: 170, w: 150, h: 300, hit0: 19,  hit1: 131, solid: true, game: 'memory' },
            { id: 'house',    x: 1800, y: 170, w: 350, h: 300, hit0: 0,   hit1: 199 },
            { id: 'table2',   x: 2200, y: 170, w: 300, h: 300, hit0: 229, hit1: 297 }
        ];
        this.obstacles = blackDefs.map(function (d) {
            return new window.Obstacle({
                side: 'black', x: d.x, y: d.y, width: d.w, height: d.h, image: img(d.id),
                hitX0: d.hit0, hitX1: d.hit1, solid: !!d.solid, miniGame: d.game, noseX: blackNose
            });
        });

        // Monde blanc : un pilier de nuages au milieu du chemin (-> feux follets).
        // On part de la distance où le chat doit le toucher pour en déduire sa position.
        var pillar = { w: 110, h: 300, hit0: 14, hit1: 98, contact: 1450 };
        var pillarX = SIZE - pillar.w - (whiteNose - pillar.hit1 - pillar.contact);
        this.obstacles.push(new window.Obstacle({
            side: 'white', x: pillarX, y: 200, width: pillar.w, height: pillar.h, image: img('pillar'),
            hitX0: pillar.hit0, hitX1: pillar.hit1, solid: true, miniGame: 'feu', noseX: whiteNose
        }));

        this.input = new window.InputHandler(this, options.padsRoot);
    }

    // ---------- Obstacles ----------
    // Prochain obstacle (non réussi) qui barre la route de ce chat
    Game.prototype.nextObstacle = function (player) {
        var best = null;
        this.obstacles.forEach(function (o) {
            if (o.solid && !o.cleared && o.side === player.side) {
                if (!best || o.contactDistance() < best.contactDistance()) best = o;
            }
        });
        return best;
    };

    // Distance maximale que le chat peut atteindre (un obstacle non réussi barre le passage)
    Game.prototype.distanceLimit = function (player) {
        var ob = this.nextObstacle(player);
        return ob ? ob.contactDistance() : Infinity;
    };

    // ---------- Mini-jeux ----------
    // Appelé par la page quand le mini-jeu est fini (success = réussi) ou quitté
    Game.prototype.resolveMiniGame = function (success) {
        var ob = this.currentObstacle, player = this.currentPlayer;
        this.currentObstacle = null;
        this.currentPlayer = null;
        if (ob) {
            if (success) {
                ob.cleared = true;
            } else {
                ob.triggered = false;
                player.distance = Math.max(0, player.distance - STEP_BACK);   // on recule un peu
            }
        }
        if (player) player.blocked = false;
        this.input.clear();
        this.state = 'play';
    };

    // ---------- Boucle ----------
    Game.prototype.start = function () {
        var self = this;
        this.running = true;
        var last = performance.now();
        function frame(t) {
            if (!self.running) return;
            var dt = Math.max(0, Math.min(0.05, (t - last) / 1000));    // jamais plus de 50 ms d'un coup
            last = t;
            self.update(dt);
            self.draw();
            self.raf = requestAnimationFrame(frame);
        }
        this.raf = requestAnimationFrame(frame);
    };

    Game.prototype.stop = function () {
        this.running = false;
        if (this.raf) cancelAnimationFrame(this.raf);
        this.input.destroy();
    };

    Game.prototype.update = function (dt) {
        if (this.paused || this.state === 'minigame' || this.state === 'ended') return;

        this.obstacles.forEach(function (o) { o.update(dt); });
        this.black.update(dt);
        this.white.update(dt);

        if (this.state === 'play') {
            // Contact avec un obstacle : le chat s'assoit, puis le mini-jeu s'ouvre
            if (!this.pending) {
                var players = [this.black, this.white];
                for (var i = 0; i < players.length; i++) {
                    var pl = players[i];
                    var ob = this.nextObstacle(pl);
                    if (ob && !ob.triggered && pl.distance >= ob.contactDistance() - 0.5) {
                        ob.triggered = true;
                        pl.blocked = true;
                        pl.moveDir = 0;
                        this.pending = { obstacle: ob, player: pl, timer: TRIGGER_DELAY };
                        break;
                    }
                }
            }
            if (this.pending) {
                this.pending.timer -= dt;
                if (this.pending.timer <= 0) {
                    var p = this.pending;
                    this.pending = null;
                    this.currentObstacle = p.obstacle;
                    this.currentPlayer = p.player;
                    this.state = 'minigame';
                    this.input.clear();
                    this.opts.onMiniGame(p.obstacle);
                    return;
                }
            }

            // Les deux chats sont arrivés : ils courent l'un vers l'autre
            if (this.black.done && this.white.done && !this.pending) {
                this.state = 'meeting';
                this.input.clear();
                this.black.autoTargetX = SIZE - this.black.homeX - window.Player.FRAME_W;   // bord droit de son plateau
                this.white.autoTargetX = this.black.homeX;                                    // bord gauche du sien
                this.endTimer = 0;
            }
        } else if (this.state === 'meeting') {
            if (this.black.arrived && this.white.arrived) {
                this.endTimer += dt;
                if (this.endTimer > 0.9) {
                    this.state = 'ended';
                    this.opts.onEnd();
                }
            }
        }
    };

    // ---------- Dessin ----------
    Game.prototype.fit = function (canvas, ctx) {
        // Résolution interne adaptée à la taille affichée (et aux écrans haute densité)
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var px = Math.max(200, Math.round(canvas.clientWidth * dpr));
        if (canvas.width !== px || canvas.height !== px) {
            canvas.width = px;
            canvas.height = px;
        }
        var s = canvas.width / SIZE;
        ctx.setTransform(s, 0, 0, s, 0, 0);
    };

    function text(ctx, str, x, y, size, align, color) {
        ctx.font = 'bold ' + size + 'px system-ui, Arial, sans-serif';
        ctx.textAlign = align || 'left';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,.55)';
        ctx.fillStyle = color || '#fff';
        ctx.strokeText(str, x, y);
        ctx.fillText(str, x, y);
    }

    Game.prototype.drawHud = function (ctx, player, label) {
        var x = 18, y = 14, w = 464, h = 12;
        var ratio = Math.max(0, Math.min(1, player.distance / player.goal));

        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,.4)';
        ctx.fillRect(x, y, w, h);
        ctx.fillStyle = player.done ? '#ffe28a' : '#ffffff';
        ctx.fillRect(x, y, w * ratio, h);

        // Repères des obstacles (mini-jeux) sur la barre
        this.obstacles.forEach(function (ob) {
            if (!ob.solid || ob.side !== player.side) return;
            ctx.fillStyle = ob.cleared ? '#ffe28a' : '#ff8fa3';
            ctx.fillRect(x + w * (ob.contactDistance() / player.goal) - 2, y - 3, 4, h + 6);
        });
        text(ctx, label + '  ' + Math.round(ratio * 100) + ' %', x, 46, 16, 'left');

        if (player.done && this.state === 'play') {
            text(ctx, 'Arrivée ! J’attends l’autre chat…', SIZE / 2, 78, 18, 'center', '#ffe28a');
        }
        ctx.restore();
    };

    // « ! » au-dessus du chat quand il vient de toucher un obstacle
    Game.prototype.drawAlert = function (ctx, player) {
        var bx = player.screenX + 70, by = 350 - player.z - 22;
        ctx.save();
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(bx, by, 17, 0, Math.PI * 2);
        ctx.fill();
        text(ctx, '!', bx, by + 8, 24, 'center', '#c0392b');
        ctx.restore();
    };

    Game.prototype.drawWorld = function (ctx, player, background, side, label) {
        background.draw(ctx, player.distance);
        this.obstacles.forEach(function (o) { if (o.side === side) o.draw(ctx, player.distance); });
        player.draw(ctx);
        this.drawHud(ctx, player, label);
        var active = this.pending ? this.pending.player : this.currentPlayer;
        if (active === player && (this.pending || this.state === 'minigame')) this.drawAlert(ctx, player);
    };

    Game.prototype.draw = function () {
        var ctxB = this.contexts[0], ctxW = this.contexts[1];
        this.fit(this.canvases[0], ctxB);
        this.fit(this.canvases[1], ctxW);
        ctxB.clearRect(0, 0, SIZE, SIZE);
        ctxW.clearRect(0, 0, SIZE, SIZE);
        this.drawWorld(ctxB, this.black, this.backgroundBlack, 'black', 'Chat noir');
        this.drawWorld(ctxW, this.white, this.backgroundWhite, 'white', 'Chat blanc');
    };

    window.Game = Game;
})();
