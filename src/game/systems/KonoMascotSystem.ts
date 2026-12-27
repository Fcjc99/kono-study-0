import Phaser from 'phaser'
import { RenderLayers } from '../engine/RenderLayers'
import { SANCTUARY_EVENTS } from '../sanctuary/runtime'
import { hear } from '../islandBus'
import type { EnvironmentSnapshot } from '../sanctuary/environmentManager'
import type { DayPhase, SanctuaryWeather } from '../sanctuary/types'
import type { KonoContextAction, KonoLandmarkId } from './KonoInteractionSystem'
import { PHASE_LIGHT } from './sanctuaryLighting'
import type { MascotObstacle } from '../data/buildAssets'
import { LABEL_DEPTH, standDepth } from './DecorSystem'
import { OUTFIT_FITS, POSE_HEADS, outfitBox, outfitSrcFor } from '../data/konoOutfits'

const SOURCE_HEIGHT = 1_086
// About a third bigger than it was (0.064), so KONO reads as a character on the island, not a dot.
const MASCOT_HEIGHT_RATIO = 0.085
/** The snack drops' font size; they're scaled to KONO's size on the island. */
const DROP_FONT = 48
/** The snacks with a picture of their own (public/garden/snacks, by code point); anything else is an emoji. */
const SNACK_ART = ['1f359', '1f353', '1f361', '1f36a', '1f95f', '1f351', '1f371', '1f370', '1f9cb']
const SNACK_PX = 72
const ASSET_ROOT = '/garden/kono'
const outfitKey = (outfit: string, pose: string) => 'kono-outfit-' + outfit + (pose ? '-' + pose : '')

const WALK_FRAMES = {
  down: ['kono-walk-down-01', 'kono-walk-down-02', 'kono-walk-down-03'],
  up: ['kono-walk-up-01', 'kono-walk-up-02', 'kono-walk-up-03'],
  left: ['kono-walk-left-01', 'kono-walk-left-02'],
  right: ['kono-walk-right-01', 'kono-walk-right-02'],
} as const

type WalkDirection = keyof typeof WALK_FRAMES
type ReactionTexture = 'kono-happy' | 'kono-excited' | 'kono-question' | 'kono-sleep' | 'kono-tea' | 'kono-read' | 'kono-idle' | 'kono-pond' | 'kono-fishing'

type NavNodeId =
  | 'house'
  | 'mailbox'
  | 'garden'
  | 'west-junction'
  | 'north-west'
  | 'north-center'
  | 'tree-approach'
  | 'tree-stairs'
  | 'tree-landing'
  | 'cherry'
  | 'terrace-entry'
  | 'lanterns'
  | 'pond-north'
  | 'pond-west'
  | 'pond-south-west'
  | 'bridge'
  | 'pond-south-east'
  | 'pond-east'

/** Build 22.7.0: KONO only walks on island land/path/bridge/terrace nodes. */
const NAV_NODES: Record<NavNodeId, { x: number; y: number }> = {
  house: { x: 0.275, y: 0.515 },
  mailbox: { x: 0.312, y: 0.500 },
  garden: { x: 0.250, y: 0.650 },
  'west-junction': { x: 0.392, y: 0.555 },
  'north-west': { x: 0.420, y: 0.492 },
  'north-center': { x: 0.545, y: 0.474 },
  // Follow the painted path and stair flight onto the tree plateau.
  'tree-approach': { x: 0.372, y: 0.395 },
  'tree-stairs': { x: 0.442, y: 0.315 },
  'tree-landing': { x: 0.456, y: 0.259 },
  cherry: { x: 0.486, y: 0.255 },
  'terrace-entry': { x: 0.680, y: 0.485 },
  lanterns: { x: 0.748, y: 0.455 },
  'pond-north': { x: 0.575, y: 0.545 },
  'pond-west': { x: 0.390, y: 0.650 },
  'pond-south-west': { x: 0.425, y: 0.715 },
  bridge: { x: 0.505, y: 0.755 },
  'pond-south-east': { x: 0.670, y: 0.735 },
  'pond-east': { x: 0.720, y: 0.640 },
}

const NAV_GRAPH: Record<NavNodeId, readonly NavNodeId[]> = {
  house: ['mailbox', 'west-junction', 'garden'],
  mailbox: ['house', 'west-junction'],
  garden: ['house', 'pond-west'],
  'west-junction': ['house', 'mailbox', 'north-west', 'pond-west'],
  'north-west': ['west-junction', 'north-center', 'tree-approach'],
  'north-center': ['north-west', 'pond-north', 'terrace-entry'],
  'tree-approach': ['north-west', 'tree-stairs'],
  'tree-stairs': ['tree-approach', 'tree-landing'],
  'tree-landing': ['tree-stairs', 'cherry'],
  cherry: ['tree-landing'],
  'terrace-entry': ['north-center', 'lanterns', 'pond-east'],
  lanterns: ['terrace-entry'],
  'pond-north': ['north-center'],
  'pond-west': ['garden', 'west-junction', 'pond-south-west'],
  'pond-south-west': ['pond-west', 'bridge'],
  bridge: ['pond-south-west', 'pond-south-east'],
  'pond-south-east': ['bridge', 'pond-east'],
  'pond-east': ['pond-south-east', 'terrace-entry'],
}

const WANDER_NODE_POOL: readonly NavNodeId[] = ['house', 'mailbox', 'garden', 'west-junction', 'north-west', 'north-center', 'cherry', 'terrace-entry', 'lanterns', 'pond-north', 'pond-west', 'pond-east', 'bridge']
// The roofed cottage and the tree canopy are the only wander stops that read as actual shelter --
// used to bias where KONO heads while it's raining or snowing, without needing new weather-specific
// art (no umbrella/huddle pose exists, so this is a behavioral reaction only).
const SHELTERED_NODES: ReadonlySet<NavNodeId> = new Set(['house', 'cherry'])
const DEFAULT_SPAWN_NODE: NavNodeId = 'west-junction'

const REACTION_SPOTS: Record<KonoLandmarkId, { x: number; y: number }> = {
  house: NAV_NODES.house,
  garden: NAV_NODES.garden,
  cherry: NAV_NODES.cherry,
  pond: NAV_NODES['pond-north'],
  bridge: NAV_NODES.bridge,
  mailbox: NAV_NODES.mailbox,
  lanterns: NAV_NODES.lanterns,
}

const POND_EXCLUSION = Object.freeze({ x: 0.555, y: 0.635, rx: 0.155, ry: 0.085 })

const insideEllipse = (point: { x: number; y: number }, ellipse: { x: number; y: number; rx: number; ry: number }): boolean => {
  const nx = (point.x - ellipse.x) / ellipse.rx
  const ny = (point.y - ellipse.y) / ellipse.ry
  return nx * nx + ny * ny < 1
}

const idleReactionForNode = (nodeId: NavNodeId, phase: DayPhase): ReactionTexture | null => {
  if (nodeId === 'garden') return 'kono-happy'
  if (nodeId === 'pond-north' || nodeId === 'pond-west' || nodeId === 'pond-east') return Math.random() < 0.5 ? 'kono-pond' : 'kono-fishing'
  if (nodeId === 'bridge') return 'kono-fishing'
  if (nodeId === 'lanterns') return phase === 'evening' ? 'kono-tea' : phase === 'night' ? 'kono-sleep' : 'kono-idle'
  if (nodeId === 'cherry') return phase === 'night' ? 'kono-sleep' : 'kono-read'
  if (nodeId === 'house') return phase === 'night' ? 'kono-sleep' : null
  return null
}

interface InteractionPayload {
  type?: string
  action?: KonoContextAction
}

const textureForAction = (action: KonoContextAction): ReactionTexture => {
  if (action.id.includes('rest')) return action.phase === 'night' ? 'kono-sleep' : 'kono-tea'
  if (action.id.includes('read')) return 'kono-read'
  if (action.id.includes('tea') || action.id.includes('sit')) return 'kono-tea'
  if (action.landmarkId === 'pond') return 'kono-pond'
  if (action.landmarkId === 'bridge') return 'kono-fishing'
  if (action.id.includes('mailbox')) return 'kono-question'
  if (action.landmarkId === 'garden' || action.landmarkId === 'cherry') return 'kono-happy'
  if (action.landmarkId === 'house' && action.phase === 'evening') return 'kono-tea'
  return 'kono-excited'
}

/** How KONO is doing (store/konoCare's meters, and store/konoPet's clean): it walks, bounces and fidgets to match. */
export type IslandActivity = 'fish' | 'fruit' | 'dig'
const ACTIVITY_SPOT: Record<IslandActivity, NavNodeId> = { fish: 'bridge', fruit: 'cherry', dig: 'garden' }

export type KonoMood = { full: number; rested: number; happy: number; asleep: boolean; clean?: number }

