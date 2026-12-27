import Phaser from 'phaser'
import { RenderLayers } from '../engine/RenderLayers'
import { hear, tell, type BusFavor, type BusFriend } from '../islandBus'
import type { DayPhase } from '../sanctuary/types'
import { LABEL_DEPTH, standDepth } from './DecorSystem'

/** KONO's friends on the island (store/islandFriends): they wander the paths, stop to look around, chat,
 * and show a "!" when they'd like a favor. A favor's things (dropped acorns, drifting snowflakes, the friend
 * itself playing hide-and-seek) are tapped, or picked up by KONO when it walks over them. A parcel turns up
 * on some days. With reduced motion friends stay put and nothing drifts. At night everyone has gone home. */
type Point = { x: number; y: number }
type Pal = {
  id: string; name: string; asks: boolean; chats: string[]; at: Point; path: Point[]; node: number; rest: number; right: boolean; hidden: boolean
  image: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Ellipse; tag: Phaser.GameObjects.Container; mark: Phaser.GameObjects.Container
}
type Thing = { at: Point; seed: number; born: number; drift: boolean; image: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Ellipse }

// Open ground on every season's island, and which spots join up (the paths KONO walks too).
const SPOTS: readonly Point[] = [
  { x: 0.300, y: 0.560 }, { x: 0.392, y: 0.555 }, { x: 0.420, y: 0.492 }, { x: 0.545, y: 0.474 }, { x: 0.680, y: 0.485 },
  { x: 0.720, y: 0.560 }, { x: 0.730, y: 0.650 }, { x: 0.660, y: 0.740 }, { x: 0.425, y: 0.715 }, { x: 0.385, y: 0.640 }, { x: 0.270, y: 0.640 },
]
const LINKS: readonly (readonly number[])[] = [[1, 10], [0, 2, 9], [1, 3], [2, 4], [3, 5], [4, 6], [5, 7], [6], [9], [8, 1, 10], [0, 9]]
const PARCEL_SPOTS: readonly Point[] = [{ x: 0.6, y: 0.74 }, { x: 0.44, y: 0.66 }, { x: 0.7, y: 0.62 }, { x: 0.36, y: 0.6 }, { x: 0.56, y: 0.55 }, { x: 0.7, y: 0.53 }, { x: 0.28, y: 0.62 }, { x: 0.46, y: 0.53 }, { x: 0.66, y: 0.7 }, { x: 0.34, y: 0.68 }, { x: 0.74, y: 0.6 }]
const SIZE = 0.06
const TINT: Record<DayPhase, number> = { morning: 0xffffff, afternoon: 0xffffff, evening: 0xf0d8c8, night: 0x9aa4cc }
const THING_ART: Record<string, string> = { butterfly: '/garden/strip/butterfly.webp' }
const FONT = 'system-ui, sans-serif'

export class FriendsSystem {
  private readonly scene: Phaser.Scene
  private readonly konoAt: () => Point
  private readonly open: (p: Point) => boolean
  private readonly sendKono: (p: Point) => void
  private bounds = new Phaser.Geom.Rectangle()
  private phase: DayPhase = 'afternoon'
  private still = false
  private away = false
  private pals: Pal[] = []
  private things: Thing[] = []
  private favor: BusFavor | null = null
  private got = 0
  private parcel: Phaser.GameObjects.Container | null = null
  private balloon: { pal: Pal; box: Phaser.GameObjects.Container; half: number; until: number } | null = null
  private nextChat = 0
  private helping: { thing: Thing | null; by: number } | null = null
  private stops: (() => void)[] = []
  private wanted: BusFriend[] = []
  /** What a friend hides behind: a clump of flowers, or a little fir in winter. */
  private cover: Phaser.GameObjects.Image | null = null
  private snowy = false
  private parcelAt: Point = PARCEL_SPOTS[0]

