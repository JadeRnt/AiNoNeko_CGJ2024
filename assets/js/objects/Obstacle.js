/*
 * Un objet du décor sur le chemin d'un chat.
 *
 *  - solid = true  : obstacle. Quand le chat le touche, il s'assoit, puis le mini-jeu `miniGame` s'ouvre.
 *                    Une fois réussi, l'obstacle disparaît et le chat peut continuer.
 *  - solid = false : simple décor, le chat passe devant.
 *
 * `x` est la position de l'objet dans le monde, mesurée depuis le départ du chat.
 * `hitX0` / `hitX1` délimitent la partie réellement dessinée de l'image (le reste est transparent),
 * pour que le chat s'arrête au bord visible de l'objet et pas au bord de l'image.
 *
 * Le chat noir va vers la droite : les objets arrivent de la droite (x - distance).
 * Le chat blanc va vers la gauche : les objets arrivent de la gauche, c'est le miroir.
 */
(function () {
    'use strict';

    var SIZE = 500;

    function Obstacle(config) {
        this.side = config.side;                // 'black' ou 'white'
        this.x = config.x;
        this.y = config.y;
        this.width = config.width;
        this.height = config.height;
        this.image = config.image;
        this.hitX0 = config.hitX0 || 0;
        this.hitX1 = config.hitX1 || config.width;
        this.solid = !!config.solid;
        this.noseX = config.noseX;              // position à l'écran du nez du chat
        this.miniGame = config.miniGame;
        this.triggered = false;                 // le mini-jeu est en cours / en attente
        this.cleared = false;                   // le mini-jeu a été réussi
        this.alpha = 1;
    }

    // Position à l'écran du bord gauche de l'image
    Obstacle.prototype.screenX = function (distance) {
        return this.side === 'black'
            ? this.x - distance
            : (SIZE - this.x - this.width) + distance;
    };

    // Distance que le chat doit avoir parcourue pour toucher l'obstacle
    Obstacle.prototype.contactDistance = function () {
        return this.side === 'black'
            ? this.x + this.hitX0 - this.noseX
            : this.noseX - this.hitX1 - (SIZE - this.x - this.width);
    };

    Obstacle.prototype.update = function (dt) {
        if (this.cleared && this.alpha > 0) {
            this.alpha = Math.max(0, this.alpha - dt * 2.5);     // petit fondu à la disparition
        }
    };

    Obstacle.prototype.draw = function (ctx, distance) {
        if (this.alpha <= 0) return;
        var sx = this.screenX(distance);
        if (sx > SIZE || sx + this.width < 0) return;            // hors de l'écran
        ctx.globalAlpha = this.alpha;
        ctx.drawImage(this.image, sx, this.y, this.width, this.height);
        ctx.globalAlpha = 1;
    };

    window.Obstacle = Obstacle;
})();