export class KonoMascotSystem {
  private readonly scene: Phaser.Scene
  private sprite!: Phaser.GameObjects.Image
  private shadow!: Phaser.GameObjects.Image
  private bounds = new Phaser.Geom.Rectangle()
  // Build 22.7.39: spawn on a verified navigation node. The previous
  // (0.455, 0.600) start point was inside the pond exclusion ellipse, which
  // could trap KONO in the water guard before its first route even began.
  private position = { ...NAV_NODES[DEFAULT_SPAWN_NODE] }
  private target = { ...this.position }
  private route: { x: number; y: number }[] = []
  private phase: DayPhase = 'afternoon'
  private weather: SanctuaryWeather = 'clear'
  private reducedMotion = false
  private walkDirection: WalkDirection = 'down'
  private currentTexture = 'kono-idle'
  private nextWanderAt = 0
  private reactionTexture: ReactionTexture | null = null
  private reactionUntil = 0
  private pendingReaction: ReactionTexture | null = null
  /** What floats up when KONO gets where it was asked to go (a tap on the island, a new decoration). */
  private pendingIcon: string | null = null
  private forcedTarget = false
  private lastFrameIndex = -1
  private destinationNode: NavNodeId | null = null
  private obstacles: MascotObstacle[] = []
  /** Whether a spot is hidden behind something placed in Decorate (systems/DecorSystem), so snacks aren't dropped there. */
  covered: (p: { x: number; y: number }) => boolean = () => false
  private focusCompanion = false
  // KONO's outfit (Decorate › Wardrobe): drawn over the sprite at the same scale, placed for each pose.
  private outfitImage: Phaser.GameObjects.Image | null = null
  /** KONO's petpet (store/konoPet › PETPETS): it trails a little behind KONO, bobbing, and sleeps beside it at night. */
  private petpetId: string | null = null
  private petpetImage: Phaser.GameObjects.Image | null = null
  private petpetAt: { x: number; y: number } | null = null
  /** Something to do together (the island's Fish, Shake the tree and Dig): KONO walks there, does it, and says when it's done. */
  private pendingActivity: IslandActivity | null = null
  private outfitId: string | null = null
  // KONO's color (KONO Town › Paint shop): its own frames, loaded the first time it's worn.
  private paint: string | null = null
  // Going into KONO's house (a house on the island): walking to its door, then inside (hidden) until it comes out.
  private entering: { x: number; y: number } | null = null
  private inside = false
  // What KONO would like (a snack, a pat), in a thought bubble over its head; and quick taps for tickles.
  private needBubble: Phaser.GameObjects.Container | null = null
  private needIcon = ''
  /** KONO's name tag under its feet and its speech balloon, the way characters are labeled in a side-scrolling MMO. */
  private nameTag: Phaser.GameObjects.Container | null = null
  private balloon: Phaser.GameObjects.Container | null = null
  private balloonUntil = 0
  private taps: number[] = []
  private tickleTween: Phaser.Tweens.Tween | null = null
  // How KONO is doing (the KONO bar's meters), so it acts on it now and then: naps when tired, wonders
  // about food when hungry, bounces when it's very happy.
  private mood: KonoMood | null = null
  private nextMoodAt = 0
  private hopY = 0
  /** Walk mode: you drive KONO (islandBus walking/steer) and its own wandering waits. */
  private steering = false
  private steerVec = { x: 0, y: 0 }
  private busStops: (() => void)[] = []

  constructor(scene: Phaser.Scene) {
    this.scene = scene
  }

  static preload(scene: Phaser.Scene): void {
    for (const code of SNACK_ART) scene.load.image('snack-' + code, '/garden/snacks/' + code + '.webp')
    scene.load.image('kono-idle', `${ASSET_ROOT}/idle.webp`)
    scene.load.image('kono-happy', `${ASSET_ROOT}/happy.webp`)
    scene.load.image('kono-excited', `${ASSET_ROOT}/excited.webp`)
    scene.load.image('kono-question', `${ASSET_ROOT}/question.webp`)
    scene.load.image('kono-sleep', `${ASSET_ROOT}/sleep.webp`)
    scene.load.image('kono-tea', `${ASSET_ROOT}/tea.webp`)
    scene.load.image('kono-read', `${ASSET_ROOT}/read.webp`)
    scene.load.image('kono-pond', `${ASSET_ROOT}/pond.webp`)
    scene.load.image('kono-fishing', `${ASSET_ROOT}/fishing.webp`)
    scene.load.image('kono-shadow', `${ASSET_ROOT}/shadow.webp`)
    WALK_FRAMES.down.forEach((key, index) => scene.load.image(key, `${ASSET_ROOT}/walk-down-0${index + 1}.webp`))
    WALK_FRAMES.up.forEach((key, index) => scene.load.image(key, `${ASSET_ROOT}/walk-up-0${index + 1}.webp`))
    WALK_FRAMES.left.forEach((key, index) => scene.load.image(key, `${ASSET_ROOT}/walk-left-0${index + 1}.webp`))
    WALK_FRAMES.right.forEach((key, index) => scene.load.image(key, `${ASSET_ROOT}/walk-right-0${index + 1}.webp`))
  }

  create(reducedMotion: boolean, phase: DayPhase): void {
    this.reducedMotion = reducedMotion
    this.phase = phase
    this.ensureSafePosition()

    this.shadow = this.scene.add.image(0, 0, 'kono-shadow')
      .setOrigin(0.5)
      .setDepth(RenderLayers.critters + 0.18)
      .setAlpha(0.46)

    this.sprite = this.scene.add.image(0, 0, 'kono-idle')
      .setOrigin(0.5, 0.88)
      .setDepth(RenderLayers.critters + 0.30)
      .setInteractive({ useHandCursor: true })

    this.sprite.on('pointerdown', () => {
      this.beginReaction(Math.random() < 0.35 ? 'kono-excited' : 'kono-happy', this.scene.time.now + 1_250)
      const now = this.scene.time.now
      this.taps = [...this.taps.filter(t => now - t < 1_500), now]
      if (this.taps.length >= 3) { this.taps = []; this.tickle(); this.popText('TICKLE!', '#ffd84a') } else { this.floatUp(this.phase === 'night' ? '💤' : '💗'); if (this.phase !== 'night') this.popText('+♥', '#ff8fbd') }
      // A pat counts toward KONO's "happy" meter (store/konoCare), outside the scene. The wall-clock time
      // lets three quick taps count as a tickle there too.
      this.scene.game.events.emit?.(SANCTUARY_EVENTS.petted, Date.now())
    })

    this.scene.game.events.on(SANCTUARY_EVENTS.interaction, this.handleInteraction, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.celebrate, this.celebrate, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.focusCompanion, this.setFocusCompanion, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.outfit, this.setOutfit, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.paint, this.setPaint, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.petpet, this.setPetpet, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.activity, this.startActivity, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.enterHome, this.enterHome, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.leaveHome, this.leaveHome, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.need, this.setNeed, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.feed, this.feed, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.drops, this.setDrops, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.say, this.say, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.goSee, this.goSee, this)
    this.busStops.push(hear('walking', on => this.setSteering(on)), hear('steer', v => { this.steerVec = v ?? { x: 0, y: 0 } }))
    // A tap on open ground (not KONO, a landmark or a drag): KONO comes over to see.
    this.scene.input?.on?.('pointerup', this.onGroundTap, this)
    this.scene.game.events.on(SANCTUARY_EVENTS.mood, this.setMood, this)
    this.setMood((this.scene.registry?.get('sanctuaryMood') as KonoMood | null | undefined) ?? null)
    this.nextMoodAt = this.scene.time.now + 8_000
    this.setOutfit((this.scene.registry?.get('sanctuaryOutfit') as string | null | undefined) ?? null)
    this.setPaint((this.scene.registry?.get('sanctuaryPaint') as string | null | undefined) ?? null)
    this.setPetpet((this.scene.registry?.get('sanctuaryPetpet') as string | null | undefined) ?? null)
    this.setNeed((this.scene.registry?.get('sanctuaryNeed') as string | null | undefined) ?? null)
    this.setDrops((this.scene.registry?.get('sanctuaryDrops') as string[] | null | undefined) ?? [])
    this.makeNameTag()
    if (phase === 'night') this.enterNightSleep()
    else this.pickWanderTarget(this.scene.time.now + 1_200)
    this.applyLighting()
  }

  setReducedMotion(reducedMotion: boolean): void {
    this.reducedMotion = reducedMotion
  }

  /** Decorate mode pauses the whole render loop while it's open (see GardenCard's `paused` prop),
   * so a new footprint only actually has to be respected once play resumes — at that point the
   * next update() tick's ensureSafePosition() call already relocates KONO off any point that's
   * now blocked, and clears any in-flight route through it, with no extra bookkeeping needed here. */
  setObstacles(obstacles: MascotObstacle[]): void {
    this.obstacles = obstacles
  }

  /** Where KONO and its dropped snacks are, while they can be seen (systems/DecorSystem). */
  onShow(): { x: number; y: number }[] { return this.inside || !this.sprite?.visible ? [] : [this.position, ...(this.phase === 'night' ? [] : this.drops.map(d => d.at))] }
  /** A tap at a spot on the canvas: true if it was KONO, or a snack on the ground. */
  tapAt(x: number, y: number): boolean {
    if (this.inside || !this.sprite?.visible) return false
    const hit = this.sprite.getBounds().contains(x, y) ? this.sprite : this.drops.find(d => d.item.visible && d.item.getBounds().contains(x, y))?.item
    hit?.emit('pointerdown')
    return !!hit
  }

  getNormalizedPosition(): { x: number; y: number } {
    return { x: this.position.x, y: this.position.y }
  }