  constructor(scene: Phaser.Scene, kono: { at: () => Point; open: (p: Point) => boolean; send: (p: Point) => void }) {
    this.scene = scene
    this.konoAt = kono.at
    this.open = kono.open
    this.sendKono = kono.send
  }

  create(phase: DayPhase, reducedMotion: boolean, snowy: boolean): void {
    this.snowy = snowy
    this.phase = phase
    this.still = reducedMotion
    this.nextChat = this.scene.time.now + 9_000
    this.load('hideout', this.snowy ? '/garden/registered-22.8.6/christmas/tree-outdoor/afternoon.webp' : '/garden/strip/flower-grass.webp', () => { if (this.stops.length && !this.cover) { this.cover = this.scene.add.image(0, 0, 'hideout').setOrigin(0.5, 0.94).setVisible(false); this.layout() } })
    this.stops = [
      hear('friends', list => this.setFriends(list)), hear('favor', f => this.setFavor(f)), hear('parcel', on => this.setParcel(on)),
      hear('away', on => { this.away = on; this.layout() }),
      hear('say', s => { const pal = this.pals.find(p => p.id === s.friend); if (pal) this.talk(pal, s.text) }),
      hear('help', () => this.help()),
    ]
  }

  private get home(): boolean { return this.away || this.phase === 'night' }
  private load(key: string, src: string, then: () => void): void {
    if (this.scene.textures.exists(key)) { then(); return }
    this.scene.load.image(key, src)
    this.scene.load.once('filecomplete-image-' + key, then)
    this.scene.load.start()
  }

  private setFriends(list: BusFriend[]): void {
    this.wanted = list
    for (const p of this.pals) if (!list.some(f => f.id === p.id)) { p.image.destroy(); p.shadow.destroy(); p.tag.destroy(); p.mark.destroy(); if (this.balloon?.pal === p) this.hush() }
    this.pals = this.pals.filter(p => list.some(f => f.id === p.id))
    list.forEach((f, i) => {
      const pal = this.pals.find(p => p.id === f.id)
      if (pal) { pal.asks = f.asks; return }
      this.load('friend-' + f.id, '/garden/friends/' + f.id + '.webp', () => { if (this.stops.length && this.wanted.some(w => w.id === f.id) && !this.pals.some(p => p.id === f.id)) this.addPal(f, i) })
    })
  }

