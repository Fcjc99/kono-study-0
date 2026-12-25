import Phaser from 'phaser'
import { RenderLayers } from '../engine/RenderLayers'
import { hear, tell, type BusDecor } from '../islandBus'
import { SIGN_TEXT_DEFAULTS, SIGN_TEXT_FONT_FAMILIES, buildAssetSrc, resolvePlacements, type BuildAsset } from '../data/buildAssets'
import type { BuildPlacement } from '../../store/model'

/** What's placed in Decorate, drawn inside the game so it stands among KONO and friends: whoever is lower on
 * the island is in front. Someone behind a house still shows, because the house turns see-through while they're
 * there. The page's own copy (components/SanctuaryDecorLayer) shows until this one is ready, and in Decorate. */
type Point = { x: number; y: number }
type Piece = {
  placement: BuildPlacement; asset: BuildAsset; flat: number; key: string
  image: Phaser.GameObjects.Image; snow: Phaser.GameObjects.Image | null
  /** Where its picture is on the island (shares), a little smaller than the picture's clear edges. */
  box: { x0: number; y0: number; x1: number; y1: number }
}
/** Everything that stands on the island is sorted by its foot: see also KonoMascotSystem and FriendsSystem. */
export const standDepth = (y: number): number => RenderLayers.critters + 0.3 + y * 0.12
/** Name tags, "!" marks and balloons: over whatever is standing in front. */
export const LABEL_DEPTH = RenderLayers.critters + 0.52
const FLAT: Partial<Record<BuildAsset['layer'], number>> = { ground: 1, 'ground-detail': 1, terrain: 1, border: 2 }
const SEE_THROUGH = 0.5
const REFERENCE = 1448

export class DecorSystem {
  private readonly scene: Phaser.Scene
  private bounds = new Phaser.Geom.Rectangle()
  private still = false
  private view: BusDecor | null = null
  private pieces: Piece[] = []
  private stop: (() => void) | null = null
  private turn = 0
  private bakedFor = 0
  private nextLook = 0
  /** Called when what's standing where has changed. */
  onChange: (() => void) | null = null

  constructor(scene: Phaser.Scene) { this.scene = scene }

  create(reducedMotion: boolean): void {
    this.still = reducedMotion
    this.stop = hear('decor', view => { this.view = view; this.rebuild() })
  }

  /** Loads the pictures for what's placed, then draws each piece once, just as big as it's shown. */
  private rebuild(): void {
    const turn = ++this.turn, view = this.view
    if (!view) { this.clear(); this.onChange?.(); return }
    if (!this.bounds.width) return
    const list = resolvePlacements(view.placements), wanted = new Map<string, string>()
    for (const { asset } of list) {
      const src = buildAssetSrc(asset, view.phase)
      wanted.set('decor:' + src, src)
      if (asset.snowfall) wanted.set('decor:' + asset.snowfall.src, asset.snowfall.src)
    }
    const missing = [...wanted].filter(([key]) => !this.scene.textures.exists(key))
    let left = missing.length
    const ready = () => { if (turn === this.turn && this.stop) this.draw(list, view) }
    if (!left) { ready(); return }
    for (const [key, src] of missing) {
      const one = () => { this.scene.load.off('loaderror', failed); if (--left === 0) ready() }
      const failed = (file: { key?: string }) => { if (file.key === key) { this.scene.load.off('filecomplete-image-' + key, one); one() } }
      this.scene.load.once('filecomplete-image-' + key, one)
      this.scene.load.on('loaderror', failed)
      this.scene.load.image(key, src)
    }
    this.scene.load.start()
  }

  private clear(): void {
    for (const p of this.pieces) { p.image.destroy(); p.snow?.destroy(); if (this.scene.textures.exists(p.key)) this.scene.textures.remove(p.key) }
    this.pieces = []
  }

  private draw(list: ReturnType<typeof resolvePlacements>, view: BusDecor): void {
    this.clear()
    this.bakedFor = this.bounds.width
    // A picture that didn't load leaves the page's copy showing instead.
    let whole = true
    list.forEach(({ placement, asset }, i) => { if (!this.add(placement, asset, view, i)) whole = false })
    if (!whole) this.clear()
    this.place()
    this.onChange?.()
    tell('decorDrawn', whole ? view.key : '')
  }