  setPhase(phase: DayPhase): void {
    if (phase === this.phase) return
    const wasNight = this.phase === 'night'
    this.phase = phase
    if (phase === 'night') this.enterNightSleep()
    else if (wasNight) {
      this.reactionTexture = null
      this.reactionUntil = 0
      this.nextWanderAt = this.scene.time.now + 1_200
      this.setTexture('kono-idle')
      if (this.focusCompanion) {
        this.forcedTarget = true
        this.navigateToNode('cherry')
      }
    }
    this.applyLighting()
  }

  private isSheltering(): boolean {
    return this.weather === 'rain' || this.weather === 'snow'
  }

  setWeather(weather: SanctuaryWeather): void {
    this.weather = weather
  }

  resize(bounds: Phaser.Geom.Rectangle): void {
    this.bounds.setTo(bounds.x, bounds.y, bounds.width, bounds.height)
    this.positionVisuals()
  }

  update(timeMs: number, deltaSeconds: number, environment: EnvironmentSnapshot): void {
    this.setPhase(environment.phase)
    this.setWeather(environment.weather)
    if (this.inside) return
    this.ensureSafePosition()
    this.applyLighting()
    if (this.phase === 'night') {
      this.setTexture('kono-sleep')
      this.positionVisuals()
      return
    }

    if (this.steering) { this.steerStep(timeMs, deltaSeconds); return }

    // A focus-companion reaction (see setFocusCompanion) holds regardless of its own timer -- it
    // only ever lifts when focus itself ends, not after the usual short reaction window.
    if (this.reactionTexture && (timeMs < this.reactionUntil || this.focusCompanion)) {
      this.setTexture(this.reactionTexture)
      this.positionVisuals()
      return
    }

    if (this.reactionTexture && timeMs >= this.reactionUntil) {
      this.reactionTexture = null
      this.forcedTarget = false
      this.nextWanderAt = timeMs + Phaser.Math.Between(900, 1_800)
    }

    if (!this.focusCompanion && !this.forcedTarget && timeMs >= this.nextMoodAt) {
      this.nextMoodAt = timeMs + Phaser.Math.Between(14_000, 24_000)
      if (this.moodMoment(timeMs)) {
        this.positionVisuals()
        return
      }
    }

    const activeTarget = this.route[0] ?? this.target
    const dx = activeTarget.x - this.position.x
    const dy = activeTarget.y - this.position.y
    const distance = Math.hypot(dx, dy)
    const phaseSpeed = this.phase === 'evening' ? 0.034 : 0.040
    // A slower, more careful pace picking through rain or snow -- the only weather cue available
    // without new art, but a believable one on its own.
    const weatherSpeed = this.isSheltering() ? phaseSpeed * 0.78 : phaseSpeed
    // Off to do something together, KONO hurries (excited), whatever its mood.
    const speed = (this.reducedMotion ? weatherSpeed * 0.48 : weatherSpeed) * (this.pendingActivity || (this.hurry && this.forcedTarget) ? 3.4 : this.moodPace())
    const delta = Number.isFinite(deltaSeconds) ? Phaser.Math.Clamp(deltaSeconds, 0, 0.034) : 0
    const step = Math.min(distance, speed * delta)

    // Reach a waypoint only within this frame's travel budget; never snap ahead.
    if (distance <= step) {
      if (this.hopY !== 0 && !this.scene.tweens.isTweening(this)) this.hopY = 0
      this.position.x = activeTarget.x
      this.position.y = activeTarget.y

      if (this.route.length > 0) {
        this.route.shift()
      }

      if (this.route.length > 0) {
        // Keep the current walk frame between navigation nodes so path turns do not visibly hitch.
        this.positionVisuals()
        return
      }

      if (this.entering) {
        this.goInside()
        return
      }

      if (this.pendingActivity) {
        const activity = this.pendingActivity
        this.pendingActivity = null
        this.destinationNode = null
        this.doActivity(activity, timeMs)
        this.positionVisuals()
        return
      }

      if (this.pendingReaction) {
        const reaction = this.pendingReaction
        this.pendingReaction = null
        this.beginReaction(reaction, timeMs + (reaction === 'kono-sleep' ? 2_450 : 1_550))
        if (this.pendingIcon) { this.floatUp(this.pendingIcon); this.pendingIcon = null }
      } else if (this.destinationNode) {
        const idleReaction = idleReactionForNode(this.destinationNode, this.phase)
        const atFocusSpot = this.focusCompanion && this.destinationNode === 'cherry'
        this.destinationNode = null
        if (atFocusSpot) {
          this.beginReaction('kono-read', timeMs + 1_350)
        } else if (idleReaction && idleReaction !== 'kono-idle' && Math.random() < 0.58) {
          this.beginReaction(idleReaction, timeMs + (idleReaction === 'kono-sleep' ? 2_300 : 1_350))
        } else {
          this.setTexture('kono-idle')
        }
      } else {
        this.setTexture('kono-idle')
      }

      if (!this.forcedTarget && timeMs >= this.nextWanderAt) this.pickWanderTarget(timeMs)
      this.positionVisuals()
      return
    }

    const proposed = { x: this.position.x + dx / distance * step, y: this.position.y + dy / distance * step }
    if (this.isWalkablePoint(proposed)) {
      this.position.x = proposed.x
      this.position.y = proposed.y
    } else {
      const safeNode = this.closestNode(this.position)
      this.route = [{ ...NAV_NODES[safeNode] }]
      this.target = { ...NAV_NODES[safeNode] }
    }
    this.walkDirection = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down')
    this.applyWalkFrame(timeMs)
    this.moodWalk(timeMs)
    this.positionVisuals()
  }

  /** Walk mode on or off. On, KONO drops whatever it was heading to and waits for the stick; off, it
   * stands a moment and then goes back to wandering on its own. */
  setSteering(on: boolean): void {
    if (this.steering === on) return
    this.steering = on
    this.steerVec = { x: 0, y: 0 }
    this.route = []
    this.target = { ...this.position }
    this.forcedTarget = false
    this.pendingActivity = null
    this.pendingReaction = null
    this.pendingIcon = null
    this.destinationNode = null
    this.entering = null
    if (on) this.reactionTexture = null
    this.nextWanderAt = this.scene.time.now + (on ? 0 : 4_000)
  }

  /** One frame of being driven: walk the way the stick points (y is scaled so a push looks the same speed
   * every way on screen), sliding along an edge instead of stopping dead, and stand idle when let go. */
  private steerStep(timeMs: number, deltaSeconds: number): void {
    const v = this.steerVec, len = Math.hypot(v.x, v.y)
    if (len < 0.15) {
      if (this.hopY !== 0 && !this.scene.tweens.isTweening(this)) this.hopY = 0
      this.setTexture('kono-idle')
      this.positionVisuals()
      return
    }
    const nx = v.x / Math.max(1, len), ny = v.y / Math.max(1, len)
    const speed = this.reducedMotion ? 0.07 : 0.1
    // A slow device still walks at full speed (a long frame is a longer step), up to a tenth of a second.
    const delta = Number.isFinite(deltaSeconds) ? Phaser.Math.Clamp(deltaSeconds, 0, 0.1) : 0
    const aspect = this.bounds.width / Math.max(1, this.bounds.height)
    const sx = nx * speed * delta, sy = ny * speed * delta * aspect
    const go = (p: { x: number; y: number }): boolean => { if (!this.isWalkablePoint(p)) return false; this.position.x = p.x; this.position.y = p.y; return true }
    void (go({ x: this.position.x + sx, y: this.position.y + sy }) || go({ x: this.position.x + sx, y: this.position.y }) || go({ x: this.position.x, y: this.position.y + sy }))
    this.target = { ...this.position }
    this.walkDirection = Math.abs(nx) > Math.abs(ny) ? (nx < 0 ? 'left' : 'right') : (ny < 0 ? 'up' : 'down')
    this.applyWalkFrame(timeMs)
    this.moodWalk(timeMs)
    this.positionVisuals()
  }

  /** How fast KONO walks for how it feels: dragging its feet when sleepy or hungry, quick when very happy. */
  private moodPace(): number {
    const m = this.mood
    if (!m || m.asleep) return 1
    if (m.rested < 40) return 0.72
    if (m.full < 35) return 0.86
    if (m.happy >= 80) return 1.18
    return 1
  }

  /** While walking: a happy KONO bounces along; a messy one leaves little dust puffs. */
  private nextDustAt = 0
  private moodWalk(timeMs: number): void {
    const m = this.mood
    if (!m || this.reducedMotion || !this.sprite) return
    if (m.happy >= 80 && m.rested >= 40) this.hopY = -Math.abs(Math.sin(timeMs / 120)) * this.sprite.displayHeight * 0.07
    else if (this.hopY !== 0 && !this.scene.tweens.isTweening(this)) this.hopY = 0
    if ((m.clean ?? 100) < 45 && timeMs >= this.nextDustAt) {
      this.nextDustAt = timeMs + 520
      this.dust(this.sprite.x, this.sprite.y + this.sprite.displayHeight * 0.08)
    }
  }

