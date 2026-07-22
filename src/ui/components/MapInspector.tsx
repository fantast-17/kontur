import { THREAT_LABELS, LAYER_LABELS } from '../../domain/constants'
import { getLayerRule, siteRoleLabel } from '../../data/deployment/rules'
import { objectLossState } from '../../domain/objectStatus'
import type { GameState, LayerCategory, PlayerTrackIntent } from '../../domain/types'
import type { MapSelection } from './OperationsMap'
import { LAYER_FORCE_NOTES, SENSOR_FORCE_NOTE } from '../../data/deployment/forcePackage'
import { inboundToObject, routeHint, trackEta } from '../map/trajectoryView'

type Props = {
  state: GameState
  selection: MapSelection
  onClose: () => void
  onSetIntent: (trackId: string, intent: PlayerTrackIntent, layerId?: string) => void
  deployMode?: boolean
}

function edgePressure(
  state: GameState,
  from: string,
  to: string,
): { tracks: number; coverage: number } {
  const onEdge = state.tracks.filter((t) => {
    const path = t.predictedPath
    for (let i = 0; i < path.length - 1; i++) {
      if (
        (path[i] === from && path[i + 1] === to) ||
        (path[i] === to && path[i + 1] === from)
      ) {
        return true
      }
    }
    return t.currentNodeId === from || t.currentNodeId === to
  }).length

  const edge = state.map.edges.find(
    (e) => (e.from === from && e.to === to) || (e.from === to && e.to === from),
  )
  const coverage = edge
    ? (edge.radarMod + edge.visibilityMod + edge.acousticMod + edge.irMod) / 4
    : 0.7

  return { tracks: onEdge, coverage }
}

