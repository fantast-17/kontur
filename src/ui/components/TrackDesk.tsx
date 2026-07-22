import { THREAT_LABELS } from '../../domain/constants'
import type { GameState, PlayerTrackIntent } from '../../domain/types'
import { routeHint, trackEta } from '../map/trajectoryView'

type Props = {
  state: GameState
  onSetIntent: (trackId: string, intent: PlayerTrackIntent, layerId?: string) => void
}

export function TrackDesk({ state, onSetIntent }: Props) {
  const sorted = [...state.tracks].sort((a, b) => b.priority - a.priority)
  const usableLayers = state.layers.filter((l) => l.maxUnits > 0)

  return (
    <div className="panel track-desk">
      <header className="panel-head">
        <h2>Треки</h2>
        <span className="muted">{sorted.length}</span>
      </header>
      {sorted.length === 0 ? (
        <p className="empty">Треков нет — исполните ход или дождитесь волны.</p>
      ) : (
        <ul className="track-list track-list-wide">
          {sorted.map((t) => {
            const layer = state.layers.find((l) => l.id === t.assignedLayerId)
            const node = state.map.nodes.find((n) => n.id === t.currentNodeId)
            const selectValue =
              t.playerIntent === 'skip'
                ? 'skip'
                : t.playerIntent === 'force_layer' && t.playerLayerId
                  ? t.playerLayerId
                  : 'auto'

            return (
              <li key={t.id} className="track-card">
                <div className="track-top">
                  <strong>{t.id.replace('trk_', 'T-')}</strong>
                  <span
                    className={`pill conf-${t.confidence > 70 ? 'hi' : t.confidence > 40 ? 'mid' : 'lo'}`}
                  >
                    {Math.round(t.confidence)}%
                  </span>
                </div>
                <div className="track-meta">
                  {t.classHypothesis === 'unknown'
                    ? 'класс неизвестен'
                    : THREAT_LABELS[t.classHypothesis]}{' '}
                  · {node?.label ?? t.currentNodeId} · приор. {Math.round(t.priority)}
                </div>
                <div className="track-meta track-route">
                  {t.classHypothesis === 'decoy'
                    ? 'маршрут не тратить — ложная'
                    : `ETA ~${trackEta(t)} · ${routeHint(state, t)}`}
                </div>
                <div className="track-meta">Назначено: {layer?.name ?? '—'}</div>
                <label className="track-intent">
                  <select
                    value={selectValue}
                    onChange={(e) => {
                      const v = e.target.value
                      if (v === 'auto') onSetIntent(t.id, 'auto')
                      else if (v === 'skip') onSetIntent(t.id, 'skip')
                      else onSetIntent(t.id, 'force_layer', v)
                    }}
                  >
                    <option value="auto">
                      {state.controlMode === 'manual' ? 'Не назначено' : 'По правилам'}
                    </option>
                    <option value="skip">Не бить</option>
                    {usableLayers.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </select>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