  private dust(x: number, y: number): void {
    for (let i = 0; i < 3; i++) {
      const c = this.scene.add.circle(x + Phaser.Math.Between(-8, 8), y, Phaser.Math.FloatBetween(1.8, 3.4), 0xb89a78, 0.75).setDepth((this.sprite?.depth ?? 0) - 0.01)
      this.scene.tweens.add({ targets: c, y: y - Phaser.Math.Between(4, 10), scale: 1.8, alpha: 0, duration: 560, ease: 'Quad.Out', onComplete: () => c.destroy() })
      this.scene.time?.delayedCall?.(700, () => { if (c.active) c.destroy() })
    }
  }

  /** Fired from outside the scene (see GardenCard's celebrateSignal prop) when the student actually
   * finishes something -- clearing today's list, a streak milestone -- so KONO reacts to the moment
   * itself, not only to a click on the sprite. Reuses the exact same reaction textures/duration as a
   * pointer tap, just triggered externally. */
  celebrate(): void {
    if (this.phase === 'night') return
    this.beginReaction(Math.random() < 0.5 ? 'kono-excited' : 'kono-happy', this.scene.time.now + 1_600)
  }

  /** Fired from outside the scene (see GardenCard's focusCompanionActive prop) when a Focus Session
   * starts or ends. While active, KONO heads for the cherry tree, settles into its reading pose, and
   * skips normal wandering -- a calm companion rather than a distraction -- then resumes wandering
   * the moment focus ends. */
  setFocusCompanion(active: boolean): void {
    if (active === this.focusCompanion) return
    this.focusCompanion = active
    if (active) {
      this.pendingReaction = null
      if (this.phase !== 'night') {
        this.forcedTarget = true
        this.navigateToNode('cherry')
      }
    } else {
      this.forcedTarget = false
      this.reactionTexture = null
      this.reactionUntil = 0
      this.nextWanderAt = this.scene.time.now
    }
  }

  destroy(): void {
    this.scene.game.events.off(SANCTUARY_EVENTS.interaction, this.handleInteraction, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.celebrate, this.celebrate, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.focusCompanion, this.setFocusCompanion, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.outfit, this.setOutfit, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.paint, this.setPaint, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.petpet, this.setPetpet, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.activity, this.startActivity, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.enterHome, this.enterHome, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.leaveHome, this.leaveHome, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.need, this.setNeed, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.feed, this.feed, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.drops, this.setDrops, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.say, this.say, this)
    this.nameTag?.destroy()
    this.balloon?.destroy()
    this.drops.forEach(d => { d.item.destroy(); d.glint.destroy() })
    this.drops = []
    this.scene.game.events.off(SANCTUARY_EVENTS.goSee, this.goSee, this)
    this.busStops?.forEach(stop => stop()); this.busStops = []
    this.scene.input?.off?.('pointerup', this.onGroundTap, this)
    this.scene.game.events.off(SANCTUARY_EVENTS.mood, this.setMood, this)
    this.tickleTween?.remove()
    this.needBubble?.destroy()
    this.outfitImage?.destroy()
    this.petpetImage?.destroy()
    this.sprite?.removeAllListeners()
    this.sprite?.destroy()
    this.shadow?.destroy()
  }


  private hurry = false
  /** Open ground: not in the pond, off the edge or under a decoration. */
  isOpen(point: { x: number; y: number }): boolean { return this.isWalkablePoint(point) }

  private isWalkablePoint = (point: { x: number; y: number }): boolean => {
    if (point.x < 0.18 || point.x > 0.82 || point.y < 0.20 || point.y > 0.80) return false
    if (insideEllipse(point, POND_EXCLUSION)) return false
    return this.obstacles.every((obstacle) => !insideEllipse(point, obstacle))
  }

  private ensureSafePosition(): void {
    if (this.isWalkablePoint(this.position)) return
    const safeNode = this.closestNode(this.position)
    this.position = { ...NAV_NODES[safeNode] }
    this.target = { ...this.position }
    this.route = []
    this.destinationNode = safeNode
    this.forcedTarget = false
  }

  private handleInteraction(payload: InteractionPayload): void {
    if (this.phase === 'night') return
    if (!payload || payload.type !== 'start' || !payload.action) return
    const action = payload.action
    const spot = REACTION_SPOTS[action.landmarkId]
    this.pendingReaction = textureForAction(action)
    this.forcedTarget = true
    const nodeId: NavNodeId = action.landmarkId === 'pond' ? 'pond-north' : action.landmarkId === 'lanterns' ? 'lanterns' : action.landmarkId === 'bridge' ? 'bridge' : action.landmarkId === 'garden' ? 'garden' : action.landmarkId === 'cherry' ? 'cherry' : action.landmarkId === 'mailbox' ? 'mailbox' : 'house'
    this.navigateTo(spot, nodeId)
    if (this.reducedMotion) {
      this.position = { ...spot }
      this.route = []
      const reaction = this.pendingReaction
      this.pendingReaction = null
      this.beginReaction(reaction ?? 'kono-happy', this.scene.time.now + 1_550)
    }
  }

  /** Come and see: KONO walks over to a spot on the island (0..1 across it) and looks pleased there, with
   * `icon` floating up. A tap on the island, or a decoration you just placed. Not at night or while inside. */
  goSee(payload: { x: number; y: number; icon?: string; hurry?: boolean } | null): void {
    if (!payload || !this.sprite || this.inside || this.phase === 'night' || this.pendingActivity) return
    const point = { x: Phaser.Math.Clamp(payload.x, 0.05, 0.95), y: Phaser.Math.Clamp(payload.y, 0.05, 0.95) }
    const spot = this.isWalkablePoint(point) ? point : { ...NAV_NODES[this.closestNode(point)] }
    this.pendingReaction = 'kono-happy'
    this.pendingIcon = payload.icon ?? null
    this.hurry = payload.hurry ?? false
    this.forcedTarget = true
    this.navigateTo(spot)
    if (this.reducedMotion) {
      this.position = { ...spot }
      this.route = []
      this.pendingReaction = null
      this.pendingIcon = null
      this.beginReaction('kono-happy', this.scene.time.now + 1_550)
    }
  }

  private onGroundTap(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    if (over.length || pointer.getDistance() > 10 || pointer.getDuration() > 600) return
    this.goSeeScreen(pointer.worldX, pointer.worldY)
  }

  /** A tap on the island at a screen point: KONO comes over. */
  goSeeScreen(x: number, y: number): void {
    if (!this.bounds.width || !this.bounds.height) return
    this.goSee({ x: (x - this.bounds.x) / this.bounds.width, y: (y - this.bounds.y) / this.bounds.height, icon: '❗' })
  }

  /** Off to do something together: fish from the bridge, shake the cherry tree, dig in the garden. At night or
   * while KONO is inside, it says it can't. */
  startActivity(payload: { id: IslandActivity } | null): void {
    const id = payload?.id
    if (!id || !(id in ACTIVITY_SPOT)) return
    if (!this.sprite || this.inside || this.phase === 'night') { this.scene.game.events.emit(SANCTUARY_EVENTS.activityDone, { id, ok: false }); return }
    this.pendingActivity = id
    this.pendingReaction = null
    this.reactionTexture = null
    this.forcedTarget = true
    this.navigateToNode(ACTIVITY_SPOT[id])
  }

  private doActivity(id: IslandActivity, timeMs: number): void {
    const ms = id === 'fish' ? 3_400 : id === 'fruit' ? 2_000 : 2_200
    this.beginReaction(id === 'fish' ? 'kono-fishing' : id === 'fruit' ? 'kono-excited' : 'kono-question', timeMs + ms)
    const head = this.headPoint(), size = Math.max(14, (this.sprite?.displayHeight ?? 40) * 0.42)
    if (id === 'fruit') {
      // A shake, then a fruit drops from the tree into KONO's arms.
      if (this.sprite && !this.reducedMotion) this.scene.tweens.add({ targets: this.sprite, angle: { from: -6, to: 6 }, duration: 110, yoyo: true, repeat: 3, onComplete: () => this.sprite?.setAngle(0) })
      this.scene.time.delayedCall(650, () => {
        const fruit = this.snack('🍑', size).object.setPosition(head.x + size * 0.4, head.y - size * 3).setDepth((this.sprite?.depth ?? 0) + 0.05)
        this.scene.tweens.add({ targets: fruit, y: head.y + size * 0.4, duration: this.reducedMotion ? 1 : 620, ease: 'Bounce.Out', onComplete: () => this.scene.time.delayedCall(500, () => { fruit.destroy(); this.floatUp('💛') }) })
        this.scene.time?.delayedCall?.(1_800, () => { if (fruit.active) fruit.destroy() })
      })
    } else if (id === 'dig') {
      for (let k = 0; k < 4; k++) this.scene.time.delayedCall(k * 420, () => { if (this.sprite) this.dust(this.sprite.x + (k % 2 ? 8 : -8), this.sprite.y) })
      this.scene.time.delayedCall(1_700, () => this.floatUp('🐚'))
    } else {
      this.scene.time.delayedCall(2_600, () => this.floatUp('🐟'))
    }
    this.scene.time.delayedCall(ms, () => this.scene.game.events.emit(SANCTUARY_EVENTS.activityDone, { id, ok: true }))
  }

  private beginReaction(texture: ReactionTexture, until: number): void {
    if (this.phase === 'night') return
    this.reactionTexture = texture
    this.reactionUntil = until
    // A pointer reaction can briefly pause travel without discarding its destination action.
    this.setTexture(texture)
  }