export function MapInspector({ state, selection, onClose, onSetIntent, deployMode }: Props) {
  if (!selection) return null

  const usableLayers = state.layers.filter((l) => l.maxUnits > 0)

  if (selection.kind === 'track') {
    const t = state.tracks.find((x) => x.id === selection.id)
    if (!t) return null
    const node = state.map.nodes.find((n) => n.id === t.currentNodeId)
    const layer = state.layers.find((l) => l.id === t.assignedLayerId)
    const eta = trackEta(t)
    const selectValue =
      t.playerIntent === 'skip'
        ? 'skip'
        : t.playerIntent === 'force_layer' && t.playerLayerId
          ? t.playerLayerId
          : 'auto'

    return (
      <aside className="map-inspector" aria-label="Карточка трека">
        <header className="map-inspector-head">
          <div>
            <span className="muted">Трек</span>
            <strong>{t.id.replace('trk_', 'T-')}</strong>
          </div>
          <button type="button" className="linkish" onClick={onClose}>
            закрыть
          </button>
        </header>
        <p className="map-inspector-lead">
          {t.classHypothesis === 'unknown' ? 'класс неизвестен' : THREAT_LABELS[t.classHypothesis]} ·{' '}
          уверенность {Math.round(t.confidence)}%
        </p>
        <ul className="map-inspector-facts">
          <li>Узел: {node?.label ?? t.currentNodeId}</li>
          <li>ETA ~{eta} ход.</li>
          <li>Маршрут: {routeHint(state, t)}</li>
          <li>Приоритет: {Math.round(t.priority)}</li>
          <li>Назначено: {layer?.name ?? '—'}</li>
        </ul>
        <label className="track-intent">
          <span className="muted">Намерение</span>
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
      </aside>
    )
  }

  if (selection.kind === 'object') {
    const o = state.objects.find((x) => x.id === selection.id)
    if (!o) return null
    const loss = objectLossState(o.damageState)
    const ground = state.consequences.filter((c) => c.objectId === o.id)
    const node = state.map.nodes.find((n) => n.id === o.nodeId)
    const inbound = inboundToObject(state, o.nodeId)
    const nearest = inbound[0]

    return (
      <aside className="map-inspector" aria-label="Карточка объекта">
        <header className="map-inspector-head">
          <div>
            <span className="muted">Объект</span>
            <strong>{o.name}</strong>
          </div>
          <button type="button" className="linkish" onClick={onClose}>
            закрыть
          </button>
        </header>
        <p className="map-inspector-lead">
          <span className={`loss-badge loss-${loss.id}`}>{loss.short}</span> {loss.label}
        </p>
        <ul className="map-inspector-facts">
          <li>Узел: {node?.label ?? o.nodeId}</li>
          <li>Критичность: {Math.round(o.criticality)}</li>
          <li>Повреждение: {Math.round(o.damageState)}%</li>
          <li>
            {inbound.length === 0
              ? 'Входящих треков нет'
              : `На подходе: ${inbound.length} · ближайший ETA ~${nearest!.eta} (${nearest!.track.id.replace('trk_', 'T-')})`}
          </li>
          <li>{loss.meaning}</li>
          {ground.length > 0 && <li>На земле: {ground.map((g) => g.kind).join(', ')}</li>}
        </ul>
      </aside>
    )
  }

  if (selection.kind === 'corridor') {
    const edge = state.map.edges.find((e) => e.id === selection.id)
    if (!edge) return null
    const a = state.map.nodes.find((n) => n.id === edge.from)
    const b = state.map.nodes.find((n) => n.id === edge.to)
    const { tracks, coverage } = edgePressure(state, edge.from, edge.to)

    return (
      <aside className="map-inspector" aria-label="Карточка коридора">
        <header className="map-inspector-head">
          <div>
            <span className="muted">Коридор</span>
            <strong>
              {a?.label ?? edge.from} → {b?.label ?? edge.to}
            </strong>
          </div>
          <button type="button" className="linkish" onClick={onClose}>
            закрыть
          </button>
        </header>
        <ul className="map-inspector-facts">
          <li>Треков на маршруте: {tracks}</li>
          <li>Покрытие сенсоров: {Math.round(coverage * 100)}%</li>
          <li>Давление потока: {edge.threatFlowWeight.toFixed(1)}</li>
          <li>{coverage < 0.82 ? 'Слабое покрытие — риск «дыры»' : 'Покрытие приемлемое'}</li>
        </ul>
      </aside>
    )
  }

  if (selection.kind === 'layer') {
    const layer = state.layers.find((l) => l.category === (selection.id as LayerCategory))
    if (!layer) return null
    const rule = getLayerRule(layer.category)
    const zones = layer.coverageNodes
      .map((id) => {
        const n = state.map.nodes.find((x) => x.id === id)
        return n ? `${siteRoleLabel(n.kind)} «${n.label}»` : id
      })
      .join('; ')

    return (
      <aside className="map-inspector" aria-label="Карточка эшелона">
        <header className="map-inspector-head">
          <div>
            <span className="muted">Эшелон</span>
            <strong>{LAYER_LABELS[layer.category]}</strong>
          </div>
          <button type="button" className="linkish" onClick={onClose}>
            закрыть
          </button>
        </header>
        <ul className="map-inspector-facts">
          <li>
            Готово: {layer.readyUnits}/{layer.maxUnits}
          </li>
          <li>{layer.maxUnits <= 0 ? 'Эшелон выключен доктриной/сценарием' : layer.name}</li>
          <li>
            Слоты зоны: {layer.coverageNodes.length}/{rule.maxSlots} ({rule.slotNoun})
          </li>
          <li>Зона: {zones || '—'}</li>
        </ul>
        {deployMode && layer.maxUnits > 0 && (
          <>
            <p className="map-inspector-deploy">{rule.hint}</p>
            <p className="map-inspector-why">{LAYER_FORCE_NOTES[layer.category].why}</p>
          </>
        )}
        {deployMode && layer.maxUnits <= 0 && (
          <p className="map-inspector-why">
            Этот эшелон не входит в сменный пакет зоны (условие сценария / доктрины).
          </p>
        )}
      </aside>
    )
  }

  if (selection.kind === 'sensor') {
    const s = state.sensors.find((x) => x.id === selection.id)
    if (!s) return null
    const node = state.map.nodes.find((n) => n.id === s.nodeId)

    return (
      <aside className="map-inspector" aria-label="Карточка сенсора">
        <header className="map-inspector-head">
          <div>
            <span className="muted">Сенсор</span>
            <strong>{s.type.toUpperCase()}</strong>
          </div>
          <button type="button" className="linkish" onClick={onClose}>
            закрыть
          </button>
        </header>
        <ul className="map-inspector-facts">
          <li>
            Стоит: {node ? `${siteRoleLabel(node.kind)} «${node.label}»` : s.nodeId}
          </li>
          <li>Дальность ~{s.rangeKm} км</li>
          <li>Надёжность {s.reliability}%</li>
          <li>{s.online ? 'Онлайн' : 'Оффлайн'}</li>
        </ul>
        {deployMode && (
          <>
            <p className="map-inspector-deploy">
              Кликните подход, коридор или объект, чтобы перенести пост. В сменном пакете — четыре
              расчёта, не больше.
            </p>
            <p className="map-inspector-why">{SENSOR_FORCE_NOTE.why}</p>
          </>
        )}
      </aside>
    )
  }

  return null
}
