/** Running inside KONO's iPhone or Android app (capacitor.config.ts)? The app's native layer adds
 * `window.Capacitor` to the page; on the web it isn't there and everything here does nothing. No
 * Capacitor code is bundled: plugins are reached through that object. */
type Plugin = Record<string, ((options?: unknown) => Promise<unknown>) | undefined>
type Capacitor = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: Record<string, Plugin | undefined> }
const capacitor = () => (globalThis as { Capacitor?: Capacitor }).Capacitor

export const isNativeApp = () => { try { return !!capacitor()?.isNativePlatform?.() } catch { return false } }
export const nativePlatform = () => isNativeApp() ? capacitor()?.getPlatform?.() ?? 'native' : 'web'

/** Calls a native plugin method; resolves to undefined (never throws) when it isn't there. */
export async function callNative<T = unknown>(plugin: string, method: string, options?: unknown): Promise<T | undefined> {
  if (!isNativeApp()) return undefined
  const fn = capacitor()?.Plugins?.[plugin]?.[method]
  if (typeof fn !== 'function') return undefined
  try { return await fn(options) as T } catch { return undefined }
}

/** The focus timer on the lock screen and Dynamic Island (iPhone Live Activity) while a session runs. */
export const nativeFocus = (session: { title: string; endsAt: number } | null) =>
  void callNative('KonoWidget', session ? 'startFocus' : 'endFocus', session ?? undefined)

/** A native listener (the Android back button, the app coming back to the front, speech results);
 * returns a function that removes it. Nothing on the web. */
export function onNative(plugin: string, event: string, listener: (data: Record<string, unknown>) => void): () => void {
  if (!isNativeApp()) return () => {}
  const add = capacitor()?.Plugins?.[plugin]?.addListener as unknown as ((event: string, fn: (data: Record<string, unknown>) => void) => Promise<{ remove: () => Promise<void> }> | { remove: () => Promise<void> }) | undefined
  if (typeof add !== 'function') return () => {}
  let handle: { remove: () => Promise<void> } | undefined, gone = false
  try { void Promise.resolve(add.call(capacitor()?.Plugins?.[plugin], event, listener)).then(h => { handle = h; if (gone) void h.remove() }).catch(() => {}) } catch { return () => {} }
  return () => { gone = true; void handle?.remove() }
}

/** The phone's own haptic engine (@capacitor/haptics): an iPhone app can't vibrate a web page, and
 * this feels better than a buzz on Android. True when the app handled it. */
export function nativeHaptic(kind: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection'): boolean {
  if (!isNativeApp() || typeof capacitor()?.Plugins?.Haptics?.impact !== 'function') return false
  if (kind === 'selection') void callNative('Haptics', 'selectionChanged')
  else if (kind === 'success' || kind === 'warning' || kind === 'error') void callNative('Haptics', 'notification', { type: kind.toUpperCase() })
  else void callNative('Haptics', 'impact', { style: kind.toUpperCase() })
  return true
}

/** Share text or a link: the phone's share sheet in the apps (@capacitor/share; Android's web view has no
 * navigator.share), the browser's where it has one. False when neither could (copy it instead). */
export async function shareText(share: { title?: string; text?: string; url?: string }): Promise<boolean> {
  if (isNativeApp() && typeof capacitor()?.Plugins?.Share?.share === 'function') { await callNative('Share', 'share', share); return true }
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') { try { await navigator.share(share) } catch { /* cancelled */ } return true }
  return false
}
export const canShareText = () => (isNativeApp() && typeof capacitor()?.Plugins?.Share?.share === 'function') || (typeof navigator !== 'undefined' && typeof navigator.share === 'function')

/** The status bar's text color follows KONO's light or dark look (@capacitor/status-bar). */
export const nativeStatusBar = (dark: boolean) => void callNative('StatusBar', 'setStyle', { style: dark ? 'DARK' : 'LIGHT' })

/** Speech to text in the apps (@capacitor-community/speech-recognition): the iPhone app's web view
 * can't use the browser's speech recognition. Resolves to what was said, or '' if nothing. */
export async function nativeListenOnce(language = 'en-US'): Promise<string | undefined> {
  if (!isNativeApp() || typeof capacitor()?.Plugins?.SpeechRecognition?.start !== 'function') return undefined
  const ok = await callNative<{ speechRecognition?: string }>('SpeechRecognition', 'requestPermissions')
  if (ok?.speechRecognition && ok.speechRecognition !== 'granted') return ''
  const result = await callNative<{ matches?: string[] }>('SpeechRecognition', 'start', { language, maxResults: 1, partialResults: false, popup: true })
  return result?.matches?.[0] ?? ''
}
export const hasNativeSpeech = () => isNativeApp() && typeof capacitor()?.Plugins?.SpeechRecognition?.start === 'function'
