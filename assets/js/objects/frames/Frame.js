export class Frame {
    constructor(player, image, nbUsedFrame, nbFrameTotal) {
        this.player = player
        this.image = image
        this.width = this.image.width / nbFrameTotal;
        this.height = this.image.height;
        this.frameX = 0
        this.frameY = 0
        this.currentFrame = 0
        this.frameSize = this.image.width / nbFrameTotal;
        this.maxFrame = nbUsedFrame;
        this.lastChange = 0;
    }

    nextFrame() {
        this.currentFrame = ++this.currentFrame % this.maxFrame;
        this.frameX = this.currentFrame * this.frameSize;
    }

    update(deltaTime) {
        this.lastChange += deltaTime;
        if (this.lastChange > 300) {
            this.nextFrame();
            this.lastChange = 0;
        }
    }

    draw(context) {
        let startingPoint
        if (this.player.isMirrored) {
            startingPoint = this.player.game.width - this.player.width
        } else {
            startingPoint = 40
        }
        context.drawImage(
            this.image,
            this.frameX,
            this.frameY,
            this.frameSize,
            this.image.height,
            startingPoint,
            this.player.y,
            this.width,
            this.height
        )
    }
}