  private pickWanderTarget(timeMs: number): void {
    if (this.phase === 'night') return
    {
      const candidates = WANDER_NODE_POOL.filter((id) => {
        const point = NAV_NODES[id]
        return Math.hypot(point.x - this.position.x, point.y - this.position.y) > 0.055 && this.isWalkablePoint(point)
      })
      // While it's raining or snowing, head for shelter (the cottage or the tree canopy) rather than
      // an exposed spot like the pond or bridge, whenever one is actually reachable.
      const sheltered = candidates.filter((id) => SHELTERED_NODES.has(id))
      const pool = this.isSheltering() && sheltered.length ? sheltered : candidates.length ? candidates : [...WANDER_NODE_POOL]
      const next = Phaser.Utils.Array.GetRandom([...pool])
      this.navigateToNode(next)
    }
    // Lingers longer once it reaches shelter in bad weather, rather than dashing straight back out.
    this.nextWanderAt = timeMs + (this.isSheltering() && SHELTERED_NODES.has(this.closestNode(this.position)) ? Phaser.Math.Between(7_000, 12_000) : Phaser.Math.Between(3_800, 7_200))
  }

  private navigateToNode(nodeId: NavNodeId): void {
    this.navigateTo(NAV_NODES[nodeId], nodeId)
  }

  private navigateTo(destination: { x: number; y: number }, destinationNode: NavNodeId | null = null): void {
    this.destinationNode = destinationNode
    this.target = { ...destination }
    const startNode = this.closestNode(this.position)
    const endNode = this.closestNode(destination)
    const nodePath = this.findNodePath(startNode, endNode)
    const routePoints = nodePath.map((id) => ({ ...NAV_NODES[id] }))
    if (routePoints.length > 0 && Math.hypot(routePoints[0].x - this.position.x, routePoints[0].y - this.position.y) < 0.015) routePoints.shift()
    if (routePoints.length > 0 && Math.hypot(routePoints[routePoints.length - 1].x - destination.x, routePoints[routePoints.length - 1].y - destination.y) < 0.015) {
      routePoints[routePoints.length - 1] = { ...destination }
    } else {
      routePoints.push({ ...destination })
    }
    this.route = routePoints.filter(this.isWalkablePoint)
  }

  /** Prefers a node KONO can actually stand on — a decoration placed on or near a nav node would
   * otherwise make that node its own unsafe fallback. Only falls back to the nearest node
   * regardless of blockage if every single one is somehow blocked, so this never returns nothing. */
  private closestNode(point: { x: number; y: number }): NavNodeId {
    let closest: NavNodeId = 'west-junction'
    let closestWalkable: NavNodeId | null = null
    let best = Number.POSITIVE_INFINITY
    let bestWalkable = Number.POSITIVE_INFINITY
    ;(Object.keys(NAV_NODES) as NavNodeId[]).forEach((id) => {
      const candidate = NAV_NODES[id]
      const distance = Math.hypot(candidate.x - point.x, candidate.y - point.y)
      if (distance < best) {
        best = distance
        closest = id
      }
      if (distance < bestWalkable && this.isWalkablePoint(candidate)) {
        bestWalkable = distance
        closestWalkable = id
      }
    })
    return closestWalkable ?? closest
  }

  private findNodePath(start: NavNodeId, end: NavNodeId): NavNodeId[] {
    if (start === end) return [end]
    const queue: NavNodeId[] = [start]
    const previous = new Map<NavNodeId, NavNodeId | null>([[start, null]])
    while (queue.length > 0) {
      const current = queue.shift() as NavNodeId
      for (const next of NAV_GRAPH[current]) {
        if (previous.has(next)) continue
        previous.set(next, current)
        if (next === end) {
          const path: NavNodeId[] = [end]
          let cursor: NavNodeId | null = current
          while (cursor) {
            path.unshift(cursor)
            cursor = previous.get(cursor) ?? null
          }
          return path
        }
        queue.push(next)
      }
    }
    return [end]
  }

  private applyWalkFrame(timeMs: number): void {
    const frames = WALK_FRAMES[this.walkDirection]
    const cadence = this.reducedMotion ? 390 : 205
    const index = Math.floor(timeMs / cadence) % frames.length
    if (index === this.lastFrameIndex && this.currentTexture === frames[index]) return
    this.lastFrameIndex = index
    this.setTexture(frames[index])
  }

  private setTexture(texture: string): void {
    if (!this.sprite || texture === this.currentTexture) return
    this.currentTexture = texture
    this.sprite.setTexture(this.painted(texture))
    this.applySpriteScale()
    this.placeOutfit()
  }

  setMood(mood: KonoMood | null): void {
    this.mood = mood
  }

  /** Now and then KONO shows how it's doing: a nap when it's tired, a hungry look when it wants a snack,
   * a happy bounce when it's very happy. Returns whether it did something. */
  private moodMoment(timeMs: number): boolean {
    const mood = this.mood
    if (!mood || mood.asleep || this.phase === 'night') return false
    // The weather: KONO catches snowflakes, or holds up a paw against the rain.
    if ((this.weather === 'snow' || this.weather === 'rain') && Math.random() < 0.3) {
      this.beginReaction(this.weather === 'snow' ? 'kono-excited' : 'kono-question', timeMs + 1_600)
      this.floatUp(this.weather === 'snow' ? (Math.random() < 0.5 ? '❄️' : '⛄') : '☔')
      return true
    }
    if (mood.rested < 35) {
      this.beginReaction('kono-sleep', timeMs + 3_600)
      this.floatUp('💤')
      return true
    }
    if (mood.full < 35) {
      this.beginReaction('kono-question', timeMs + 2_200)
      this.floatUp('🍙')
      return true
    }
    if ((mood.clean ?? 100) < 45 && Math.random() < 0.6) {
      // A messy KONO gives itself a shake (and a cloud of dust).
      this.beginReaction('kono-question', timeMs + 1_400)
      if (this.sprite) {
        this.dust(this.sprite.x, this.sprite.y - this.sprite.displayHeight * 0.3)
        if (!this.reducedMotion) this.scene.tweens.add({ targets: this.sprite, angle: { from: -7, to: 7 }, duration: 90, yoyo: true, repeat: 3, onComplete: () => this.sprite?.setAngle(0) })
      }
      this.floatUp('💨')
      return true
    }
    if (mood.happy < 40) {
      // Lonely: it stops and looks around for you.
      this.beginReaction('kono-question', timeMs + 2_400)
      this.floatUp('💭')
      return true
    }
    if (mood.happy >= 80) {
      this.beginReaction('kono-excited', timeMs + 1_500)
      this.floatUp('✨')
      if (!this.reducedMotion) this.scene.tweens.add({ targets: this, hopY: { from: 0, to: -Math.max(6, (this.sprite?.displayHeight ?? 40) * 0.22) }, duration: 170, yoyo: true, repeat: 1, ease: 'Sine.Out', onComplete: () => { this.hopY = 0 } })
      return true
    }
    return false
  }

  /** Where KONO's head is, for the bubble, hearts and snacks. */
  private wasInAir = false
  private squashUntil = 0

  /** A big, bouncy word or number over KONO's head (+♥, YUM!): chunky letters with a dark outline that pop
   * in, overshoot a little, then drift up and fade, like the numbers in an arcade game. */
  popText(text: string, color = '#ffd84a'): void {
    if (!this.sprite || this.inside) return
    const head = this.headPoint(), size = Math.max(15, this.sprite.displayHeight * 0.4)
    const label = this.scene.add.text(head.x + Phaser.Math.Between(-4, 4), head.y - size * 0.4, text, {
      fontSize: Math.round(size) + 'px', fontFamily: '"Arial Rounded MT Bold", "Nunito", system-ui, sans-serif', fontStyle: '900',
      color, stroke: '#4a2618', strokeThickness: Math.max(3, Math.round(size * 0.24)), padding: { x: 4, y: 4 },
    }).setOrigin(0.5).setDepth(this.sprite.depth + 0.08)
    if (this.reducedMotion) {
      this.scene.time.delayedCall(900, () => label.destroy())
      return
    }
    label.setScale(0.3)
    this.scene.tweens.add({ targets: label, scale: 1.25, duration: 130, ease: 'Back.Out', onComplete: () => {
      this.scene.tweens.add({ targets: label, scale: 1, duration: 90, ease: 'Sine.Out' })
      this.scene.tweens.add({ targets: label, y: label.y - size * 1.5, alpha: 0, duration: 850, delay: 380, ease: 'Sine.In', onComplete: () => label.destroy() })
    } })
    this.scene.time?.delayedCall?.(1_600, () => { if (label.active) label.destroy() })
  }

