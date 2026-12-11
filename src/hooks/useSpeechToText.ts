import { useCallback, useRef, useState } from 'react'
import { callNative, hasNativeSpeech, isNativeApp, nativeListenOnce } from '../native'

type SpeechResultEvent = { results: ArrayLike<ArrayLike<{ transcript?: string }>> }
type SpeechErrorEvent = { error?: string }
type SpeechRecognitionLike = {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechResultEvent) => void) | null
  onerror: ((event: SpeechErrorEvent) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type SpeechRecognitionCtor = new () => SpeechRecognitionLike

const getRecognitionCtor = (): SpeechRecognitionCtor | undefined => {
  if (typeof window === 'undefined') return undefined
  const w = window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
}

/** In KONO's phone apps the phone's own speech recognition is used (src/native): the iPhone app's web view
 * offers the browser's but it never works there. */
export const speechToTextSupported = () => hasNativeSpeech() || (!isNativeApp() && !!getRecognitionCtor())

/** Browsers stop listening on silence; there is no result stream to poll. */
export function useSpeechToText(onText: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const toggle = useCallback(() => {
    if (hasNativeSpeech()) {
      if (listening) { void callNative('SpeechRecognition', 'stop'); setListening(false); return }
      setError(''); setListening(true)
      void nativeListenOnce(typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US').then(text => {
        if (text) onText(text.trim()); else if (text === '') setError('KONO didn’t catch that. Allow the microphone and speech recognition for KONO in Settings, then try again.')
      }).finally(() => setListening(false))
      return
    }
    if (listening) { recognitionRef.current?.stop(); return }
    const Recognition = getRecognitionCtor()
    if (!Recognition) { setError('Voice input is not supported in this browser.'); return }
    const recognition = new Recognition()
    recognition.lang = typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = event => {
      const text = Array.from(event.results).map(result => result[0]?.transcript ?? '').join(' ').trim()
      if (text) onText(text)
    }
    recognition.onerror = event => setError(event?.error === 'not-allowed' ? 'Microphone access was blocked. Check your browser permissions.' : 'Could not capture audio. Try again.')
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    setError('')
    setListening(true)
    recognition.start()
  }, [listening, onText])
  return { listening, error, toggle, supported: speechToTextSupported() }
}
