import type { AppData } from '../store/model'
import { buildAssetSrc, buildItemStyle, isHomeAsset, resolvePlacements, signTextStyle, snowfallStyle } from '../game/data/buildAssets'
import { useResolvedDayPhase } from '../hooks/useResolvedDayPhase'
import type { PhaseMode } from '../game/sanctuary/types'
import { Suspense, lazy, useEffect, useMemo, useState } from 'react'
import { hear, taps, tell } from '../game/islandBus'
import './sanctuary-build.css'

// The ?debug=1 readout loads only when asked for.
const DecorateDebugHUD = lazy(() => import('./DecorateDebugHUD'))
const debugOn = (() => { try { return new URLSearchParams(location.search).get('debug') === '1' } catch { return false } })()
const DebugHUD = () => debugOn ? <Suspense fallback={null}><DecorateDebugHUD mode="view" /></Suspense> : null

/**
 * What's placed in Decorate (roads, lights, signs, …) once you leave Decorate. The game draws it, so KONO and
 * friends can walk in front of a house or behind it (game/systems/DecorSystem); this tells the game what to
 * draw, and shows its own copy on top until the game has, or if a picture there didn't load.
 */
/** Houses can be tapped (onHome): KONO goes into its home. `home` is the house KONO lives in. */
export default function SanctuaryDecorLayer({ data, phase, home, onHome }: { data: AppData; phase: PhaseMode; home?: string | null; onHome?: (placementId: string, el: HTMLElement) => void }) {
  const profileId = data.activeProfileId
  const resolvedPhase = useResolvedDayPhase(phase)
  const placements = useMemo(() => data.sanctuaryDecor[profileId]?.placements ?? [], [data.sanctuaryDecor, profileId])
  const key = useMemo(() => resolvedPhase + JSON.stringify(placements), [placements, resolvedPhase]), [drawn, setDrawn] = useState('')
  useEffect(() => hear('decorDrawn', setDrawn), [])
  // Only a real change is worth drawing again (the plan is a new object after every save).
  useEffect(() => { tell('decor', { key, phase: resolvedPhase, placements }) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps -- the key says it all
  useEffect(() => () => tell('decor', null), [])
  if (!placements.length) return <DebugHUD />
  return <>
    <div className={'build-hotspot-layer is-view' + (drawn === key ? ' is-drawn' : '')} aria-hidden="true">
      {resolvePlacements(placements).map(({ placement: p, asset }) => {
        const signStyle = asset.signArea && p.text ? signTextStyle(asset, p) : null
        return <div key={p.id} className="build-item is-static" style={buildItemStyle(asset, p)}>
          <img src={buildAssetSrc(asset, resolvedPhase)} alt="" />
          {asset.snowfall && <span className="build-snowfall" aria-hidden="true" style={snowfallStyle(asset)!} />}
          {signStyle && <span className="build-sign-text" style={signStyle}>{p.text}</span>}
        </div>
      })}
    </div>
    {onHome && <div className="build-home-layer">
      {resolvePlacements(placements).filter(({ asset }) => isHomeAsset(asset)).map(({ placement: p, asset }) => <div role="button" tabIndex={0} key={p.id} className={'build-home-door' + (p.id === home ? ' is-kono-home' : '')} style={{ ...buildItemStyle(asset, p), aspectRatio: asset.width + '/' + asset.height }} aria-label={p.id === home ? 'Go into KONO’s house' : 'The ' + asset.label.toLowerCase() + ': go in'} onClick={e => {
        // Someone in front of the house was tapped, not the house.
        const island = e.currentTarget.parentElement!.getBoundingClientRect()
        if (e.detail && taps.at?.((e.clientX - island.left) / island.width, (e.clientY - island.top) / island.height)) return
        onHome(p.id, e.currentTarget)
      }} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onHome(p.id, e.currentTarget) } }} />)}
    </div>}
    <DebugHUD />
  </>
}
