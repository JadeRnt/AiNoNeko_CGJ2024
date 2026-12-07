class Platform {
    constructor(game, x, y, width, height) {
        this.game = game;
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.image = document.getElementById("nuage");
    }

    draw(context) {
        context.fillStyle = 'rgba(255, 255, 255, 0)';
        context.fillRect(this.x, this.y, this.width, this.height);
        context.drawImage(
            this.image,
            this.x,
            this.y,
            this.width,
            this.height
        );
    }
}