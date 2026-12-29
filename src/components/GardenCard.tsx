import { useEffect, useRef, useState } from 'react'
import './kono-bar.css'
import './sanctuary-polish.css'
import { WORLD_HEIGHT, WORLD_WIDTH } from '../game/sanctuary/config'
import { isLiteDevice, markLiteDevice } from '../store/deviceTier'
import { SANCTUARY_EVENTS } from '../game/sanctuary/runtime'
import { DEFAULT_WEATHER_TUNING, type WeatherTuning } from '../game/engine/weatherTuning'
import type { DayPhase, PhaseMode, SanctuaryQuality, SanctuaryWeather } from '../game/sanctuary/types'
import type { SanctuaryProgressState } from '../game/progression/types'
import type { BuildPlacement } from '../store/model'
import type { EvolutionMilestonePayload } from '../game/evolution/EvolutionCoordinator'
import type { KonoContextAction, KonoInteractionSummary } from '../game/systems/KonoInteractionSystem'
import { APP_VERSION } from '../version'
import { islandMapPath, islandSeason } from '../game/sanctuary/season'
import { autoIslandPhase, loadIslandPoster } from '../game/sanctuary/islandPoster'

interface SanctuaryState {
  phase: DayPhase
  phaseLabel: string
  nextPhase: DayPhase
  nextPhaseLabel: string
  weather: SanctuaryWeather
  weatherLabel: string
  transition: number
  mode: PhaseMode
  simulationMinutes: number
  ambientLight: number
  lanternStrength: number
  starVisibility: number
  haze: number
  weatherTransition: number
  cloudCover: number
  windStrength: number
  precipitation: number
  waterEnergy: number
}


interface KonoInteractionPayload {
  type: 'start' | 'finish'
  action: KonoContextAction
  summary: KonoInteractionSummary
}

interface PhaserGameHandle {
  registry: { set: (key: string, value: unknown) => void }
  events: {
    on: <T>(event: string, callback: (payload: T) => void) => void
    off: <T>(event: string, callback: (payload: T) => void) => void
    emit: (event: string, payload: unknown) => void
  }
  scale: { resize: (width: number, height: number) => void }
  isRunning: boolean
  input?: { enabled: boolean }
  scene: {stop: (key:string)=>unknown}
  loop: { running:boolean; sleep: () => void; wake: () => void; actualFps: number; setFPSLimit?: (limit:number) => void }
  destroy: (removeCanvas?: boolean) => void
}

const destroyGame=(game:PhaserGameHandle)=>{game.scene.stop('Stage0Scene');game.destroy(true);if(game.isRunning&&!game.loop.running)game.loop.wake()}
interface GardenCardProps {
  phase: PhaseMode
  weather: SanctuaryWeather
  reducedMotion: boolean
  progress: SanctuaryProgressState
  /** Placed Decorate-mode items, so KONO can path around them instead of walking through them.
   * Defaults to no decorations for callers (like the Decorate preview) that don't pass any. */
  decorations?: BuildPlacement[]
  /** Sleep the Phaser render loop while true — the live weather/day-night simulation keeps
   * rendering every frame behind the Decorate overlay otherwise, even though decorate only ever
   * shows a static reference view of the island. On a large/high-res screen that competes for
   * enough main-thread and GPU time that a real device (confirmed: Samsung Galaxy Z Fold 7, Chrome)
   * can visibly delay repainting a placed item's own scale/skew change until well after the
   * Size/Skew slider drag that caused it — the underlying data was already correct the whole time,
   * only the paint was starved. */
  paused?: boolean
  /** A fresh (non-null) value makes KONO play a one-off celebration reaction -- set this when the
   * student actually finishes something (clearing today's list, a streak milestone), not on every
   * render. null/undefined means "nothing to celebrate right now". */
  celebrateSignal?: number | null
  /** True for the duration of an active Focus Session -- KONO heads to the cherry tree and settles
   * into a reading pose as a quiet companion instead of wandering, then resumes as normal once false. */
  focusCompanionActive?: boolean
  /** Called when KONO is tapped on the island (a pat for the care meters). */
  onKonoPet?: (tapAt: number) => void
  /** What KONO would like right now, shown in a thought bubble on the island (a snack emoji, a heart), or null. */
  konoNeed?: string | null
  /** A fresh value feeds KONO on the island: the snack drops in and gets eaten. */
  feedSignal?: { at: number; icon: string } | null
  /** Snacks waiting to be eaten, dropped on the island near KONO (up to three); a tap on one calls onDropTap. */
  drops?: string[]
  onDropTap?: () => void
  /** What KONO just said, shown in a speech balloon over it on the island (a fresh `at` shows it again). */
  say?: { at: number; text: string } | null
  /** How KONO is doing (the KONO bar's meters), so the island's KONO naps, looks hungry or bounces now and then. */
  konoMood?: { full: number; rested: number; happy: number; asleep: boolean; clean?: number } | null
  /** The outfit KONO is wearing (Decorate › Wardrobe), or null. */
  outfit?: string | null
  /** KONO's color (KONO Town › Paint shop), or null for classic. */
  paint?: string | null
  /** KONO's petpet on the island (store/konoPet › PETPETS), or null. */
  petpet?: string | null
  /** A fresh value sends KONO to a house's door (world 0–1) to go in; onKonoInside is called once it's in. */
  enterHome?: { at: number; x: number; y: number } | null
  /** A fresh value brings KONO back out of the house. */
  leaveHome?: number | null
  onKonoInside?: () => void
  /** A fresh value sends KONO off to do something together (fish, shake the tree, dig); onActivityDone says when it's done. */
  activitySignal?: { id: 'fish' | 'fruit' | 'dig'; at: number } | null
  onActivityDone?: (id: 'fish' | 'fruit' | 'dig', ok: boolean) => void
}

