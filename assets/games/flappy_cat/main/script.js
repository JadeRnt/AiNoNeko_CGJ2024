/*
 * Flappy Cat : le chat bat des pattes pour passer entre les piliers de nuages.
 * Contrôles : Espace / Flèche haut / W / Z, clic ou toucher n'importe où.
 */
(function () {
    'use strict';

    var canvas = document.getElementById('flappyCatCanvas');
    var ctx = canvas.getContext('2d');
    var W = 500, H = 344;

    // La résolution du canvas suit sa taille affichée : plus de rendu pixelisé quand l'écran est grand.
    // On dessine toujours en coordonnées 500 x 344.
    function fit() {
        var dpr = Math.min(window.devicePixelRatio || 1, 2);
        var pw = Math.max(250, Math.round(canvas.clientWidth * dpr));
        var ph = Math.round(pw * H / W);
        if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
        ctx.setTransform(pw / W, 0, 0, ph / H, 0, 0);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
    }

    var GOAL = 3 + Math.min(Mini.round, 3);   // nombre de piliers à passer
    var PIPE_HIT_X = 9, PIPE_HIT_Y = 10;      // marges de la zone mortelle autour des piliers
    var PIPE_W = 40, PIPE_GAP = 150, PIPE_SPACING = 200, PIPE_SPEED = 1.5;

    var img = {};
    var layers = [];
    var cat, pipes, puffs, score, state, stateTime;
    var banner = Mini.banner();

    // ---------- Décor ----------
    // Les calques font 5511x688 : on les affiche à l'échelle 0.5 (donc 2755x344) en boucle.
    function Layer(image, speed) {
        this.image = image;
        this.speed = speed;
        this.off = 0;          // décalage en pixels du canvas
    }
    Layer.prototype.update = function (on) {
        if (on) this.off += this.speed;
    };
    Layer.prototype.draw = function () {
        var iw = this.image.naturalWidth, ih = this.image.naturalHeight;
        if (!iw) return;
        var scale = H / ih;
        var tile = iw * scale;                       // largeur d'une répétition à l'écran
        var o = this.off % tile;
        for (var x = -o; x < W; x += tile) {
            ctx.drawImage(this.image, x, 0, tile, H);
        }
    };

    // ---------- Etat ----------
    function reset() {
        cat = { x: 50, y: H / 2 - 25, w: 50, h: 50, vy: 0, frame: 1 };
        pipes = [];
        puffs = [];
        score = 0;
        state = 'ready';
        stateTime = 0;
        layers.forEach(function (l) { l.off = 0; });
        banner.hide();
    }

    function flap() {
        if (state === 'ready') {
            state = 'playing';
            addPipe(W + 60);
        }
        if (state === 'playing') {
            cat.vy = -6;
            // Petit nuage sous les pattes à chaque battement
            puffs.push({ x: cat.x - 5, y: cat.y + cat.h - 18, life: 1 });
            if (puffs.length > 6) puffs.shift();
        } else if (state === 'over' && stateTime > 500) {
            reset();
        }
    }

    function addPipe(x) {
        var margin = 25;
        pipes.push({
            x: x,
            openingY: margin + Math.random() * (H - PIPE_GAP - 2 * margin),
            scored: false
        });
    }

    function lose() {
        state = 'over';
        stateTime = 0;
        banner.show('Raté !', 'Nuages franchis : ' + score + ' / ' + GOAL, 'Réessayer', function () {
            stateTime = 1000;
            flap();
        });
    }

    function win() {
        state = 'won';
        stateTime = 0;
        banner.show('Bravo !', 'Le chat a franchi tous les nuages.',
            Mini.inFrame ? null : 'Rejouer',
            Mini.inFrame ? null : reset);
        if (Mini.inFrame) setTimeout(Mini.complete, 1400);
    }

    // ---------- Logique (appelée à pas fixe de 1/60 s) ----------
    function step(ms) {
        stateTime += ms;
        var playing = state === 'playing';

        layers.forEach(function (l) { l.update(playing); });

        // Le chat flotte doucement avant le départ
        if (state === 'ready') {
            cat.y = H / 2 - 25 + Math.sin(stateTime / 300) * 6;
            cat.frame = 1;
            return;
        }

        puffs.forEach(function (p) { p.x -= PIPE_SPEED; p.life -= 0.012; });
        puffs = puffs.filter(function (p) { return p.life > 0 && p.x > -70; });

        if (!playing) return;

        cat.vy += 0.25;
        cat.y += cat.vy;
        cat.frame = cat.vy > 1 ? 0 : (cat.vy < -1 ? 2 : 1);

        // Nouveaux piliers
        var last = pipes[pipes.length - 1];
        if (!last || W - last.x >= PIPE_SPACING) addPipe(W);

        // Collision avec le chat (hitbox un peu plus petite que le sprite)
        var hb = { x: cat.x + 8, y: cat.y + 8, w: cat.w - 16, h: cat.h - 14 };

        for (var i = pipes.length - 1; i >= 0; i--) {
            var p = pipes[i];
            p.x -= PIPE_SPEED;

            // Zone mortelle = le nuage visible (plus étroit que l'image, et pointu au bout)
            var px0 = p.x + PIPE_HIT_X, px1 = p.x + PIPE_W - PIPE_HIT_X;
            if (hb.x < px1 && hb.x + hb.w > px0 &&
                (hb.y < p.openingY - PIPE_HIT_Y || hb.y + hb.h > p.openingY + PIPE_GAP + PIPE_HIT_Y)) {
                return lose();
            }
            if (!p.scored && p.x + PIPE_W < cat.x) {
                p.scored = true;
                score++;
                if (score >= GOAL) return win();
            }
            if (p.x + PIPE_W < -10) pipes.splice(i, 1);
        }

        if (cat.y < 0 || cat.y + cat.h > H) lose();
    }

    // ---------- Dessin ----------
    function drawPipe(p) {
        var im = img.pipe;
        ctx.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, p.x, 0, PIPE_W, p.openingY);
        var bottomY = p.openingY + PIPE_GAP;
        ctx.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, p.x, bottomY, PIPE_W, H - bottomY);
    }

    function drawText(text, x, y, size, align) {
        ctx.save();
        ctx.font = 'bold ' + size + 'px system-ui, Arial, sans-serif';
        ctx.textAlign = align || 'left';
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,.55)';
        ctx.fillStyle = '#fff';
        ctx.strokeText(text, x, y);
        ctx.fillText(text, x, y);
        ctx.restore();
    }

    function render() {
        fit();
        ctx.clearRect(0, 0, W, H);
        layers.forEach(function (l) { l.draw(); });

        pipes.forEach(drawPipe);

        puffs.forEach(function (p) {
            ctx.globalAlpha = Math.max(0, p.life);
            ctx.drawImage(img.puff, p.x, p.y, 60, 20);
        });
        ctx.globalAlpha = 1;

        // Chat (feuille de 3 images de 160x150)
        ctx.drawImage(img.cat, cat.frame * 160, 0, 160, 150, cat.x, cat.y, 53, 50);

        drawText('Nuages : ' + score + ' / ' + GOAL, 12, 26, 18);

        if (state === 'ready') {
            drawText(Mini.isTouch ? 'Touche l’écran pour battre des pattes'
                                  : 'Espace ou clic pour battre des pattes',
                     W / 2, H - 28, 17, 'center');
        }
    }

    // ---------- Commandes ----------
    window.addEventListener('keydown', function (e) {
        if (e.repeat) return;
        if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyZ') {
            e.preventDefault();
            flap();
        }
    });
    // Le canvas ET la page entière réagissent (utile en plein écran sur mobile)
    document.body.addEventListener('pointerdown', function (e) {
        if (banner.el.contains(e.target)) return;    // laisse le bandeau gérer ses boutons
        e.preventDefault();
        flap();
    });

    // ---------- Démarrage ----------
    Mini.loadImages({
        l1: 'assets/layer1.png',
        l2: 'assets/layer2.png',
        l3: 'assets/layer3.png',
        l4: 'assets/layer4.png',
        pipe: 'assets/TuyauNuage.png',
        puff: 'assets/nuage.png',
        cat: 'assets/CJB.png'
    }).then(function (images) {
        img = images;
        layers = [
            new Layer(img.l1, 0.2),
            new Layer(img.l2, 0.4),
            new Layer(img.l3, 1),
            new Layer(img.l4, 1.5)
        ];
        reset();
        Mini.loop(step, render);
    });
})();