  private add(p: BuildPlacement, asset: BuildAsset, view: BusDecor, i: number): boolean {
    const from = 'decor:' + buildAssetSrc(asset, view.phase)
    if (!this.scene.textures.exists(from)) return false
    const source = this.scene.textures.get(from).getSourceImage() as HTMLImageElement
    const w = asset.width / REFERENCE * this.bounds.width, h = w * source.height / source.width
    const turned = new Phaser.Math.Vector2(), rad = Phaser.Math.DegToRad(p.rotation), skew = Math.tan(Phaser.Math.DegToRad(p.skewX))
    const corner = (x: number, y: number) => { const sx = x * (p.flipX ? -1 : 1) * p.scale, sy = y * p.scale, kx = sx + skew * sy; return turned.set(kx * Math.cos(rad) - sy * Math.sin(rad), kx * Math.sin(rad) + sy * Math.cos(rad)).clone() }
    const top = -h * asset.anchor.y, corners = [corner(-w / 2, top), corner(w / 2, top), corner(-w / 2, top + h), corner(w / 2, top + h)]
    const x0 = Math.min(...corners.map(c => c.x)), x1 = Math.max(...corners.map(c => c.x)), y0 = Math.min(...corners.map(c => c.y)), y1 = Math.max(...corners.map(c => c.y)), edge = 8
    const key = 'placed-' + this.turn + '-' + i, sharp = this.sharp, cw = Math.ceil(x1 - x0) + edge * 2, ch = Math.ceil(y1 - y0) + edge * 2
    const texture = this.scene.textures.createCanvas(key, cw * sharp, ch * sharp)
    if (!texture) return false
    const g = texture.context
    g.scale(sharp, sharp)
    g.translate(edge - x0, edge - y0)
    g.rotate(rad); g.transform(1, 0, skew, 1, 0, 0); g.scale((p.flipX ? -1 : 1) * p.scale, p.scale)
    g.imageSmoothingQuality = 'high'
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 5 * sharp; g.shadowOffsetY = 3 * sharp
    g.drawImage(source, -w / 2, top, w, h)
    g.shadowColor = 'transparent'
    if (asset.signArea && p.text) this.write(g, p, { x: -w / 2 + asset.signArea.x * w, y: top + asset.signArea.y * h, w: asset.signArea.width * w, h: asset.signArea.height * h })
    texture.refresh()
    const flat = FLAT[asset.layer] ?? 0, image = this.scene.add.image(0, 0, key).setOrigin((edge - x0) / cw, (edge - y0) / ch)
    let snow: Phaser.GameObjects.Image | null = null
    if (asset.snowfall && this.scene.textures.exists('decor:' + asset.snowfall.src)) {
      const sheet = this.scene.textures.get('decor:' + asset.snowfall.src), full = sheet.getSourceImage() as HTMLImageElement, fw = full.width / asset.snowfall.frames
      for (let f = 0; f < asset.snowfall.frames; f++) if (!sheet.has(String(f))) sheet.add(String(f), 0, Math.round(f * fw), 0, Math.round(fw), full.height)
      snow = this.scene.add.image(0, 0, sheet.key, '0').setOrigin(0.5, asset.anchor.y).setRotation(rad).setFlipX(p.flipX)
    }
    const W = this.bounds.width, H = this.bounds.height, inX = (x1 - x0) * 0.1, inY = (y1 - y0) * 0.08
    this.pieces.push({ placement: p, asset, flat, key, image, snow, box: { x0: p.x + (x0 + inX) / W, x1: p.x + (x1 - inX) / W, y0: p.y + (y0 + inY) / H, y1: p.y + (y1 - inY) / H } })
    return true
  }

