import Phaser from 'phaser'
import { RenderLayers } from '../engine/RenderLayers'
import { hear, tell } from '../islandBus'
import type { DayPhase } from '../sanctuary/types'
import { LABEL_DEPTH, standDepth } from './DecorSystem'

/** KONO's boat in the island's little cove (tap it to sail to the Lantern Isles), and a lantern on the hill for
 * every one KONO has lit out there (store/lanternIsles). They glow in the evening and at night. */
const MOORINGS = [{ x: 0.5, y: 0.85 }, { x: 0.2, y: 0.845 }, { x: 0.83, y: 0.835 }, { x: 0.1, y: 0.7 }, { x: 0.93, y: 0.7 }]
const POSTS: Record<string, { x: number; y: number }> = { beach: { x: 0.36, y: 0.352 }, forest: { x: 0.5, y: 0.39 }, snow: { x: 0.64, y: 0.352 } }
const TINT: Record<DayPhase, number> = { morning: 0xffffff, afternoon: 0xffffff, evening: 0xf0d8c8, night: 0xb4bce0 }

export class HarborSystem {
  private readonly scene: Phaser.Scene
  private bounds = new Phaser.Geom.Rectangle()
  private phase: DayPhase = 'afternoon'
  private still = false
  private boat: Phaser.GameObjects.Image | null = null
  private posts = new Map<string, { image: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image }>()
  private lit: string[] = []
  /** A "!" over the boat until KONO has sailed once. */
  private mark: Phaser.GameObjects.Container | null = null
  private stop: (() => void) | null = null

  private at = MOORINGS[0]
  /** Whether something placed in Decorate is in the way of a mooring. */
  private readonly taken: (p: { x: number; y: number }) => boolean

  constructor(scene: Phaser.Scene, taken: (p: { x: number; y: number }) => boolean) { this.scene = scene; this.taken = taken }

  /** The boat ties up wherever there's room. */
  decorChanged(): void { this.at = MOORINGS.find(m => !this.taken(m)) ?? MOORINGS[0]; this.layout() }

  create(phase: DayPhase, reducedMotion: boolean): void {
    this.phase = phase
    this.still = reducedMotion
    this.stop = hear('lit', list => { this.lit = list; this.mark?.setVisible(list.includes('new')); if (list.some(id => POSTS[id])) this.load('isle-lantern', '/garden/isles/lantern-lit.webp', () => this.raise()) })
    this.load('isle-boat', '/garden/isles/boat.webp', () => {
      if (!this.stop || this.boat) return
      this.boat = this.scene.add.image(0, 0, 'isle-boat').setOrigin(0.5, 0.94).setDepth(RenderLayers.critters - 0.1)
      this.boat.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-24, -24, this.boat.width + 48, this.boat.height + 48), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
      this.boat.on('pointerdown', () => tell('sail', null))
      const badge = this.scene.add.graphics().fillStyle(0xffc93c, 1).lineStyle(2, 0x6b3a12, 0.9).fillCircle(0, 0, 10).strokeCircle(0, 0, 10)
      const bang = this.scene.add.text(0, -0.5, '!', { fontSize: '15px', fontFamily: 'system-ui, sans-serif', fontStyle: '900', color: '#5a2e0c' }).setOrigin(0.5)
      this.mark = this.scene.add.container(0, 0, [badge, bang]).setDepth(LABEL_DEPTH).setVisible(this.lit.includes('new'))
      this.layout()
    })
  }

  private load(key: string, src: string, then: () => void): void {
    if (this.scene.textures.exists(key)) { then(); return }
    this.scene.load.image(key, src)
    this.scene.load.once('filecomplete-image-' + key, then)
    this.scene.load.start()
  }

  private raise(): void {
    if (!this.stop) return
    if (!this.scene.textures.exists('isle-glow')) {
      const texture = this.scene.textures.createCanvas('isle-glow', 128, 128)
      if (!texture) return
      const light = texture.context.createRadialGradient(64, 64, 0, 64, 64, 64)
      light.addColorStop(0, 'rgba(255,205,120,.75)')
      light.addColorStop(0.35, 'rgba(255,170,70,.28)')
      light.addColorStop(1, 'rgba(255,150,50,0)')
      texture.context.fillStyle = light
      texture.context.fillRect(0, 0, 128, 128)
      texture.refresh()
    }
    for (const id of this.lit) if (POSTS[id] && !this.posts.has(id)) this.posts.set(id, {
      glow: this.scene.add.image(0, 0, 'isle-glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(RenderLayers.critters + 0.02),
      image: this.scene.add.image(0, 0, 'isle-lantern').setOrigin(0.5, 0.96).setDepth(RenderLayers.critters + 0.01),
    })
    this.layout()
  }

  private layout(): void {
    const { x, y, width, height } = this.bounds
    if (!width) return
    if (this.boat) this.boat.setPosition(x + width * this.at.x, y + height * this.at.y).setScale(width * 0.075 / this.boat.width).setTint(TINT[this.phase])
    if (this.boat) this.mark?.setPosition(this.boat.x, this.boat.y - this.boat.displayHeight - 12)
    const dark = this.phase === 'night' || this.phase === 'evening'
    this.posts.forEach((post, id) => {
      const at = POSTS[id], scale = width * 0.036 / post.image.width
      post.image.setPosition(x + width * at.x, y + height * at.y).setDepth(standDepth(at.y)).setScale(scale).setTint(TINT[this.phase])
      post.glow.setDepth(standDepth(at.y) + 0.001).setPosition(post.image.x + post.image.displayWidth * 0.32, post.image.y - post.image.displayHeight * 0.6).setDisplaySize(width * 0.15, width * 0.15).setVisible(dark)
    })
  }

  update(timeMs: number): void {
    if (this.boat && !this.still && this.bounds.width) this.boat.setY(this.bounds.y + this.bounds.height * this.at.y + Math.sin(timeMs / 700) * this.bounds.width * 0.0022).setAngle(Math.sin(timeMs / 1100) * 1.6)
  }

  resize(bounds: Phaser.Geom.Rectangle): void { this.bounds = new Phaser.Geom.Rectangle(bounds.x, bounds.y, bounds.width, bounds.height); this.layout() }
  setPhase(phase: DayPhase): void { if (phase === this.phase) return; this.phase = phase; this.layout() }
  setReducedMotion(still: boolean): void { this.still = still; this.boat?.setAngle(0); this.layout() }

  destroy(): void {
    this.stop?.()
    this.stop = null
    this.boat?.destroy()
    this.boat = null
    this.mark?.destroy()
    this.mark = null
    this.posts.forEach(p => { p.image.destroy(); p.glow.destroy() })
    this.posts.clear()
  }
}