  /** Snacks you've earned, dropped on the island near KONO: each falls in, bounces, then waits with a little
   * glint until it's tapped (or fed from the KONO bar), when KONO gobbles it up. Set from Workspace. */
  // Each drop's motion is kept in "snack sizes" (dy, sx, sy, g) so it stays right as the island resizes.
  private drops: { icon: string; at: { x: number; y: number }; item: Phaser.GameObjects.Image | Phaser.GameObjects.Text; base: number; glint: Phaser.GameObjects.Text; dy: number; sx: number; sy: number; g: number }[] = []
  setDrops(icons: string[] | null): void {
    const want = (icons ?? []).slice(0, 3)
    // Eaten ones leave from the front of the line: they hop toward KONO and vanish.
    while (this.drops.length > want.length) {
      const gone = this.drops.shift()
      if (!gone) break
      gone.glint.destroy()
      this.scene.tweens.killTweensOf(gone)
      this.scene.tweens.killTweensOf(gone.item)
      if (this.reducedMotion || !this.sprite) { gone.item.destroy(); continue }
      const head = this.headPoint()
      this.scene.tweens.add({ targets: gone.item, x: head.x, y: head.y + this.sprite.displayHeight * 0.4, scale: 0.2, alpha: 0, duration: 380, ease: 'Quad.In', onComplete: () => gone.item.destroy() })
    }
    this.drops.forEach((d, i) => {
      const icon = want[i]
      if (!icon || d.icon === icon) return
      d.icon = icon
      this.scene.tweens.killTweensOf(d.item)
      d.item.destroy()
      this.dressDrop(d)
    })
    while (this.drops.length < want.length) this.addDrop(want[this.drops.length] ?? '🍙')
  }