  /** A sign's own words, in its font, wrapped to fit its blank patch. */
  private write(g: CanvasRenderingContext2D, p: BuildPlacement, area: { x: number; y: number; w: number; h: number }): void {
    const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16, size = root * (p.textSize ?? SIGN_TEXT_DEFAULTS.size)
    const font = '700 ' + size + 'px ' + SIGN_TEXT_FONT_FAMILIES[p.textFont ?? SIGN_TEXT_DEFAULTS.font]
    g.save()
    g.beginPath(); g.rect(area.x, area.y, area.w, area.h); g.clip()
    g.translate(area.x + area.w / 2, area.y + area.h / 2)
    if (p.flipX) g.scale(-1, 1)
    g.font = font; g.fillStyle = p.textColor ?? SIGN_TEXT_DEFAULTS.color; g.textAlign = 'center'; g.textBaseline = 'middle'
    const lines: string[] = [], room = area.w - 4
    for (const part of (p.text ?? '').split('\n')) {
      let line = ''
      for (const word of part.split(/\s+/)) {
        const next = line ? line + ' ' + word : word
        if (line && g.measureText(next).width > room) { lines.push(line); line = word } else line = next
        // A word longer than the sign breaks across lines.
        while (g.measureText(line).width > room && line.length > 1) { let n = line.length - 1; while (n > 1 && g.measureText(line.slice(0, n)).width > room) n--; lines.push(line.slice(0, n)); line = line.slice(n) }
      }
      lines.push(line)
    }
    lines.forEach((line, i) => g.fillText(line, 0, (i - (lines.length - 1) / 2) * size * 1.15))
    g.restore()
  }

  private get sharp(): number { return Number(this.scene.registry.get('sanctuaryDensity')) || 1 }
  private place(): void {
    const { x, y, width, height } = this.bounds, grow = this.bakedFor ? width / this.bakedFor : 1
    this.pieces.forEach((p, i) => {
      const depth = p.flat ? RenderLayers.critters + 0.03 + p.flat * 0.03 + i * 0.0001 : standDepth(p.placement.y) + i * 0.00001
      p.image.setPosition(x + width * p.placement.x, y + height * p.placement.y).setScale(grow / this.sharp).setDepth(depth)
      p.snow?.setPosition(p.image.x, p.image.y).setScale(p.asset.width / REFERENCE * width / p.snow.width * p.placement.scale).setDepth(depth + 0.000005)
    })
  }

  /** Is this spot hidden behind something that stands in front of it? */
  covers(at: Point): boolean { return this.pieces.some(p => !p.flat && this.hides(p, at)) }
  private hides(p: Piece, at: Point): boolean { return at.y < p.placement.y && at.x > p.box.x0 && at.x < p.box.x1 && at.y > p.box.y0 && at.y - 0.05 < p.box.y1 }
  /** Is something placed right here, whatever is in front? */
  touches(at: Point, wide = 0.04, tall = 0.06): boolean { return this.pieces.some(p => at.x + wide > p.box.x0 && at.x - wide < p.box.x1 && at.y > p.box.y0 && at.y - tall < p.box.y1) }

  /** `who`: where KONO, friends and things to pick up are. A piece hiding any of them turns see-through. */
  update(timeMs: number, dt: number, who: Point[]): void {
    if (!this.pieces.length) return
    const snow = this.still ? 0 : timeMs / 1000
    for (const p of this.pieces) {
      if (p.snow && p.asset.snowfall) p.snow.setFrame(String(Math.floor(snow * p.asset.snowfall.fps) % p.asset.snowfall.frames), false, false)
      if (p.flat) continue
      const to = who.some(at => this.hides(p, at)) ? SEE_THROUGH : 1, now = p.image.alpha
      if (Math.abs(to - now) < 0.01) { if (now !== to) p.image.setAlpha(to) } else p.image.setAlpha(this.still ? to : now + (to - now) * Math.min(1, dt * 7))
      p.snow?.setAlpha(p.image.alpha)
    }
    // Drawn again, sharp, once a new size has settled.
    if (this.nextLook && timeMs > this.nextLook) { this.nextLook = 0; this.rebuild() }
  }

  resize(bounds: Phaser.Geom.Rectangle): void {
    const first = !this.bounds.width
    this.bounds = new Phaser.Geom.Rectangle(bounds.x, bounds.y, bounds.width, bounds.height)
    if (first) { this.rebuild(); return }
    this.place()
    if (this.pieces.length && Math.abs(this.bounds.width / (this.bakedFor || 1) - 1) > 0.04) this.nextLook = this.scene.time.now + 350
  }
  setReducedMotion(still: boolean): void { this.still = still }

  destroy(): void {
    this.turn++
    this.stop?.()
    this.stop = null
    this.onChange = null
    this.clear()
    tell('decorDrawn', '')
  }
}
