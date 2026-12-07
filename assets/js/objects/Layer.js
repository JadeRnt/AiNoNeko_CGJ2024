/*
 * Un calque de décor (image de 5511 x 688) qui défile en boucle.
 *
 * Le décor est dessiné à partir de la distance parcourue par le chat (`scroll`) :
 *   - le chat noir avance vers la droite  -> le décor défile vers la gauche (direction +1) ;
 *   - le chat blanc avance vers la gauche -> le décor défile vers la droite (direction -1).
 * `parallax` règle la vitesse du calque (1 = même vitesse que le sol, petit = loin derrière).
 */
(function () {
    'use strict';

    var VIEW = 500;      // taille (carrée) de la zone dessinée, en pixels logiques
    var CROP_Y = 168;    // on affiche la partie basse de l'image (lignes 168 à 668)

    function Layer(image, parallax, startOffset) {
        this.image = image;
        this.parallax = parallax;
        this.startOffset = startOffset || 0;
    }

    Layer.prototype.draw = function (ctx, scroll, direction) {
        var img = this.image;
        var iw = img.naturalWidth, ih = img.naturalHeight;
        if (!iw || !ih) return;

        var sh = Math.min(VIEW, ih - CROP_Y);                      // hauteur source
        var sy = Math.max(0, Math.min(CROP_Y, ih - sh));
        var sx = (this.startOffset + direction * scroll * this.parallax) % iw;
        if (sx < 0) sx += iw;                                      // modulo toujours positif

        // Le calque boucle : si la zone dépasse la fin de l'image, on dessine aussi le début
        var firstW = Math.min(VIEW, iw - sx);
        ctx.drawImage(img, sx, sy, firstW, sh, 0, 0, firstW, sh);
        if (firstW < VIEW) {
            ctx.drawImage(img, 0, sy, VIEW - firstW, sh, firstW, 0, VIEW - firstW, sh);
        }
    };

    window.Layer = Layer;
})();