  private addDrop(icon: string): void {
    if (!this.sprite) return
    let at = { x: this.position.x, y: this.position.y + 0.06 }
    for (let i = 0; i < 30; i++) {
      const p = { x: this.position.x + Phaser.Math.FloatBetween(-0.16, 0.16), y: this.position.y + Phaser.Math.FloatBetween(0.02, 0.11) }
      if (this.isWalkablePoint(p) && !this.covered(p) && Math.hypot(p.x - this.position.x, p.y - this.position.y) > 0.06 && this.drops.every(d => Math.hypot(d.at.x - p.x, d.at.y - p.y) > 0.05)) { at = p; break }
    }
    const glint = this.emoji('✦', DROP_FONT * 0.45).setDepth(standDepth(at.y) - 0.001).setAlpha(0)
    const drop: (typeof this.drops)[number] = { icon, at, ...this.dropItem(icon, at), glint, dy: this.reducedMotion ? 0 : -5, sx: 1, sy: 1, g: 0.4 }
    this.drops.push(drop)
    const { item } = drop
    this.placeDrops()
    if (this.reducedMotion) return
    const delay = (this.drops.length - 1) * 160
    item.setAngle(-25)
    this.scene.tweens.add({ targets: item, angle: 0, duration: 760, delay })
    this.scene.tweens.add({ targets: drop, dy: 0, duration: 760, delay, ease: 'Bounce.Out', onComplete: () => {
      this.scene.tweens.add({ targets: drop, sy: { from: 0.78, to: 1 }, sx: { from: 1.18, to: 1 }, duration: 180, ease: 'Sine.Out' })
      this.scene.tweens.add({ targets: drop, dy: -0.14, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut', delay: 300 })
      this.scene.tweens.add({ targets: glint, alpha: { from: 0, to: 1 }, angle: 90, duration: 520, yoyo: true, repeat: -1, repeatDelay: 1_300, ease: 'Sine.InOut' })
      this.scene.tweens.add({ targets: drop, g: 1.1, duration: 520, yoyo: true, repeat: -1, repeatDelay: 1_300, ease: 'Sine.InOut' })
    } })
  }

  private dropItem(icon: string, at: { y: number }): { item: Phaser.GameObjects.Image | Phaser.GameObjects.Text; base: number } {
    const { object: item, scale: base } = this.snack(icon, DROP_FONT)
    item.setDepth(standDepth(at.y) - 0.002).setInteractive({ useHandCursor: true })
    item.on('pointerdown', () => this.scene.game.events.emit(SANCTUARY_EVENTS.dropTap))
    return { item, base }
  }
  private dressDrop(d: (typeof this.drops)[number]): void { Object.assign(d, this.dropItem(d.icon, d.at)); this.placeDrops() }

  private placeDrops(): void {
    if (!this.bounds.width || !this.sprite) return
    const size = Math.max(18, this.sprite.displayHeight * 0.5), k = size / DROP_FONT
    for (const d of this.drops) {
      const x = this.bounds.left + this.bounds.width * d.at.x, y = this.bounds.top + this.bounds.height * d.at.y
      d.item.setPosition(Math.round(x), Math.round(y + d.dy * size)).setScale(k * d.base * d.sx, k * d.base * d.sy)
      d.glint.setPosition(Math.round(x + size * 0.38), Math.round(y + d.dy * size - size * 0.38)).setScale(k * d.g)
      d.item.setVisible(!this.inside && this.phase !== 'night'); d.glint.setVisible(d.item.visible)
    }
  }

  /** A speech balloon over KONO's head with what it just said: a white rounded box with a dark outline and a
   * little tail, like a chat balloon in an online game. It stays a few seconds, then fades. */
  say(payload: { text: string } | null): void {
    this.balloon?.destroy()
    this.balloon = null
    const raw = (payload?.text ?? '').trim()
    if (!raw || !this.sprite) return
    // On a phone's small island just the start fits (the card below says all of it).
    const most = this.bounds.height < 400 ? 46 : 90, first = raw.match(/^.+?[.!?](?=\s)/u)?.[0]
    const text = raw.length <= most ? raw : first && first.length <= most ? first : raw.slice(0, most - 2).trimEnd() + '…'
    const label = this.scene.add.text(0, 0, text, { fontSize: '13px', fontFamily: 'system-ui, sans-serif', fontStyle: '600', color: '#2a2233', align: 'center', wordWrap: { width: 196, useAdvancedWrap: true }, lineSpacing: 2, padding: { x: 1, y: 1 } }).setOrigin(0.5, 1)
    const w = Math.max(48, label.width + 18), h = label.height + 12
    const box = this.scene.add.graphics()
    box.fillStyle(0xffffff, 0.97).lineStyle(1.6, 0x3b3046, 0.85)
    box.fillRoundedRect(-w / 2, -h, w, h, 9).strokeRoundedRect(-w / 2, -h, w, h, 9)
    box.fillTriangle(-6, -1, 6, -1, 0, 8).lineBetween(-6, 0, 0, 8).lineBetween(6, 0, 0, 8)
    label.setPosition(0, -6)
    this.balloon = this.scene.add.container(0, 0, [box, label]).setDepth(RenderLayers.critters + 0.7)
    this.balloonUntil = this.scene.time.now + Math.min(7_000, 2_600 + text.length * 45)
    this.needBubble?.setAlpha(0)
    if (!this.reducedMotion) { this.balloon.setScale(0.6).setAlpha(0); this.scene.tweens.add({ targets: this.balloon, scale: 1, alpha: 1, duration: 160, ease: 'Back.Out' }) }
    this.placeTalk()
  }

  private makeNameTag(): void {
    const add = this.scene.add as Partial<Phaser.GameObjects.GameObjectFactory>
    if (typeof add.graphics !== 'function' || typeof add.text !== 'function' || typeof add.container !== 'function') return
    const tagText = this.scene.add.text(0, 0, 'KONO', { fontSize: '12px', fontFamily: 'system-ui, sans-serif', fontStyle: '800', color: '#ffffff', padding: { x: 1, y: 1 } }).setOrigin(0.5)
    const tagBox = this.scene.add.graphics()
    const tw = tagText.width + 14, th = 17
    tagBox.fillStyle(0x1d1a2b, 0.72).fillRoundedRect(-tw / 2, -th / 2, tw, th, 4)
    this.nameTag = this.scene.add.container(0, 0, [tagBox, tagText])
  }

  private placeTalk(): void {
    if (!this.sprite) return
    const shown = !this.inside
    // A little smaller on a phone's island, so it doesn't cover its friends' names.
    if (this.nameTag) this.nameTag.setScale(Phaser.Math.Clamp(this.bounds.height / 560, 0.8, 1)).setVisible(shown).setDepth(LABEL_DEPTH + 0.001).setPosition(Math.round(this.sprite.x), Math.round(this.sprite.y + this.sprite.displayHeight * 0.12 + 10))
    if (!this.balloon) return
    if (this.scene.time.now > this.balloonUntil) {
      const b = this.balloon
      this.balloon = null
      if (this.needBubble) this.needBubble.setAlpha(1)
      if (this.reducedMotion) b.destroy()
      else this.scene.tweens.add({ targets: b, alpha: 0, y: b.y - 8, duration: 220, onComplete: () => b.destroy() })
      return
    }
    const head = this.headPoint()
    this.balloon.setVisible(shown).setPosition(Math.round(head.x), Math.round(head.y - 6))
  }

  private headPoint(): { x: number; y: number } {
    if (!this.sprite) return { x: 0, y: 0 }
    return { x: this.sprite.x, y: this.sprite.y - this.sprite.displayHeight * 0.88 }
  }

  /** A snack's picture about `size` tall (with the scale that gives), or its emoji if it has none. */
  private snack(icon: string, size: number): { object: Phaser.GameObjects.Image | Phaser.GameObjects.Text; scale: number } {
    const key = 'snack-' + icon.codePointAt(0)?.toString(16)
    if (!this.scene.textures?.exists?.(key)) return { object: this.emoji(icon, size), scale: 1 }
    const scale = size * 1.2 / SNACK_PX
    return { object: this.scene.add.image(0, 0, key).setScale(scale), scale }
  }

  private emoji(text: string, size: number): Phaser.GameObjects.Text {
    return this.scene.add.text(0, 0, text, { fontSize: Math.round(size) + 'px', fontFamily: 'system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif', padding: { x: 2, y: 2 } }).setOrigin(0.5)
  }

  /** A little heart (or Zzz) floats up from KONO's head. */
  private floatUp(text: string): void {
    if (!this.sprite || this.reducedMotion) return
    const head = this.headPoint(), size = Math.max(16, this.sprite.displayHeight * 0.5)
    const icon = this.emoji(text, size).setPosition(head.x + Phaser.Math.Between(-6, 6), head.y).setDepth(this.sprite.depth + 0.02)
    this.scene.tweens.add({ targets: icon, y: head.y - size * 2.2, x: icon.x + Phaser.Math.Between(-10, 10), alpha: { from: 1, to: 0 }, scale: { from: 0.7, to: 1.15 }, duration: 1_100, ease: 'Sine.Out', onComplete: () => icon.destroy() })
    this.scene.time?.delayedCall?.(1_400, () => { if (icon.active) icon.destroy() })
  }

  /** Three quick taps: KONO wiggles and giggles. */
  private tickle(): void {
    if (!this.sprite || this.phase === 'night') return
    this.beginReaction('kono-excited', this.scene.time.now + 1_400)
    this.floatUp('😆')
    if (this.reducedMotion) return
    this.tickleTween?.remove()
    this.sprite.setAngle(0)
    this.tickleTween = this.scene.tweens.add({ targets: this.sprite, angle: { from: -9, to: 9 }, duration: 90, yoyo: true, repeat: 5, ease: 'Sine.InOut', onComplete: () => this.sprite?.setAngle(0) })
  }

  /** What KONO would like right now (a snack emoji when hungry, a heart when it'd like a pat), shown in a
   * thought bubble over its head; null hides it. Set from the KONO bar (Workspace › konoNeed). */
  setNeed(icon: string | null): void {
    const next = icon ?? ''
    if (next === this.needIcon && this.needBubble) return
    this.needIcon = next
    this.needBubble?.destroy()
    this.needBubble = null
    if (!next) return
    const size = 22
    const bubble = this.scene.add.graphics()
    bubble.fillStyle(0xffffff, 0.95).lineStyle(2, 0x8a5a42, 0.55)
    bubble.fillRoundedRect(-size * 0.95, -size * 0.95, size * 1.9, size * 1.75, size * 0.8).strokeRoundedRect(-size * 0.95, -size * 0.95, size * 1.9, size * 1.75, size * 0.8)
    bubble.fillCircle(-size * 0.35, size * 1.05, 4).strokeCircle(-size * 0.35, size * 1.05, 4)
    bubble.fillCircle(-size * 0.6, size * 1.5, 2.4).strokeCircle(-size * 0.6, size * 1.5, 2.4)
    const glyph = this.snack(next, size * 0.95).object.setPosition(0, -size * 0.08)
    // A golden "!" badge on the bubble's corner, so a wish reads at a glance like a quest marker.
    const mark = this.scene.add.graphics()
    mark.fillStyle(0xffc93c, 1).lineStyle(2.2, 0x6b3a12, 0.9).fillCircle(size * 0.86, -size * 0.86, size * 0.36).strokeCircle(size * 0.86, -size * 0.86, size * 0.36)
    const bang = this.scene.add.text(size * 0.86, -size * 0.88, '!', { fontSize: Math.round(size * 0.56) + 'px', fontFamily: 'system-ui, sans-serif', fontStyle: '900', color: '#5a2e0c', padding: { x: 1, y: 1 } }).setOrigin(0.5)
    const badge = this.scene.add.container(0, 0, [mark, bang])
    this.needBubble = this.scene.add.container(0, 0, [bubble, glyph, badge]).setDepth(RenderLayers.critters + 0.6)
    if (!this.reducedMotion) {
      this.scene.tweens.add({ targets: glyph, y: { from: -size * 0.14, to: size * 0.02 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.InOut' })
      this.scene.tweens.add({ targets: badge, y: { from: 0, to: -size * 0.22 }, duration: 380, yoyo: true, repeat: -1, repeatDelay: 1_400, ease: 'Quad.Out' })
    }
    this.placeNeed()
  }

  private placeNeed(): void {
    this.needBubble?.setVisible(!this.inside)
    if (!this.needBubble || !this.sprite) return
    const head = this.headPoint(), scale = Phaser.Math.Clamp(this.sprite.displayHeight / 42, 0.8, 1.5)
    this.needBubble.setScale(scale).setPosition(head.x + 26 * scale, head.y - 18 * scale)
    // Sleeping KONO isn't asking for anything.
    this.needBubble.setVisible(this.phase !== 'night' || this.needIcon === '💤')
  }

  /** Feeding (Workspace › Feed KONO): the snack drops down to KONO, three bites, crumbs, and a happy heart. */
  feed(payload: { icon?: string } | null): void {
    if (!this.sprite) return
    const icon = payload?.icon || '🍙'
    this.beginReaction('kono-excited', this.scene.time.now + 2_200)
    this.popText('YUM!', '#ffd84a')
    const head = this.headPoint(), size = Math.max(24, this.sprite.displayHeight * 0.8)
    const mouthY = head.y + this.sprite.displayHeight * 0.42
    const { object: snack, scale: whole } = this.snack(icon, size)
    snack.setPosition(head.x, head.y - size * 2.4).setDepth(this.sprite.depth + 0.03)
    if (this.reducedMotion) {
      snack.setPosition(head.x, mouthY)
      this.scene.time.delayedCall(900, () => { snack.destroy(); this.floatUp('💛') })
      return
    }
    // The bubble steps aside while KONO eats.
    this.needBubble?.setAlpha(0)
    const bite = (n: number): void => {
      if (n === 3) {
        snack.destroy(); this.floatUp('💛'); this.scene.time.delayedCall(220, () => this.floatUp('✨'))
        if (this.needBubble) this.scene.tweens.add({ targets: this.needBubble, alpha: 1, duration: 300, delay: 600 })
        return
      }
      this.crumbs(head.x, mouthY)
      this.scene.tweens.add({ targets: snack, scale: whole * [0.7, 0.42, 0][n], duration: 150, ease: 'Back.In', onComplete: () => this.scene.time.delayedCall(170, () => bite(n + 1)) })
    }
    this.scene.tweens.add({ targets: snack, y: mouthY - size * 0.25, duration: 560, ease: 'Bounce.Out', onComplete: () => this.scene.time.delayedCall(140, () => bite(0)) })
  }

  private crumbs(x: number, y: number): void {
    for (let i = 0; i < 4; i++) {
      const c = this.scene.add.circle(x + Phaser.Math.Between(-5, 5), y, Phaser.Math.FloatBetween(1.6, 3), 0xf3d29a).setDepth((this.sprite?.depth ?? 0) + 0.04)
      this.scene.tweens.add({ targets: c, x: c.x + Phaser.Math.Between(-16, 16), y: y + Phaser.Math.Between(6, 14), alpha: 0, duration: 420, ease: 'Quad.Out', onComplete: () => c.destroy() })
    }
  }

  /** The frame in KONO's color, once that color's frames have loaded ('kono-idle' → 'kono-paint-starry-idle'). */
  private painted(texture: string): string {
    const key = this.paint ? texture.replace(/^kono-/, 'kono-paint-' + this.paint + '-') : texture
    return key !== texture && this.scene.textures.exists(key) ? key : texture
  }

  /** Paint KONO (null is classic). The color's frames load the first time it's worn. */
  setPaint(id: string | null): void {
    this.paint = id && /^[a-z]+$/.test(id) ? id : null
    const apply = () => { if (this.sprite) { this.sprite.setTexture(this.painted(this.currentTexture)); this.placeOutfit() } }
    if (!this.paint) { apply(); return }
    const root = ASSET_ROOT + '/colors/' + this.paint
    const frames = ['idle', 'happy', 'excited', 'question', 'sleep', 'tea', 'read', 'pond', 'fishing', ...Object.values(WALK_FRAMES).flat().map(k => k.replace(/^kono-/, ''))]
    const missing = frames.filter(f => !this.scene.textures.exists('kono-paint-' + this.paint + '-' + f))
    if (!missing.length) { apply(); return }
    missing.forEach(f => this.scene.load.image('kono-paint-' + this.paint + '-' + f, root + '/' + f + '.webp'))
    this.scene.load.once(Phaser.Loader.Events.COMPLETE, apply)
    this.scene.load.start()
  }

  /** Put an outfit on (null takes it off). Its pictures load the first time it's worn. */
  setOutfit(id: string | null): void {
    this.outfitId = id && OUTFIT_FITS[id] ? id : null
    if (!this.outfitId) { this.outfitImage?.setVisible(false); return }
    const outfit = this.outfitId
    const keys = OUTFIT_FITS[outfit].full ? Object.keys(POSE_HEADS).map(pose => [outfitKey(outfit, pose), outfitSrcFor(outfit, pose)]) : [[outfitKey(outfit, ''), outfitSrcFor(outfit, '')]]
    const missing = keys.filter(([key]) => !this.scene.textures.exists(key))
    if (!missing.length) { this.placeOutfit(); return }
    missing.forEach(([key, src]) => this.scene.load.image(key, src))
    this.scene.load.once(Phaser.Loader.Events.COMPLETE, () => this.placeOutfit())
    this.scene.load.start()
  }

  /** Walk to a house's door and go in (see GardenCard's enterHome); at night or with reduced motion KONO is
   * simply there. Once inside, the scene says so (SANCTUARY_EVENTS.konoInside) and KONO stays hidden until
   * leaveHome. */
  enterHome(door: { x: number; y: number } | null): void {
    if (!door || !this.sprite || this.inside) return
    this.pendingReaction = null
    this.reactionTexture = null
    this.forcedTarget = true
    if (this.phase === 'night' || this.reducedMotion) {
      this.position = { ...door }
      this.route = []
      this.positionVisuals()
      this.goInside()
      return
    }
    this.entering = { ...door }
    this.navigateTo(door, null)
  }

  private goInside(): void {
    this.entering = null
    this.inside = true
    this.setTexture('kono-walk-up-01')
    this.needBubble?.setVisible(false)
    this.outfitImage?.setVisible(false)
    this.petpetImage?.setVisible(false)
    const done = () => this.scene.game.events.emit(SANCTUARY_EVENTS.konoInside)
    if (this.reducedMotion) { this.sprite.setAlpha(0); this.shadow.setAlpha(0); done(); return }
    this.scene.tweens.add({ targets: this.sprite, alpha: 0, scaleX: this.sprite.scaleX * 0.72, scaleY: this.sprite.scaleY * 0.72, y: this.sprite.y - this.bounds.height * 0.012, duration: 420, ease: 'Quad.In', onComplete: done })
    this.scene.tweens.add({ targets: this.shadow, alpha: 0, duration: 420 })
  }

  /** Back out of the house, at its door. If KONO was still on its way in (the house opened without it, after
   * a few seconds), it just stops heading there, so it never goes in after the house has closed. */
  leaveHome(): void {
    if (this.entering && !this.inside) { this.entering = null; this.forcedTarget = false; return }
    if (!this.inside || !this.sprite) return
    this.inside = false
    this.entering = null
    this.forcedTarget = false
    this.route = []
    this.target = { ...this.position }
    this.nextWanderAt = this.scene.time.now + 1_800
    this.setTexture(this.phase === 'night' ? 'kono-sleep' : 'kono-walk-down-01')
    this.positionVisuals()
    this.sprite.setAlpha(this.reducedMotion ? 1 : 0)
    if (!this.reducedMotion) this.scene.tweens.add({ targets: this.sprite, alpha: 1, duration: 360, ease: 'Quad.Out' })
    this.applyLighting()
  }

  /** KONO's petpet (null: none). Its picture loads the first time. */
  setPetpet(id: string | null): void {
    this.petpetId = id && /^[a-z]+$/.test(id) ? id : null
    if (!this.petpetId) { this.petpetImage?.setVisible(false); return }
    const key = 'petpet-' + this.petpetId
    if (this.scene.textures.exists(key)) { this.placePetpet(); return }
    this.scene.load.image(key, '/garden/petpets/' + this.petpetId + '.webp')
    this.scene.load.once(Phaser.Loader.Events.COMPLETE, () => this.placePetpet())
    this.scene.load.start()
  }

  private placePetpet(): void {
    if (!this.sprite || !this.petpetId) return
    const key = 'petpet-' + this.petpetId
    if (this.inside || !this.scene.textures.exists(key)) { this.petpetImage?.setVisible(false); return }
    if (!this.petpetImage) this.petpetImage = this.scene.add.image(0, 0, key).setOrigin(0.5, 1)
    const s = this.sprite.scaleX, w = this.sprite.width * s, h = this.sprite.height * s
    // Beside KONO, on the side it's coming from, at its feet; it catches up smoothly rather than snapping.
    const side = this.currentTexture.includes('left') ? 1 : -1
    const target = { x: this.sprite.x + side * w * 0.62, y: this.sprite.y + h * 0.1 }
    const at = this.petpetAt ?? target
    const k = this.reducedMotion ? 1 : 0.14
    this.petpetAt = { x: at.x + (target.x - at.x) * k, y: at.y + (target.y - at.y) * k }
    const asleep = this.phase === 'night', bob = asleep || this.reducedMotion ? 0 : Math.sin(this.scene.time.now / 260) * h * 0.03
    const petH = h * 0.42, ps = petH / Math.max(1, this.petpetImage.height)
    this.petpetImage.setTexture(key).setVisible(true).setScale(ps)
      .setPosition(Math.round(this.petpetAt.x), Math.round(this.petpetAt.y + bob))
      .setFlipX(side > 0)
      .setDepth(this.sprite.depth - 0.002)
      .setAlpha(this.sprite.alpha)
    const [tl, tr, bl, br] = PHASE_LIGHT[this.phase].kono
    this.petpetImage.setTint(tl, tr, bl, br)
  }

  private placeOutfit(): void {
    if (!this.sprite) return
    if (this.inside) { this.outfitImage?.setVisible(false); return }
    const pose = this.currentTexture.replace(/^kono-/, '')
    const box = this.outfitId ? outfitBox(pose, this.outfitId) : null
    const key = this.outfitId ? outfitKey(this.outfitId, OUTFIT_FITS[this.outfitId].full ? pose : '') : ''
    if (!box || !this.scene.textures.exists(key)) { this.outfitImage?.setVisible(false); return }
    if (!this.outfitImage) this.outfitImage = this.scene.add.image(0, 0, key).setOrigin(0, 0)
    const s = this.sprite.scaleX, w = this.sprite.width, h = this.sprite.height
    this.outfitImage.setTexture(key).setVisible(true).setScale(s)
      .setPosition(this.sprite.x + (box.x - 0.5 * w) * s, this.sprite.y + (box.y - 0.88 * h) * s)
      .setDepth(this.sprite.depth + 0.001)
    const [tl, tr, bl, br] = PHASE_LIGHT[this.phase].kono
    this.outfitImage.setTint(tl, tr, bl, br)
  }

  private enterNightSleep(): void {
    this.position = { ...NAV_NODES.house }
    this.target = { ...this.position }
    this.route = []
    this.pendingReaction = null
    this.reactionTexture = null
    this.reactionUntil = 0
    this.forcedTarget = false
    this.destinationNode = null
    this.setTexture('kono-sleep')
    this.positionVisuals()
  }

  private applyLighting(): void {
    if (!this.sprite) return
    const [tl, tr, bl, br] = PHASE_LIGHT[this.phase].kono
    this.sprite.setTint(tl, tr, bl, br)
    this.placeOutfit()
    this.shadow?.setAlpha(this.phase === 'night' ? .22 : this.phase === 'evening' ? .48 : .36)
  }

  private applySpriteScale(): void {
    if (!this.sprite || !this.bounds.height) return
    const perspective = Phaser.Math.Clamp(0.90 + (this.position.y - 0.45) * 0.32, 0.86, 1.04)
    // Keep actions readable on phones without changing the foot anchor or route.
    // Very small embedded maps still cap the readability floor to their size.
    const readableFloor = Math.min(26, this.bounds.height * 0.12)
    const targetHeight = Math.max(readableFloor, this.bounds.height * MASCOT_HEIGHT_RATIO * perspective)
    const scale = targetHeight / Math.max(1, this.sprite.height)
    // Squash and stretch, the bounce that makes a little creature feel alive: it breathes while it stands
    // (slowly when asleep), stretches tall in the air on a hop and squashes flat for a moment as it lands.
    let sx = 1, sy = 1
    if (!this.reducedMotion) {
      const now = this.scene.time.now, air = this.hopY < 0 ? Math.min(1, -this.hopY / Math.max(1, targetHeight * 0.16)) : 0
      if (air > 0.05) { sy = 1 + air * 0.1; sx = 1 - air * 0.06 }
      else if (this.wasInAir) this.squashUntil = now + 110
      if (now < this.squashUntil) { sy = 0.88; sx = 1.08 }
      else if (air <= 0.05) { const b = Math.sin(now / (this.phase === 'night' ? 1_100 : 430)); sy = 1 + b * 0.022; sx = 1 - b * 0.016 }
      this.wasInAir = air > 0.05
    }
    this.sprite.setScale(scale * sx, scale * sy)
    const shadowScale = targetHeight / (SOURCE_HEIGHT * MASCOT_HEIGHT_RATIO)
    this.shadow.setScale(shadowScale)
  }

  private positionVisuals(): void {
    if (!this.bounds.width || !this.sprite) return
    const x = this.bounds.left + this.bounds.width * this.position.x
    const y = this.bounds.top + this.bounds.height * this.position.y
    this.sprite.setPosition(Math.round(x), Math.round(y + this.hopY))
    this.shadow.setPosition(Math.round(x), Math.round(y + this.bounds.height * 0.006))
    this.sprite.setDepth(standDepth(this.position.y))
    this.shadow.setDepth(standDepth(this.position.y) - 0.004)
    this.applySpriteScale()
    this.placeOutfit()
    this.placePetpet()
    this.placeNeed()
    this.placeDrops()
    this.placeTalk()
  }
}
