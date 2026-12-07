export class JumpAnimation {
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

    update(deltaTime) {
        if (this.player.yVelocity < 0) {
            this.currentFrame = 0;
        } else if (Math.abs(this.player.yVelocity) <= 1 && (this.currentFrame === 0 || this.currentFrame === 1)) {
            this.currentFrame = 1;
        } else if (this.player.yVelocity > 0 && this.player.yVelocity < Math.abs(this.player.jumpHeight) * 0.85) {
            this.currentFrame = 2;
        } else if (this.player.yVelocity >= Math.abs(this.player.jumpHeight) * 0.85) {
            this.currentFrame = 3;
        } else {
            if (this.player.xVelocity < 0) this.player.frame = 3;
            if (this.player.xVelocity > 0) this.player.frame = 2;
            else this.player.frame = this.player.isMirrored ? 3 : 2;
        }

        this.frameX = this.currentFrame * this.frameSize;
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