  private addPal(f: BusFriend, i: number): void {
    const clear = SPOTS.map((_, n) => n).filter(n => this.open(SPOTS[n])), first = [4, 8, 0][i % 3], node = clear.includes(first) || !clear.length ? first : clear[(i * 3) % clear.length], at = { ...SPOTS[node] }
    const image = this.scene.add.image(0, 0, 'friend-' + f.id).setOrigin(0.5, 0.96)
    // The whole tile around a friend can be tapped, not just its pixels (they're small on a phone).
    image.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-30, -30, image.width + 60, image.height + 60), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
    const shadow = this.scene.add.ellipse(0, 0, 10, 4, 0x1c2a18, 0.22)
    const text = this.scene.add.text(0, 0, f.name, { fontSize: '10px', fontFamily: FONT, fontStyle: '700', color: '#ffffff', padding: { x: 1, y: 1 } }).setOrigin(0.5)
    const plate = this.scene.add.graphics(), w = text.width + 10
    plate.fillStyle(0x1d1a2b, 0.62).fillRoundedRect(-w / 2, -7.5, w, 15, 4)
    const badge = this.scene.add.graphics()
    badge.fillStyle(0xffc93c, 1).lineStyle(2, 0x6b3a12, 0.9).fillCircle(0, 0, 10).strokeCircle(0, 0, 10)
    const bang = this.scene.add.text(0, -0.5, '!', { fontSize: '15px', fontFamily: FONT, fontStyle: '900', color: '#5a2e0c' }).setOrigin(0.5)
    const pal: Pal = { ...f, at, path: [], node, rest: 1.5 + i * 1.7, right: i % 2 === 0, hidden: false, image, shadow, tag: this.scene.add.container(0, 0, [plate, text]), mark: this.scene.add.container(0, 0, [badge, bang]) }
    image.on('pointerdown', () => this.tapPal(pal))
    this.pals.push(pal)
    this.layout()
    if (this.favor?.friend === pal.id && this.favor.kind === 'seek') this.hide(pal)
  }

  private tapPal(pal: Pal): void {
    if (this.favor?.kind === 'seek' && this.favor.friend === pal.id) { this.count(pal.at); return }
    tell('tapFriend', pal.id)
  }

  /* ── Favors ─────────────────────────────────────────────────────────────────────────────────────────── */

  private setFavor(favor: BusFavor | null): void {
    this.things.forEach(t => { t.image.destroy(); t.glow.destroy() })
    this.things = []
    this.helping = null
    this.got = 0
    this.favor = favor
    for (const p of this.pals) p.hidden = false
    this.cover?.setVisible(false)
    if (!favor) { this.layout(); return }
    if (favor.kind === 'seek') { const pal = this.pals.find(p => p.id === favor.friend); if (pal) this.hide(pal); return }
    const key = 'favor-' + favor.thing
    this.load(key, THING_ART[favor.thing] ?? '/garden/finds/' + favor.thing + '.webp', () => { if (this.favor === favor && !this.things.length) for (let i = 0; i < favor.n; i++) this.addThing(key, i) })
  }

  private addThing(key: string, i: number): void {
    const drift = this.favor?.kind === 'catch', taken = this.things.map(t => t.at)
    // Spread over the island: the spot farthest from the others, of a few tries.
    let at: Point = SPOTS[i % SPOTS.length], best = -1
    for (let k = 0; k < 26; k++) {
      const p = { x: Phaser.Math.FloatBetween(0.24, 0.76), y: Phaser.Math.FloatBetween(0.44, 0.76) }
      if (!this.open(p)) continue
      const far = Math.min(1, ...taken.map(q => Math.hypot(q.x - p.x, q.y - p.y)), Math.hypot(this.konoAt().x - p.x, this.konoAt().y - p.y) * 1.5)
      if (far > best) { best = far; at = p }
    }
    const glow = this.scene.add.ellipse(0, 0, 10, 6, 0xfff3b0, 0.55), image = this.scene.add.image(0, 0, key).setOrigin(0.5, 0.8)
    image.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-36, -36, image.width + 72, image.height + 72), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
    const thing: Thing = { at, seed: i * 1.7, born: this.scene.time.now + i * 120, drift, image, glow }
    image.on('pointerdown', () => this.take(thing))
    this.things.push(thing)
    this.layout()
  }

  private take(thing: Thing): void {
    if (!this.things.includes(thing)) return
    this.things = this.things.filter(t => t !== thing)
    if (this.helping?.thing === thing) this.helping = null
    thing.glow.destroy()
    const { image } = thing
    image.disableInteractive()
    if (this.still) image.destroy()
    else this.scene.tweens.add({ targets: image, y: image.y - 34, alpha: 0, scale: image.scale * 1.5, duration: 380, ease: 'Quad.Out', onComplete: () => image.destroy() })
    this.count(thing.at)
  }

  private count(at: Point): void {
    const favor = this.favor
    if (!favor || this.got >= favor.n) return
    this.got++
    this.pop(this.got + '/' + favor.n, at)
    if (favor.kind === 'seek') { const pal = this.pals.find(p => p.id === favor.friend); if (pal) { if (this.got < favor.n) this.hide(pal); else pal.hidden = false } }
    tell('got', this.got)
  }

  /** Off to a new hiding place, where just its ears show. */
  private hide(pal: Pal): void {
    const spots = SPOTS.map((_, i) => i).filter(i => i !== pal.node && Math.hypot(SPOTS[i].x - pal.at.x, SPOTS[i].y - pal.at.y) > 0.13)
    this.hush()
    const move = () => { pal.node = Phaser.Utils.Array.GetRandom(spots); pal.at = { ...SPOTS[pal.node] }; pal.path = []; pal.hidden = true; pal.image.setAlpha(1); this.layout() }
    if (this.still) { move(); return }
    this.scene.tweens.add({ targets: pal.image, alpha: 0, duration: 260, onComplete: move })
  }

  /** "KONO, help!": KONO hurries to the nearest one (and has it after a moment, even if the way is long). */
  private help(): void {
    const favor = this.favor
    if (!favor || this.home || this.got >= favor.n) return
    const me = this.konoAt(), near = (p: Point) => Math.hypot(p.x - me.x, p.y - me.y)
    const thing = [...this.things].sort((a, b) => near(a.at) - near(b.at))[0] ?? null
    const at = thing?.at ?? this.pals.find(p => p.id === favor.friend)?.at
    if (!at) return
    this.sendKono(at)
    this.helping = { thing, by: this.scene.time.now + (this.still ? 300 : 3_200) }
  }

  /* ── The parcel ─────────────────────────────────────────────────────────────────────────────────────── */

  private setParcel(on: boolean): void {
    if (!on) { this.parcel?.destroy(); this.parcel = null; return }
    if (this.parcel) return
    this.load('parcel', '/garden/strip/parcel.webp', () => {
      if (this.parcel || !this.stops.length) return
      const shadow = this.scene.add.ellipse(0, 1, 32, 8, 0x1c2a18, 0.22), box = this.scene.add.image(0, 2, 'parcel').setOrigin(0.5, 1).setDisplaySize(36, 36)
      this.parcel = this.scene.add.container(0, 0, [shadow, box]).setSize(56, 56)
      this.parcel.setInteractive({ hitArea: new Phaser.Geom.Rectangle(-6, -14, 68, 64), hitAreaCallback: Phaser.Geom.Rectangle.Contains, useHandCursor: true })
      this.parcel.on('pointerdown', () => tell('tapParcel', null))
      this.layout()
      if (this.still) return
      this.scene.tweens.add({ targets: box, y: { from: -90, to: 2 }, duration: 900, ease: 'Bounce.Out' })
      // A little rattle now and then: something's in there.
      this.scene.tweens.add({ targets: box, angle: { from: -4, to: 4 }, duration: 90, yoyo: true, repeat: 3, repeatDelay: 0, delay: 2_400, loop: -1, loopDelay: 4_200, onLoop: () => box.setAngle(0), onComplete: () => box.setAngle(0) })
    })
  }

  /* ── Talking ────────────────────────────────────────────────────────────────────────────────────────── */

  private hush(): void { this.balloon?.box.destroy(); this.balloon = null }
  private talk(pal: Pal, text: string): void {
    this.hush()
    if (this.home) return
    const label = this.scene.add.text(0, -6, text, { fontSize: '12px', fontFamily: FONT, fontStyle: '600', color: '#2a2233', align: 'center', wordWrap: { width: this.bounds.height < 400 ? 210 : 170, useAdvancedWrap: true }, lineSpacing: 2, padding: { x: 1, y: 1 } }).setOrigin(0.5, 1)
    const w = Math.max(44, label.width + 16), h = label.height + 11, box = this.scene.add.graphics()
    box.fillStyle(0xffffff, 0.97).lineStyle(1.5, 0x3b3046, 0.85).fillRoundedRect(-w / 2, -h, w, h, 8).strokeRoundedRect(-w / 2, -h, w, h, 8)
    box.fillTriangle(-5, -1, 5, -1, 0, 7).lineBetween(-5, 0, 0, 7).lineBetween(5, 0, 0, 7)
    this.balloon = { pal, box: this.scene.add.container(0, 0, [box, label]).setDepth(RenderLayers.critters + 0.68), half: w / 2 + 8, until: this.scene.time.now + 2_400 + text.length * 50 }
    pal.rest = Math.max(pal.rest, 2.6)
    pal.path = []
    this.layout()
  }
  private pop(text: string, at: Point): void {
    const { x, y } = this.px(at)
    const label = this.scene.add.text(x, y - 26, text, { fontSize: '20px', fontFamily: '"Arial Rounded MT Bold", system-ui, sans-serif', fontStyle: '900', color: '#ffd84a', stroke: '#4a2618', strokeThickness: 5, padding: { x: 3, y: 3 } }).setOrigin(0.5).setDepth(RenderLayers.critters + 0.72)
    if (this.still) { this.scene.time.delayedCall(900, () => label.destroy()); return }
    this.scene.tweens.add({ targets: label, scale: { from: 0.4, to: 1 }, duration: 160, ease: 'Back.Out' })
    this.scene.tweens.add({ targets: label, y: y - 58, alpha: 0, duration: 700, delay: 420, onComplete: () => label.destroy() })
  }

  /* ── Every frame ────────────────────────────────────────────────────────────────────────────────────── */

  update(timeMs: number, dt: number): void {
    if (!this.bounds.width) return
    if (!this.home) {
      if (!this.still) for (const pal of this.pals) this.wander(pal, dt)
      if (this.balloon && timeMs > this.balloon.until) this.hush()
      if (!this.balloon && !this.favor && this.pals.length && timeMs > this.nextChat) {
        this.nextChat = timeMs + Phaser.Math.Between(16_000, 30_000)
        const pal = Phaser.Utils.Array.GetRandom(this.pals)
        if (pal.chats.length) this.talk(pal, Phaser.Utils.Array.GetRandom(pal.chats))
      }
      // KONO picks up what it walks over; when it was asked to help, the one it set off for too.
      const me = this.konoAt()
      for (const t of [...this.things]) if (Math.hypot(t.at.x - me.x, t.at.y - me.y) < 0.035) this.take(t)
      if (this.helping && timeMs > this.helping.by) {
        const { thing } = this.helping, pal = this.pals.find(p => p.id === this.favor?.friend)
        this.helping = null
        if (thing) this.take(thing)
        else if (pal) this.count(pal.at)
      }
    }
    this.layout()
  }

  private wander(pal: Pal, dt: number): void {
    if (pal.hidden) return
    const kono = this.konoAt(), crowd = (p: Point) => Math.hypot(p.x - kono.x, (p.y - kono.y) * 0.8) < 0.085
    if (!pal.path.length) {
      // Standing right where KONO is: time to amble on (names and all would overlap).
      pal.rest -= crowd(pal.at) && this.balloon?.pal !== pal ? dt * 5 : dt
      if (pal.rest > 0) return
      // On along the path, not onto a friend who's already there.
      const free = LINKS[pal.node].filter(i => !this.pals.some(p => p !== pal && p.node === i) && this.open(SPOTS[i])), apart = free.filter(i => !crowd(SPOTS[i])), next = apart.length ? apart : free
      pal.rest = Phaser.Math.FloatBetween(2.5, 7)
      if (!next.length) return
      pal.node = Phaser.Utils.Array.GetRandom(next)
      pal.path = [{ ...SPOTS[pal.node] }]
    }
    const to = pal.path[0], dx = to.x - pal.at.x, dy = to.y - pal.at.y, d = Math.hypot(dx, dy), go = 0.032 * dt
    if (d <= go) { pal.at = to; pal.path.shift(); return }
    if (Math.abs(dx) > 0.004) pal.right = dx > 0
    pal.at = { x: pal.at.x + dx / d * go, y: pal.at.y + dy / d * go }
  }

  private px(p: Point): Point { return { x: this.bounds.x + this.bounds.width * p.x, y: this.bounds.y + this.bounds.height * p.y } }
  private layout(): void {
    if (!this.bounds.width) return
    const now = this.scene.time.now, tall = Math.max(24, this.bounds.height * SIZE), shown = !this.home, ui = Phaser.Math.Clamp(this.bounds.height / 560, 0.82, 1.2)
    for (const p of this.pals) {
      const { x, y } = this.px(p.at), depth = standDepth(p.at.y), walking = p.path.length > 0 && !this.still, step = walking ? Math.abs(Math.sin(now / 130)) : 0
      const scale = tall / p.image.height, breathe = this.still || walking ? 0 : Math.sin(now / 520 + x) * 0.02
      p.image.setPosition(Math.round(x), Math.round(y - step * tall * 0.13)).setScale(scale * (1 - breathe * 0.7), scale * (1 + breathe) * (1 + step * 0.05)).setFlipX(p.right).setDepth(depth).setTint(TINT[this.phase]).setVisible(shown)
      // Hiding: ducked down behind the cover, popping up a little now and then for a look.
      if (p.hidden) { const peek = this.still || Math.sin(now / 800) > 0.2 ? 1 : 0.35; p.image.setPosition(Math.round(x + tall * (this.snowy ? 0.3 * peek : 0.08)), Math.round(y - tall * (this.snowy ? 0.04 : 0.2 * peek))) }
      if (this.favor?.kind === 'seek' && this.favor.friend === p.id) this.cover?.setPosition(x, y + 3).setScale(tall * (this.snowy ? 1.75 : 0.85) / this.cover.height).setTint(TINT[this.phase]).setDepth(depth + 0.001).setVisible(shown && p.hidden)
      p.shadow.setPosition(x, y).setSize(tall * 0.72, tall * 0.16).setDepth(depth - 0.004).setVisible(shown && !p.hidden)
      p.tag.setPosition(Math.round(x), Math.round(y + 12 * ui)).setScale(ui).setDepth(LABEL_DEPTH).setVisible(shown && !p.hidden)
      p.mark.setPosition(Math.round(x), Math.round(y - tall - 13 * ui - (this.still ? 0 : Math.abs(Math.sin(now / 420)) * 5))).setScale(ui).setDepth(LABEL_DEPTH + 0.02).setVisible(shown && p.asks && !this.favor && this.balloon?.pal !== p)
    }
    for (const t of this.things) {
      const age = (now - t.born) / 1000
      if (t.drift && !this.still) { t.at = { x: Phaser.Math.Clamp(t.at.x + Math.sin(age * 0.7 + t.seed) * 0.0006, 0.2, 0.8), y: Phaser.Math.Clamp(t.at.y + Math.cos(age * 0.5 + t.seed * 2) * 0.0004, 0.4, 0.78) } }
      const { x, y } = this.px(t.at), bob = this.still ? 0 : Math.sin(age * 2.4 + t.seed) * (t.drift ? 7 : 2), size = tall * (t.drift ? 0.8 : 0.66), up = t.drift ? tall * 0.7 : 0, grow = this.still ? 1 : Phaser.Math.Clamp(age * 4, 0, 1)
      t.image.setPosition(x, y - up + bob).setScale(size / t.image.height * grow).setAngle(t.drift && !this.still ? Math.sin(age * 1.6 + t.seed) * 14 : 0).setDepth(standDepth(t.at.y)).setVisible(shown)
      // Something to pick up glows softly; something in the air has a shadow under it.
      if (t.drift) t.glow.setFillStyle(0x1c2a3a, 0.16).setPosition(x, y).setSize(size * 0.6, size * 0.2)
      else t.glow.setPosition(x, y).setSize(size * 1.5, size * 0.6).setAlpha(this.still ? 0.8 : 0.55 + Math.sin(age * 3) * 0.3)
      t.glow.setDepth(standDepth(t.at.y) - 0.004).setVisible(shown)
    }
    if (this.parcel) { const at = this.px(this.parcelAt); this.parcel.setPosition(at.x, at.y).setScale(tall / 40).setDepth(standDepth(this.parcelAt.y)).setVisible(shown) }
    if (this.balloon) { const { x, y } = this.px(this.balloon.pal.at), { half } = this.balloon; this.balloon.box.setPosition(Math.round(Phaser.Math.Clamp(x, half, Math.max(half, this.bounds.right - half))), Math.round(y - tall - 9)).setVisible(shown) }
  }

  /** Something was placed or moved in Decorate: whoever is now standing in it walks off, and the parcel is moved clear. */
  decorChanged(): void {
    this.parcelAt = PARCEL_SPOTS.find(p => this.open(p)) ?? PARCEL_SPOTS[0]
    for (const pal of this.pals) if (!pal.hidden && !this.open(pal.at)) {
      const clear = SPOTS.map((_, n) => n).filter(n => this.open(SPOTS[n]) && !this.pals.some(p => p !== pal && p.node === n))
      if (!clear.length) continue
      pal.node = clear.sort((a, b) => Math.hypot(SPOTS[a].x - pal.at.x, SPOTS[a].y - pal.at.y) - Math.hypot(SPOTS[b].x - pal.at.x, SPOTS[b].y - pal.at.y))[0]
      if (this.still) pal.at = { ...SPOTS[pal.node] }; else pal.path = [{ ...SPOTS[pal.node] }]
    }
    this.layout()
  }
  /** Everyone and everything out on the island, so nothing in front hides them (systems/DecorSystem). */
  onShow(): Point[] { return this.home ? [] : [...this.pals.map(p => p.at), ...this.things.map(t => t.at), ...(this.parcel ? [this.parcelAt] : [])] }
  /** What KONO could act on from where it stands (walk mode's action button): the closest friend, thing to
   * pick up or the parcel within `reach` (in island widths), with what the button says and what it does. */
  nearest(at: Point, reach: number): { label: string; act: () => void } | null {
    if (this.home) return null
    const far = (p: Point) => Math.hypot(p.x - at.x, (p.y - at.y) * (this.bounds.height / Math.max(1, this.bounds.width)))
    const options: { d: number; label: string; act: () => void }[] = [
      ...this.things.map(t => ({ d: far(t.at), label: 'Pick it up', act: () => this.take(t) })),
      ...this.pals.filter(p => !p.hidden).map(p => ({ d: far(p.at), label: 'Talk to ' + p.name, act: () => this.tapPal(p) })),
      ...(this.parcel ? [{ d: far(this.parcelAt), label: 'Open the parcel', act: () => tell('tapParcel', null) }] : []),
    ].filter(o => o.d <= reach).sort((a, b) => a.d - b.d)
    return options[0] ?? null
  }
  /** A tap at a spot on the canvas: true if it was a friend, something to pick up or the parcel. */
  tapAt(x: number, y: number): boolean {
    if (this.home) return false
    const near = (o: { getBounds: () => Phaser.Geom.Rectangle }) => Phaser.Geom.Rectangle.Inflate(o.getBounds(), 6, 6).contains(x, y)
    const thing = this.things.find(t => near(t.image)), pal = this.pals.find(p => near(p.image))
    if (thing) this.take(thing)
    else if (pal) this.tapPal(pal)
    else if (this.parcel && near(this.parcel)) tell('tapParcel', null)
    else return false
    return true
  }

  resize(bounds: Phaser.Geom.Rectangle): void { this.bounds = new Phaser.Geom.Rectangle(bounds.x, bounds.y, bounds.width, bounds.height); this.layout() }
  setPhase(phase: DayPhase): void { this.phase = phase; if (phase === 'night') this.hush(); this.layout() }
  setReducedMotion(still: boolean): void { this.still = still; this.layout() }
  destroy(): void {
    this.stops.forEach(stop => stop())
    this.stops = []
    this.hush()
    for (const p of this.pals) { p.image.destroy(); p.shadow.destroy(); p.tag.destroy(); p.mark.destroy() }
    this.things.forEach(t => { t.image.destroy(); t.glow.destroy() })
    this.parcel?.destroy()
    this.cover?.destroy()
    this.pals = []; this.things = []; this.parcel = null
  }
}
