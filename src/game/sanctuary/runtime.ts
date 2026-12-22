import type { PhaseMode, SanctuaryQuality, SanctuaryRuntimeSettings, SanctuaryWeather } from './types'

export const SANCTUARY_EVENTS = {
  load: 'sanctuary:load-status',
  retry: 'sanctuary:load-retry',
  action: 'sanctuary:request-action',
  phase: 'sanctuary:set-phase',
  weather: 'sanctuary:set-weather',
  weatherTuning: 'sanctuary:set-weather-tuning',
  motion: 'sanctuary:set-motion',
  density: 'sanctuary:set-density',
  debugTime: 'sanctuary:set-debug-time',
  quality: 'sanctuary:set-quality',
  fluidSpeed: 'sanctuary:set-fluid-speed',
  fluidEnabled: 'sanctuary:set-fluid-enabled',
  progress: 'sanctuary:set-progress',
  decor: 'sanctuary:set-decor',
  evolution: 'sanctuary:evolution-milestone',
  interaction: 'sanctuary:kono-interaction',
  celebrate: 'sanctuary:kono-celebrate',
  focusCompanion: 'sanctuary:kono-focus-companion',
  petted: 'sanctuary:kono-petted',
  need: 'sanctuary:kono-need',
  feed: 'sanctuary:kono-feed',
  drops: 'sanctuary:kono-drops',
  dropTap: 'sanctuary:kono-drop-tap',
  say: 'sanctuary:kono-say',
  mood: 'sanctuary:kono-mood',
  outfit: 'sanctuary:kono-outfit',
  paint: 'sanctuary:kono-paint',
  petpet: 'sanctuary:kono-petpet',
  activity: 'sanctuary:kono-activity',
  activityDone: 'sanctuary:kono-activity-done',
  enterHome: 'sanctuary:kono-enter-home',
  konoInside: 'sanctuary:kono-inside',
  leaveHome: 'sanctuary:kono-leave-home',
  visitor: 'sanctuary:visitor',
  goSee: 'sanctuary:kono-go-see',
  state: 'sanctuary:state',
} as const

export const DEFAULT_SANCTUARY_SETTINGS: SanctuaryRuntimeSettings = {
  phaseMode: 'auto',
  weather: 'clear',
  reducedMotion: false,
  ambientDensity: 1,
  debugMinutes: null,
  quality: 'auto',
}

export const isPhaseMode = (value: unknown): value is PhaseMode =>
  value === 'auto' || value === 'morning' || value === 'afternoon' || value === 'evening' || value === 'night'

export const isSanctuaryWeather = (value: unknown): value is SanctuaryWeather =>
  value === 'clear' || value === 'cloudy' || value === 'rain' || value === 'wind' || value === 'snow'

export const isSanctuaryQuality = (value: unknown): value is SanctuaryQuality =>
  value === 'auto' || value === 'high' || value === 'balanced' || value === 'low'
