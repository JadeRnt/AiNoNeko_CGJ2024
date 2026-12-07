/* Calque animé de l'écran titre : il flotte doucement de haut en bas. */
(function () {
    'use strict';

    function LayerMainPage(image, x, y, speed, verticalRange) {
        this.image = image;
        this.x = x;
        this.originalY = y;
        this.speed = speed;
        this.verticalRange = verticalRange;
        this.time = 0;
    }

    LayerMainPage.prototype.update = function (deltaTime) {
        this.time += deltaTime * this.speed;
        this.image.style.top = (this.originalY + Math.sin(this.time) * this.verticalRange) + 'px';
    };

    window.LayerMainPage = LayerMainPage;
})();
