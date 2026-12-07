/* Ensemble de calques d'un monde (noir ou blanc), du plus lointain au sol. */
(function () {
    'use strict';

    // layerDefs : [{ img: <image>, speed: <parallaxe> }, ...]
    function Background(layerDefs, direction, startOffset) {
        this.direction = direction;
        this.layers = layerDefs.map(function (def) {
            return new window.Layer(def.img, def.speed, startOffset || 0);
        });
    }

    Background.prototype.draw = function (ctx, scroll) {
        var dir = this.direction;
        this.layers.forEach(function (layer) { layer.draw(ctx, scroll, dir); });
    };

    window.Background = Background;
})();