const initialState: SanctuaryState = {
  phase: 'afternoon',
  phaseLabel: 'Afternoon',
  nextPhase: 'evening',
  nextPhaseLabel: 'Evening',
  weather: 'clear',
  weatherLabel: 'Clear',
  transition: 0,
  mode: 'auto',
  simulationMinutes: 14 * 60,
  ambientLight: 1,
  lanternStrength: 0,
  starVisibility: 0,
  haze: 0.025,
  weatherTransition: 1,
  cloudCover: 0.08,
  windStrength: 0.12,
  precipitation: 0,
  waterEnergy: 0.18,
}

const formatDebugTime = (minutes: number) => {
  const hour = Math.floor(minutes / 60)
  const minute = minutes % 60
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

const debugFromUrl = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('sanctuaryDebug') === '1'

export default function GardenCard({ phase, weather, reducedMotion, progress, decorations = [], paused, celebrateSignal, focusCompanionActive, onKonoPet, konoNeed = null, feedSignal = null, drops = [], onDropTap, say = null, konoMood = null, outfit = null, paint = null, petpet = null, activitySignal = null, onActivityDone, enterHome = null, leaveHome = null, onKonoInside }: GardenCardProps) {
  const onPetRef = useRef(onKonoPet)
  const onInsideRef = useRef(onKonoInside), onDropRef = useRef(onDropTap)
  useEffect(() => { onDropRef.current = onDropTap }, [onDropTap])
  useEffect(() => { onInsideRef.current = onKonoInside }, [onKonoInside])
  const onActivityRef = useRef(onActivityDone)
  useEffect(() => { onActivityRef.current = onActivityDone }, [onActivityDone])
  useEffect(() => { onPetRef.current = onKonoPet }, [onKonoPet])
  const containerRef = useRef<HTMLDivElement | null>(null)
  const gameRef = useRef<PhaserGameHandle | null>(null)
  const visibleRef = useRef(true)
  const pausedRef = useRef(!!paused)
  const scrollingRef = useRef(false)
  const syncPauseStateRef = useRef<(() => void) | null>(null)
  const debugEnabledRef = useRef(debugFromUrl())
  const lastCanvasSizeRef = useRef({ width: 0, height: 0 })
  const bootSettingsRef = useRef({ phase, weather, reducedMotion, progress, decorations, outfit, paint, petpet, konoNeed, konoMood, drops })
  useEffect(()=>{bootSettingsRef.current={phase,weather,reducedMotion,progress,decorations,outfit,paint,petpet,konoNeed,konoMood,drops}},[phase,weather,reducedMotion,progress,decorations,outfit,paint,petpet,konoNeed,konoMood,drops])
  useEffect(()=>{pausedRef.current=!!paused;syncPauseStateRef.current?.()},[paused])

  const [state, setState] = useState<SanctuaryState>(initialState)
  // Shown while the island engine downloads: the same picture the island starts from, sized the same way.
  const [autoPhase] = useState(autoIslandPhase)
  const posterSrc = islandMapPath(phase==='auto'?autoPhase:phase,islandSeason(new Date()))+'-poster.webp'
  const posterSrcRef = useRef(posterSrc)
  const [debugEnabled, setDebugEnabled] = useState(debugFromUrl)
  const [debugMinutes, setDebugMinutes] = useState(() => new Date().getHours() * 60 + new Date().getMinutes())
  const [debugDensity, setDebugDensity] = useState(1)
  const [weatherOverride,setWeatherOverride]=useState<{base:SanctuaryWeather;value:SanctuaryWeather}|null>(null)
  const debugWeather=weatherOverride?.base===weather?weatherOverride.value:weather
  const [loadStatus,setLoadStatus]=useState<{status:string;phase?:string;boot?:boolean}>({status:'loading'})
  const [attempt,setAttempt]=useState(0)
  const [debugQuality, setDebugQuality] = useState<SanctuaryQuality>('auto')
  const [debugFluidSpeed, setDebugFluidSpeed] = useState(1)
  const [debugFluidEnabled, setDebugFluidEnabled] = useState(true)
  const [debugWeatherTuning, setDebugWeatherTuning] = useState<WeatherTuning>({ ...DEFAULT_WEATHER_TUNING })
  const [debugFps, setDebugFps] = useState(0)
  const [evolutionNotice, setEvolutionNotice] = useState<EvolutionMilestonePayload | null>(null)
  const evolutionNoticeTimerRef = useRef(0)
  const [interactionNotice, setInteractionNotice] = useState<KonoInteractionPayload | null>(null)
  const interactionNoticeTimerRef = useRef(0)

  useEffect(() => {
    const handleDebugShortcut = (event: KeyboardEvent) => {
      if (event.key !== 'F8') return
      event.preventDefault()
      setDebugEnabled((enabled) => !enabled)
    }
    window.addEventListener('keydown', handleDebugShortcut)
    return () => window.removeEventListener('keydown', handleDebugShortcut)
  }, [])

  useEffect(() => {
    debugEnabledRef.current = debugEnabled
  }, [debugEnabled])

  useEffect(() => {
    const container = containerRef.current
    if (!container || gameRef.current) return

    let disposed = false
    let resizeObserver: ResizeObserver | null = null
    let visibilityObserver: IntersectionObserver | null = null
    let onScroll: (() => void) | null = null, scrollTimer = 0, slowCheck = 0, idleTimer = 0, onActive: (() => void) | null = null
    let fpsTimer = 0
    let resizeFrame = 0
    let game: PhaserGameHandle | null = null
    let detachEvents=()=>{}
    let removeResizeFallback=()=>{}
    let syncPauseState: (() => void) | null = null

    const boot = async () => {
      // The picture first, then the engine: on a slow connection the engine (several hundred KB) would
      // otherwise share the line with the picture and hold it back. Never waits more than 2.5s.
      await Promise.race([loadIslandPoster(posterSrcRef.current),new Promise(resolve=>window.setTimeout(resolve,2500))])
      // The engine boots once the page is idle (its picture is already showing), so Home is ready to use
      // first; an older iPad no longer stalls on the island's textures while Home is coming up.
      await new Promise<void>(resolve=>{const w=window as Window&{requestIdleCallback?:(cb:()=>void,o?:{timeout:number})=>number};if(w.requestIdleCallback)w.requestIdleCallback(()=>resolve(),{timeout:isLiteDevice()?4000:1500});else window.setTimeout(resolve,isLiteDevice()?1500:400)})
      if (disposed) return
      if (disposed) return
      const [{ default: PhaserRuntime }, { default: Stage0Scene }] = await Promise.all([
        import('phaser'),
        import('../game/scenes/Stage0Scene'),
      ])
      if (disposed || !containerRef.current) return

      const current = bootSettingsRef.current
      // Real screen pixels per CSS pixel, up to 2 (sharper than that can't be seen, and costs battery).
      const density = isLiteDevice() ? 1 : Math.min(2, Math.max(1, window.devicePixelRatio || 1))
      game = new PhaserRuntime.Game({
        type: PhaserRuntime.AUTO,
        parent: containerRef.current,
        width: WORLD_WIDTH * density,
        height: WORLD_HEIGHT * density,
        backgroundColor: '#cfe4ee',
        scene: [Stage0Scene],
        // Sized by resizeGame below (the CSS fits it to its box), at the screen's own sharpness.
        scale: { mode: PhaserRuntime.Scale.NONE, autoCenter: PhaserRuntime.Scale.NO_CENTER },
        fps: { target: 60, min: 30, forceSetTimeOut: false, smoothStep: true, limit: isLiteDevice() ? 30 : 0 },
        render: {
          // 22.7.14: full Sanctuary maps are high-resolution baked compositions.
          // Do not force nearest-neighbor sampling during responsive map scaling.
          antialias: true,
          pixelArt: false,
          roundPixels: false,
          powerPreference: 'high-performance',
          batchSize: 4096,
          // One picture per draw: mixing many in one batch made some graphics chips drop half of a sprite
          // now and then (a boat without its sail, a duck without its head).
          maxTextures: 1,
          // Decorate mode calls game.loop.sleep() to stop the render loop and freeze the current
          // frame -- but WebGL's drawing buffer defaults to clearing itself after every composite
          // (preserveDrawingBuffer defaults to false), so once nothing is redrawing, the *next*
          // browser repaint can wipe the canvas to black instead of leaving the last frame visible.
          // Reproduced directly: entering Decorate reliably blacked out the canvas. This keeps the
          // buffer around between frames, which is exactly what "stop rendering, stay frozen" needs.
          preserveDrawingBuffer: true,
        },
        callbacks: {
          preBoot: (bootingGame) => {
            bootingGame.registry.set('sanctuaryDensity', density)
            bootingGame.registry.set('sanctuaryPhase', current.phase)
            bootingGame.registry.set('sanctuaryWeather', current.weather)
            bootingGame.registry.set('sanctuaryReducedMotion', current.reducedMotion)
            bootingGame.registry.set('sanctuaryAmbientDensity', 1)
            bootingGame.registry.set('sanctuaryDebugMinutes', null)
            bootingGame.registry.set('sanctuaryQuality', 'auto')
            bootingGame.registry.set('sanctuaryProgress', current.progress)
            bootingGame.registry.set('sanctuaryDecorations', current.decorations)
            bootingGame.registry.set('sanctuaryOutfit', current.outfit)
            bootingGame.registry.set('sanctuaryPaint', current.paint)
            bootingGame.registry.set('sanctuaryPetpet', current.petpet)
            bootingGame.registry.set('sanctuaryNeed', current.konoNeed)
            bootingGame.registry.set('sanctuaryMood', current.konoMood)
            bootingGame.registry.set('sanctuaryDrops', current.drops)
            bootingGame.registry.set('sanctuarySeason', islandSeason(new Date()))
          },
        },
      }) as unknown as PhaserGameHandle
      gameRef.current = game

      const handleLoad=(payload:{status:string;phase?:string;boot?:boolean})=>{if(!disposed)setLoadStatus(payload)}
      game.events.on(SANCTUARY_EVENTS.load,handleLoad)
      game.events.on(SANCTUARY_EVENTS.petted,(tapAt?:number)=>{if(!disposed)onPetRef.current?.(tapAt??Date.now())})
      game.events.on(SANCTUARY_EVENTS.dropTap,()=>{if(!disposed)onDropRef.current?.()})
      game.events.on(SANCTUARY_EVENTS.konoInside,()=>{if(!disposed)onInsideRef.current?.()})
      game.events.on(SANCTUARY_EVENTS.activityDone,(p?:{id:'fish'|'fruit'|'dig';ok:boolean})=>{if(!disposed&&p)onActivityRef.current?.(p.id,p.ok)})
      const handleState = (payload: SanctuaryState) => {
        if (debugEnabledRef.current) {
          setState(payload)
          return
        }
        setState((previous) => {
          const publicStateChanged = previous.phase !== payload.phase
            || previous.nextPhase !== payload.nextPhase
            || previous.weather !== payload.weather
            || previous.mode !== payload.mode
            || previous.phaseLabel !== payload.phaseLabel
            || previous.weatherLabel !== payload.weatherLabel
          return publicStateChanged ? { ...previous, ...payload } : previous
        })
      }
      const handleEvolutionMilestone = (payload: EvolutionMilestonePayload) => {
        // Only the garden (grass and flowers) still grows on the island by itself; the tree, cottage, pond and
        // lanterns became decorations you place, so their stage notices would announce a change nobody sees.
        if (payload.feature !== 'garden') return
        setEvolutionNotice(payload)
        if (evolutionNoticeTimerRef.current) window.clearTimeout(evolutionNoticeTimerRef.current)
        evolutionNoticeTimerRef.current = window.setTimeout(() => setEvolutionNotice(null), payload.queueRemaining > 0 ? 1_050 : 2_150)
      }
      const handleKonoInteraction = (payload: KonoInteractionPayload) => {
        if (payload.type !== 'start') return
        setInteractionNotice(payload)
        if (interactionNoticeTimerRef.current) window.clearTimeout(interactionNoticeTimerRef.current)
        interactionNoticeTimerRef.current = window.setTimeout(() => setInteractionNotice(null), bootSettingsRef.current.reducedMotion ? 1_900 : 2_850)
      }
      game.events.on<SanctuaryState>(SANCTUARY_EVENTS.state, handleState)
      game.events.on<EvolutionMilestonePayload>(SANCTUARY_EVENTS.evolution, handleEvolutionMilestone)
      game.events.on<KonoInteractionPayload>(SANCTUARY_EVENTS.interaction, handleKonoInteraction)

      detachEvents=()=>{
        game?.events.off(SANCTUARY_EVENTS.load,handleLoad)
        game?.events.off(SANCTUARY_EVENTS.state,handleState)
        game?.events.off(SANCTUARY_EVENTS.evolution,handleEvolutionMilestone)
        game?.events.off(SANCTUARY_EVENTS.interaction,handleKonoInteraction)
      }
      const resizeGame = () => {
        if (resizeFrame) window.cancelAnimationFrame(resizeFrame)
        resizeFrame = window.requestAnimationFrame(() => {
          resizeFrame = 0
          if (!game || !containerRef.current) return
          // Entering Decorate mode isn't just a pause -- workbench.css narrows .wb-island's max
          // width at the same time, so the ResizeObserver below fires right along with it. Canvas
          // resizing always clears its pixel buffer (that's guaranteed HTML5 canvas behavior, not
          // implementation-defined like WebGL's drawing-buffer preservation), and with the render
          // loop already asleep nothing redraws it afterward -- reproduced directly: the canvas
          // went solid black the instant Decorate mode's CSS resize landed. Skip applying the
          // resize while paused; syncPauseState's own wake branch already calls resizeGame() right
          // after game.loop.wake(), so the pending size difference gets picked up and applied then,
          // once there's a running loop again to redraw the new dimensions.
          if (pausedRef.current || document.hidden || !visibleRef.current) return
          const width = Math.max(1, Math.round(containerRef.current.clientWidth))
          const height = Math.max(1, Math.round(containerRef.current.clientHeight || width * WORLD_HEIGHT / WORLD_WIDTH))
          const previous = lastCanvasSizeRef.current
          if (previous.width === width && previous.height === height) return
          lastCanvasSizeRef.current = { width, height }
          game.scale.resize(width * density, height * density)
        })
      }
      resizeGame()
      if(typeof ResizeObserver!=='undefined'){resizeObserver = new ResizeObserver(resizeGame);resizeObserver.observe(containerRef.current)}
      else {window.addEventListener('resize',resizeGame);removeResizeFallback=()=>window.removeEventListener('resize',resizeGame)}

      syncPauseState = () => {
        if (!game) return
        // Phaser listens on the whole window: asleep or not, a tap on whatever covers the island would reach it too
        if (game.input) game.input.enabled = !pausedRef.current
        const shouldPause = document.hidden || !visibleRef.current || pausedRef.current || scrollingRef.current
        if (containerRef.current) containerRef.current.dataset.running = String(!shouldPause)
        if (shouldPause) {
          game.loop.sleep()
        } else {
          game.loop.wake()
          resizeGame()
        }
      }
      syncPauseStateRef.current = syncPauseState
      // Deferred rather than called synchronously here: if Decorate mode (or an already-hidden
      // tab) makes this pause on mount, Phaser's own boot sequence hasn't necessarily run its
      // first render/clear-to-backgroundColor yet -- game.loop.sleep() before that point freezes
      // the canvas in its raw, unpainted state (solid black) instead of the intended frozen frame.
      // Two rAF ticks are enough for Phaser's internal loop (itself rAF-driven) to have painted at
      // least once, regardless of whether the rest of the scene's assets have finished loading.
      window.requestAnimationFrame(() => window.requestAnimationFrame(() => { if (!disposed) syncPauseState?.() }))
      if(typeof IntersectionObserver!=='undefined'){visibilityObserver = new IntersectionObserver(([entry]) => {
        visibleRef.current = entry?.isIntersecting ?? true
        syncPauseState?.()
      }, { rootMargin: '120px', threshold: 0.01 })
      visibilityObserver.observe(containerRef.current)}
      document.addEventListener('visibilitychange', syncPauseState)
      // While the page scrolls, the island holds still (scrolling stays smooth on an older iPad), and
      // picks up again a moment after the scroll stops.
      onScroll=()=>{if(!scrollingRef.current){scrollingRef.current=true;syncPauseState?.()}window.clearTimeout(scrollTimer);scrollTimer=window.setTimeout(()=>{scrollingRef.current=false;syncPauseState?.()},180)}
      window.addEventListener('scroll',onScroll,{passive:true,capture:true})
      // Slow here (under 40 fps after a few seconds on screen): 30 fps from now on, and remembered.
      slowCheck=window.setTimeout(()=>{if(game&&!isLiteDevice()&&visibleRef.current&&!document.hidden&&!pausedRef.current&&(game.loop.actualFps||60)<40){game.loop.setFPSLimit?.(30);markLiteDevice()}},7000)

      // Idle: nobody has touched anything for 30 seconds, so the island breathes at 30 fps (it looks the
      // same at rest and saves battery); a tap, key or scroll brings full speed back at once.
      let lastActive = performance.now(), idle = false
      onActive = () => { lastActive = performance.now(); if (idle && game && !isLiteDevice()) { idle = false; game.loop.setFPSLimit?.(0) } }
      for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) window.addEventListener(type, onActive, { passive: true, capture: true })
      idleTimer = window.setInterval(() => { if (!idle && game && !isLiteDevice() && performance.now() - lastActive > 30_000) { idle = true; game.loop.setFPSLimit?.(30) } }, 5000)

      fpsTimer = window.setInterval(() => {
        if (game && debugEnabledRef.current && visibleRef.current && !document.hidden) {
          setDebugFps(Math.round(game.loop.actualFps || 0))
        }
      }, 750)

      if (disposed) {
        if (syncPauseState) document.removeEventListener('visibilitychange', syncPauseState)
        game.events.off<SanctuaryState>(SANCTUARY_EVENTS.state, handleState)
        game.events.off<EvolutionMilestonePayload>(SANCTUARY_EVENTS.evolution, handleEvolutionMilestone)
        game.events.off<KonoInteractionPayload>(SANCTUARY_EVENTS.interaction, handleKonoInteraction)
        detachEvents();destroyGame(game)
      }
    }

    void boot().catch(()=>{if(!disposed)setLoadStatus({status:'error',boot:true})})

    return () => {
      disposed = true
      resizeObserver?.disconnect()
      removeResizeFallback()
      visibilityObserver?.disconnect()
      if (onScroll) window.removeEventListener('scroll', onScroll, { capture: true })
      window.clearTimeout(scrollTimer); window.clearTimeout(slowCheck); window.clearInterval(idleTimer)
      if (onActive) for (const type of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) window.removeEventListener(type, onActive, { capture: true })
      if (syncPauseState) document.removeEventListener('visibilitychange', syncPauseState)
      if (fpsTimer) window.clearInterval(fpsTimer)
      if (evolutionNoticeTimerRef.current) window.clearTimeout(evolutionNoticeTimerRef.current)
      if (interactionNoticeTimerRef.current) window.clearTimeout(interactionNoticeTimerRef.current)
      if (resizeFrame) window.cancelAnimationFrame(resizeFrame)
      const currentGame = gameRef.current
      if (currentGame) {
        gameRef.current = null
        detachEvents();destroyGame(currentGame)
      }
    }
  }, [attempt])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryPhase', phase)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.phase, phase)
  }, [phase])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryWeather', weather)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.weather, weather)
  }, [weather])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryReducedMotion', reducedMotion)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.motion, reducedMotion)
  }, [reducedMotion])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryProgress', progress)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.progress, progress)
  }, [progress])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryDecorations', decorations)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.decor, decorations)
  }, [decorations])

  useEffect(() => {
    if (celebrateSignal == null) return
    gameRef.current?.events.emit(SANCTUARY_EVENTS.celebrate, celebrateSignal)
  }, [celebrateSignal])

  useEffect(() => {
    gameRef.current?.events.emit(SANCTUARY_EVENTS.focusCompanion, Boolean(focusCompanionActive))
  }, [focusCompanionActive])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryNeed', konoNeed)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.need, konoNeed)
  }, [konoNeed])

  const moodKey = konoMood ? [konoMood.full, konoMood.rested, konoMood.happy, konoMood.asleep, konoMood.clean].join() : ''
  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryMood', konoMood)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.mood, konoMood)
  }, [moodKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const sayAt = say?.at ?? 0, sayText = say?.text ?? ''
  useEffect(() => {
    if (!sayAt || !sayText) return
    gameRef.current?.events.emit(SANCTUARY_EVENTS.say, { text: sayText })
  }, [sayAt, sayText])

  const dropsKey = drops.join('|')
  useEffect(() => {
    const list = dropsKey ? dropsKey.split('|') : []
    gameRef.current?.registry.set('sanctuaryDrops', list)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.drops, list)
  }, [dropsKey])

  useEffect(() => {
    if (!feedSignal) return
    gameRef.current?.events.emit(SANCTUARY_EVENTS.feed, feedSignal)
  }, [feedSignal])

  // A decoration just placed: KONO wanders over to have a look (not on the first load).
  const seenDecor = useRef<Set<string> | null>(null)
  const decorKey = (decorations ?? []).map(p => p.id).join()
  useEffect(() => {
    const list = decorations ?? []
    if (seenDecor.current === null) { seenDecor.current = new Set(list.map(p => p.id)); return }
    const fresh = list.filter(p => !seenDecor.current!.has(p.id))
    seenDecor.current = new Set(list.map(p => p.id))
    const newest = fresh[fresh.length - 1]
    if (newest) gameRef.current?.events.emit(SANCTUARY_EVENTS.goSee, { x: newest.x, y: Math.min(0.95, newest.y + 0.04), icon: '✨' })
  }, [decorKey]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryOutfit', outfit)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.outfit, outfit)
  }, [outfit])

  useEffect(() => {
    if (enterHome) gameRef.current?.events.emit(SANCTUARY_EVENTS.enterHome, { x: enterHome.x, y: enterHome.y })
  }, [enterHome])

  useEffect(() => {
    if (leaveHome) gameRef.current?.events.emit(SANCTUARY_EVENTS.leaveHome, null)
  }, [leaveHome])

  useEffect(() => {
    if (activitySignal) gameRef.current?.events.emit(SANCTUARY_EVENTS.activity, { id: activitySignal.id })
  }, [activitySignal])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryPetpet', petpet)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.petpet, petpet)
  }, [petpet])

  useEffect(() => {
    gameRef.current?.registry.set('sanctuaryPaint', paint)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.paint, paint)
  }, [paint])

  const updateDebugTime = (minutes: number) => {
    setDebugMinutes(minutes)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.debugTime, minutes)
  }

  const clearDebugTime = () => gameRef.current?.events.emit(SANCTUARY_EVENTS.debugTime, null)

  const updateDebugWeather = (nextWeather: SanctuaryWeather) => {
    setWeatherOverride({base:weather,value:nextWeather})
    gameRef.current?.events.emit(SANCTUARY_EVENTS.weather, nextWeather)
  }

  const updateWeatherTuning = (patch: Partial<WeatherTuning>) => {
    const next = { ...debugWeatherTuning, ...patch }
    setDebugWeatherTuning(next)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.weatherTuning, next)
  }

  const updateDebugQuality = (quality: SanctuaryQuality) => {
    setDebugQuality(quality)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.quality, quality)
  }

  const updateDebugDensity = (density: number) => {
    setDebugDensity(density)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.density, density)
  }

  const updateFluidSpeed = (speed: number) => {
    setDebugFluidSpeed(speed)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.fluidSpeed, speed)
  }

  const updateFluidEnabled = (enabled: boolean) => {
    setDebugFluidEnabled(enabled)
    gameRef.current?.events.emit(SANCTUARY_EVENTS.fluidEnabled, enabled)
  }

  return <article className="sanctuary-card" aria-label="KONO Living Sanctuary">
    <div ref={containerRef} className={'sanctuary-viewport'+(loadStatus.status==='ready'?' is-ready':'')} role="img" aria-label={`${state.phaseLabel} sanctuary, ${state.weatherLabel.toLowerCase()} weather`} style={{backgroundImage:`url(${posterSrc})`}} />
    {loadStatus.status!=='ready'&&<div className="sanctuary-load-status" role="status">{loadStatus.status==='error'?'Some Sanctuary artwork could not load. Your plan is safe.':`Opening ${loadStatus.phase??'your'} Sanctuary…`}{loadStatus.status==='error'&&<button onClick={()=>{setLoadStatus({status:'loading'});if(loadStatus.boot)setAttempt(a=>a+1);else gameRef.current?.events.emit(SANCTUARY_EVENTS.retry,null)}}>Retry artwork</button>}</div>}
    {evolutionNotice && <div className={`sanctuary-evolution-toast feature-${evolutionNotice.feature}`} role="status" aria-live="polite"><span>Sanctuary evolved</span><strong>{evolutionNotice.featureLabel}</strong><em>Stage {evolutionNotice.nextStage} · {evolutionNotice.stageName}</em></div>}
    {interactionNotice && <div className="sanctuary-interaction-toast" role="status" aria-live="polite"><span>KONO</span><strong>{interactionNotice.action.title}</strong><em>{interactionNotice.action.hint}</em></div>}
    <div className="sanctuary-world-status" aria-live="polite">
      <i aria-hidden="true" />
      <span>{state.mode === 'auto' ? 'Live world' : 'Preview'}</span>
      <b>{state.phaseLabel}</b>
      <em>{state.weatherLabel}</em>
    </div>
    {debugEnabled && <aside className="sanctuary-debug-panel">
      <header>
        <strong>World debug</strong>
        <span>{APP_VERSION} · {debugFps || '—'} FPS</span>
        <button type="button" className="debug-close" aria-label="Close world debug panel" onClick={() => setDebugEnabled(false)}>×</button>
      </header>
      <label>Time <b>{formatDebugTime(debugMinutes)}</b><input type="range" min="0" max="1439" step="5" value={debugMinutes} onChange={(event) => updateDebugTime(Number(event.target.value))} /></label>
      <div className="debug-readout"><span>{state.phaseLabel} → {state.nextPhaseLabel}</span><b>{Math.round(state.transition * 100)}%</b></div>
      <div className="debug-readout"><span>Ambient light</span><b>{Math.round(state.ambientLight * 100)}%</b></div>
      <div className="debug-readout"><span>Lanterns</span><b>{Math.round(state.lanternStrength * 100)}%</b></div>
      <div className="debug-readout"><span>Stars</span><b>{Math.round(state.starVisibility * 100)}%</b></div>
      <div className="debug-readout"><span>Haze</span><b>{Math.round(state.haze * 100)}%</b></div>
      <div className="debug-readout"><span>Evolution stage</span><b>{progress.unlockedStage} · ready {progress.readyStage}</b></div>
      <div className="debug-readout"><span>Task credits</span><b>{progress.totalCredits}{progress.nextStageAt===null?' · max':` / ${progress.nextStageAt}`}</b></div>
      <div className="debug-readout"><span>Pond · science credits</span><b>{progress.featureStages.pond ?? 0} · {progress.creditsBySubjectKey?.science ?? 0}{progress.nextFeatureAt?.pond===null?' · max':` / ${progress.nextFeatureAt?.pond ?? 1}`}</b></div>
      <div className="debug-readout"><span>Home evolution</span><b>Stage {progress.featureStages.home ?? 0}</b></div>
      <div className="debug-readout"><span>Lanterns · productive days</span><b>{progress.featureStages.lanterns ?? 0} · {Object.keys(progress.completionDates).length}{progress.nextFeatureAt?.lanterns===null?' · max':` / ${progress.nextFeatureAt?.lanterns ?? 1}`}</b></div>
      <div className="debug-readout"><span>Garden · task credits</span><b>{progress.featureStages.garden ?? 0} · {progress.totalCredits}{progress.nextFeatureAt?.garden===null?' · max':` / ${progress.nextFeatureAt?.garden ?? 4}`}</b></div>
      <div className="debug-readout"><span>Critter habitat</span><b>Garden {progress.featureStages.garden ?? 0} · Pond {progress.featureStages.pond ?? 0}</b></div>
      <button type="button" onClick={clearDebugTime}>Use real time · {formatDebugTime(state.simulationMinutes)}</button>
      <label>Weather<select value={debugWeather} onChange={(event) => updateDebugWeather(event.target.value as SanctuaryWeather)}><option value="clear">Clear</option><option value="cloudy">Cloudy</option><option value="rain">Rain</option><option value="wind">Breezy</option><option value="snow">Snow</option></select></label>
      <div className="debug-readout"><span>Weather transition</span><b>{Math.round(state.weatherTransition * 100)}%</b></div>
      <div className="debug-readout"><span>Clouds · Wind</span><b>{Math.round(state.cloudCover * 100)}% · {Math.round(state.windStrength * 100)}%</b></div>
      <div className="debug-readout"><span>Precipitation · Water</span><b>{Math.round(state.precipitation * 100)}% · {Math.round(state.waterEnergy * 100)}%</b></div>
      <details className="debug-weather-details">
        <summary>Weather simulation</summary>
        <div className="debug-weather-grid">
          <label>Transition speed <b>{debugWeatherTuning.transitionSpeed.toFixed(2)}×</b><input type="range" min="0.25" max="4" step="0.25" value={debugWeatherTuning.transitionSpeed} onChange={(event) => updateWeatherTuning({ transitionSpeed: Number(event.target.value) })} /></label>
          <label className="debug-toggle"><span>Instant state</span><input type="checkbox" checked={debugWeatherTuning.instant} onChange={(event) => updateWeatherTuning({ instant: event.target.checked })} /></label>
          <label>Cloud target<select value={debugWeatherTuning.cloudTarget ?? 'auto'} onChange={(event) => updateWeatherTuning({ cloudTarget: event.target.value === 'auto' ? null : Number(event.target.value) })}><option value="auto">Auto</option><option value="0">0%</option><option value="0.25">25%</option><option value="0.5">50%</option><option value="0.75">75%</option><option value="1">100%</option></select></label>
          <label>Wind target<select value={debugWeatherTuning.windTarget ?? 'auto'} onChange={(event) => updateWeatherTuning({ windTarget: event.target.value === 'auto' ? null : Number(event.target.value) })}><option value="auto">Auto</option><option value="0">Calm</option><option value="0.25">25%</option><option value="0.5">50%</option><option value="0.75">75%</option><option value="1">100%</option></select></label>
          <label>Rain / snow<select value={debugWeatherTuning.intensityTarget ?? 'auto'} onChange={(event) => updateWeatherTuning({ intensityTarget: event.target.value === 'auto' ? null : Number(event.target.value) })}><option value="auto">Auto</option><option value="0.25">25%</option><option value="0.5">50%</option><option value="0.75">75%</option><option value="1">100%</option></select></label>
          <label>Water response <b>{debugWeatherTuning.waterResponse.toFixed(2)}×</b><input type="range" min="0.5" max="2" step="0.25" value={debugWeatherTuning.waterResponse} onChange={(event) => updateWeatherTuning({ waterResponse: Number(event.target.value) })} /></label>
        </div>
      </details>
      <label>Quality<select value={debugQuality} onChange={(event) => updateDebugQuality(event.target.value as SanctuaryQuality)}><option value="auto">Auto</option><option value="high">High</option><option value="balanced">Balanced</option><option value="low">Low</option></select></label>
      <label>Weather + ambience <b>{debugDensity.toFixed(1)}×</b><input type="range" min="0.25" max="2" step="0.25" value={debugDensity} onChange={(event) => updateDebugDensity(Number(event.target.value))} /></label>
      <label>Fluid speed <b>{debugFluidSpeed.toFixed(2)}×</b><input type="range" min="0.25" max="2.5" step="0.25" value={debugFluidSpeed} onChange={(event) => updateFluidSpeed(Number(event.target.value))} /></label>
      <label className="debug-toggle"><span>Production fluid layers</span><input type="checkbox" checked={debugFluidEnabled} onChange={(event) => updateFluidEnabled(event.target.checked)} /></label>
      <small>Press F8 to show or hide this panel.</small>
    </aside>}
  </article>
}
