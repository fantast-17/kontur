import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type WheelEvent as ReactWheelEvent } from 'react'
import { LAYER_LABELS } from '../../domain/constants'
import { objectLossState, type ObjectLossState } from '../../domain/objectStatus'
import type { GameState, LayerCategory, SensorType, Track } from '../../domain/types'
import {
  getLayerRule,
  isEligibleForLayer,
  isEligibleForSensor,
  siteRoleLabel,
} from '../../data/deployment/rules'
import { TerrainUnderlay } from './TerrainUnderlay'
import {
  canShowTargetHypothesis,
  displayPath,
  inboundToObject,
  trackEta,
} from '../map/trajectoryView'

export type MapViewMode = 'situation' | 'forces'

export type MapSelection =
  | { kind: 'track'; id: string }
  | { kind: 'object'; id: string }
  | { kind: 'corridor'; id: string }
  | { kind: 'layer'; id: LayerCategory }
  | { kind: 'sensor'; id: string }
  | null

type Props = {
  state: GameState
  mode: MapViewMode
  onModeChange: (mode: MapViewMode) => void
  selection: MapSelection
  onSelect: (sel: MapSelection) => void
  /** Pre-combat: move sensors / retarget echelon coverage */
  deployMode?: boolean
  onDeployNode?: (nodeId: string) => void
}

const BELT: { category: LayerCategory; color: string; label: string; scale: number }[] = [
  { category: 'long', color: '#3d8f7a', label: 'Дальний', scale: 2.15 },
  { category: 'medium', color: '#7a9e45', label: 'Средний', scale: 1.55 },
  { category: 'close', color: '#c4a035', label: 'Ближний', scale: 1.05 },
  { category: 'last_chance', color: '#c45c4a', label: 'Посл. шанс', scale: 0.62 },
]

/** Defense core = centroid of protected objects (falls back to inner) */
function defenseCore(state: GameState): { x: number; y: number; baseR: number } {
  const objs = state.map.nodes.filter((n) => n.kind === 'object')
  if (objs.length === 0) {
    const inner = state.map.nodes.find((n) => n.id === 'n_inner')
    return { x: inner?.x ?? 200, y: inner?.y ?? 200, baseR: 55 }
  }
  const x = objs.reduce((s, n) => s + n.x, 0) / objs.length
  const y = objs.reduce((s, n) => s + n.y, 0) / objs.length
  const baseR = Math.max(
    48,
    ...objs.map((n) => Math.hypot(n.x - x, n.y - y)),
  )
  return { x, y, baseR }
}

const SENSOR_GLYPH: Record<SensorType, string> = {
  radar: 'РЛС',
  optical: 'ОПТ',
  acoustic: 'АК',
  ir: 'ИК',
  rf: 'РЭБ',
}

function shortClass(track: Track): string {
  switch (track.classHypothesis) {
    case 'unknown':
      return '?'
    case 'slow_low':
      return 'медл.'
    case 'fast_low':
      return 'быстр.'
    case 'small_quiet':
      return 'тихая'
    case 'decoy':
      return 'ложн.'
    case 'swarm_unit':
      return 'рой'
    default:
      return '?'
  }
}

function etaTurns(track: Track): number {
  return trackEta(track)
}

function PredictedTrajectories({
  state,
  mode,
  selection,
}: {
  state: GameState
  mode: MapViewMode
  selection: MapSelection
}) {
  if (mode !== 'situation') return null

  const sorted = [...state.tracks].sort((a, b) => a.priority - b.priority)

  return (
    <g className="map-trajectories" pointerEvents="none">
      {sorted.map((t) => {
        if (t.classHypothesis === 'decoy') return null
        const hops = displayPath(t)
        if (hops.length < 2) return null
        const pts = hops
          .map((id) => state.map.nodes.find((n) => n.id === id))
          .filter((n): n is NonNullable<typeof n> => Boolean(n))
        if (pts.length < 2) return null

        const selected = selection?.kind === 'track' && selection.id === t.id
        const urgent = etaTurns(t) <= 2
        const focus = selected || urgent
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x} ${p.y}`).join(' ')
        const stroke = urgent ? '#e07050' : selected ? '#f0d878' : '#c4a35a'
        const next = pts[1]!

        return (
          <g
            key={`traj-${t.id}`}
            className={`map-traj${focus ? ' is-focus' : ''}${urgent ? ' is-urgent' : ''}`}
          >
            <path
              d={d}
              fill="none"
              stroke={stroke}
              strokeWidth={focus ? 2.4 : 1.35}
              strokeDasharray={focus ? '7 4' : '4 5'}
              opacity={focus ? 0.92 : 0.42}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Anticipation cue: next hop */}
            <circle
              cx={next.x}
              cy={next.y}
              r={focus ? 4.5 : 3}
              fill="none"
              stroke={stroke}
              strokeWidth={focus ? 1.4 : 1}
              opacity={focus ? 0.95 : 0.55}
            />
            {focus && (
              <text
                x={(pts[0]!.x + next.x) / 2}
                y={(pts[0]!.y + next.y) / 2 - 6}
                textAnchor="middle"
                className="map-traj-label"
              >
                →{next.label.replace(/^Коридор\s+/i, '')}
              </text>
            )}
            {focus &&
              pts.slice(1, -1).map((p) => (
                <circle key={`${t.id}-${p.id}`} cx={p.x} cy={p.y} r={2.2} fill={stroke} opacity={0.75} />
              ))}
          </g>
        )
      })}
    </g>
  )
}

function ObjectRiskHalos({ state, mode }: { state: GameState; mode: MapViewMode }) {
  if (mode !== 'situation') return null
  return (
    <g className="map-object-risk" pointerEvents="none">
      {state.objects.map((o) => {
        const n = state.map.nodes.find((x) => x.id === o.nodeId)
        if (!n) return null
        const inbound = inboundToObject(state, o.nodeId)
        if (inbound.length === 0) return null
        const minEta = inbound[0]!.eta
        const hot = minEta <= 2
        return (
          <g key={`risk-${o.id}`} className={hot ? 'is-hot' : undefined}>
            <circle
              cx={n.x}
              cy={n.y}
              r={hot ? 34 : 28}
              fill="none"
              stroke={hot ? '#e07050' : '#c4a35a'}
              strokeWidth={hot ? 1.6 : 1.1}
              strokeDasharray={hot ? '3 3' : '2 4'}
              opacity={hot ? 0.7 : 0.4}
              className={hot ? 'object-risk-pulse' : undefined}
            />
            <text x={n.x} y={n.y + 40} textAnchor="middle" className="map-risk-badge">
              риск · {inbound.length} · ETA~{minEta}
            </text>
          </g>
        )
      })}
    </g>
  )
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

function EchelonBelts({
  state,
  mode,
  selection,
  onSelect,
}: {
  state: GameState
  mode: MapViewMode
  selection: MapSelection
  onSelect: (sel: MapSelection) => void
}) {
  const core = defenseCore(state)
  return (
    <g className="map-belts">
      {/* Soft core marker — tied to protected objects */}
      {mode === 'forces' && (
        <g pointerEvents="none" opacity=".55">
          <circle cx={core.x} cy={core.y} r="5" fill="#c4a35a" opacity=".5" />
          <text x={core.x} y={core.y - 10} textAnchor="middle" className="map-core-label">
            ядро защиты
          </text>
        </g>
      )}
      {[...BELT].reverse().map((b) => {
        const layer = state.layers.find((l) => l.category === b.category)
        const ready = layer?.readyUnits ?? 0
        const max = layer?.maxUnits ?? 0
        const disabled = max <= 0
        const readyRatio = max > 0 ? ready / max : 0
        const selected = selection?.kind === 'layer' && selection.id === b.category
        const opacity = disabled ? 0.06 : mode === 'forces' ? 0.5 : 0.12
        const r = core.baseR * b.scale + 18
        const rule = getLayerRule(b.category)
        const slots = layer?.coverageNodes.length ?? 0
        return (
          <g
            key={b.category}
            className={`map-hit ${selected ? 'is-selected' : ''}`}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              onSelect({ kind: 'layer', id: b.category })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelect({ kind: 'layer', id: b.category })
              }
            }}
          >
            {mode === 'forces' && !disabled && (
              <circle
                cx={core.x}
                cy={core.y}
                r={r}
                fill={b.color}
                fillOpacity={0.05 + readyRatio * 0.12}
              />
            )}
            <circle
              cx={core.x}
              cy={core.y}
              r={r}
              fill="transparent"
              stroke={selected ? '#e8c547' : b.color}
              strokeWidth={selected ? 4.5 : mode === 'forces' ? 3.8 : 2.2}
              opacity={selected ? 0.95 : opacity}
              strokeDasharray={disabled ? '4 6' : undefined}
            />
            {/* Spokes to assigned sectors */}
            {mode === 'forces' &&
              layer &&
              !disabled &&
              layer.coverageNodes.map((nid) => {
                const n = state.map.nodes.find((x) => x.id === nid)
                if (!n) return null
                return (
                  <line
                    key={`${b.category}-${nid}`}
                    x1={core.x}
                    y1={core.y}
                    x2={n.x}
                    y2={n.y}
                    stroke={selected ? '#f0d878' : b.color}
                    strokeWidth={selected ? 1.4 : 0.9}
                    opacity={selected ? 0.75 : 0.35}
                    strokeDasharray="4 3"
                    pointerEvents="none"
                  />
                )
              })}
            {(mode === 'forces' || selected) && (
              <text
                x={core.x + r * 0.7}
                y={core.y - r * 0.72}
                className="map-belt-label"
                fill={b.color}
              >
                {b.label}: {max > 0 ? `${ready}/${max}` : 'выкл'}
                {mode === 'forces' && max > 0 ? ` · ${slots}/${rule.maxSlots}` : ''}
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

function Corridors({
  state,
  mode,
  selection,
  onSelect,
}: {
  state: GameState
  mode: MapViewMode
  selection: MapSelection
  onSelect: (sel: MapSelection) => void
}) {
  return (
    <g className="map-corridors">
      {state.map.edges.map((e) => {
        const a = state.map.nodes.find((n) => n.id === e.from)
        const b = state.map.nodes.find((n) => n.id === e.to)
        if (!a || !b) return null
        const { tracks, coverage } = edgePressure(state, e.from, e.to)
        const pressure = tracks * 1.2 + e.threatFlowWeight
        const selected = selection?.kind === 'corridor' && selection.id === e.id
        const strokeW = selected
          ? 5
          : mode === 'situation'
            ? 2 + pressure * 1.6
            : 1.5 + coverage * 2.2
        const color =
          mode === 'forces'
            ? coverage > 0.95
              ? '#5a9e78'
              : coverage > 0.8
                ? '#8a9e5a'
                : '#a07040'
            : tracks > 0
              ? '#d4a84a'
              : '#3a5248'
        const dash = mode === 'situation' && tracks > 0 ? '6 4' : undefined

        return (
          <g
            key={e.id}
            className={`map-hit ${selected ? 'is-selected' : ''}`}
            role="button"
            tabIndex={0}
            onClick={(ev) => {
              ev.stopPropagation()
              onSelect({ kind: 'corridor', id: e.id })
            }}
            onKeyDown={(ev) => {
              if (ev.key === 'Enter' || ev.key === ' ') {
                ev.preventDefault()
                onSelect({ kind: 'corridor', id: e.id })
              }
            }}
          >
            {/* Fat invisible hit target */}
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke="transparent"
              strokeWidth={14}
            />
            <line
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={selected ? '#e8c547' : color}
              strokeWidth={strokeW}
              opacity={0.9}
              strokeDasharray={dash}
              className={tracks > 0 && mode === 'situation' ? 'corridor-pulse' : undefined}
            />
            {mode === 'situation' && tracks > 0 && (
              <text
                x={(a.x + b.x) / 2}
                y={(a.y + b.y) / 2 - 5}
                textAnchor="middle"
                className="map-edge-badge"
              >
                →{tracks}
              </text>
            )}
            {mode === 'forces' && coverage < 0.82 && (
              <text
                x={(a.x + b.x) / 2}
                y={(a.y + b.y) / 2 - 4}
                textAnchor="middle"
                className="map-gap-badge"
              >
                дыра
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

function SensorMarkers({
  state,
  selection,
  onSelect,
  deployMode,
}: {
  state: GameState
  selection: MapSelection
  onSelect: (sel: MapSelection) => void
  deployMode: boolean
}) {
  return (
    <g className="map-sensors">
      {state.sensors.map((s) => {
        const n = state.map.nodes.find((x) => x.id === s.nodeId)
        if (!n) return null
        const r = s.rangeKm * 4.5
        const selected = selection?.kind === 'sensor' && selection.id === s.id
        return (
          <g
            key={s.id}
            opacity={s.online ? 1 : 0.35}
            className={deployMode ? `map-hit ${selected ? 'is-selected' : ''}` : undefined}
            role={deployMode ? 'button' : undefined}
            tabIndex={deployMode ? 0 : undefined}
            style={deployMode ? { cursor: 'pointer' } : undefined}
            onClick={
              deployMode
                ? (e) => {
                    e.stopPropagation()
                    onSelect({ kind: 'sensor', id: s.id })
                  }
                : undefined
            }
            onKeyDown={
              deployMode
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelect({ kind: 'sensor', id: s.id })
                    }
                  }
                : undefined
            }
          >
            <circle
              cx={n.x}
              cy={n.y}
              r={r}
              fill="#4a9"
              fillOpacity={selected ? 0.12 : 0.06}
              stroke={selected ? '#f0d878' : '#5a9e78'}
              strokeWidth={selected ? 1.6 : 1}
              strokeDasharray="3 3"
              pointerEvents="none"
            />
            <rect
              x={n.x - 16}
              y={n.y - 32}
              width={32}
              height={14}
              rx={2}
              fill="#0e1a14"
              stroke={selected ? '#f0d878' : '#5a9e78'}
              strokeWidth={selected ? 1.2 : 1}
              pointerEvents={deployMode ? 'auto' : 'none'}
            />
            <text x={n.x} y={n.y - 22} textAnchor="middle" className="map-sensor-label" pointerEvents="none">
              {SENSOR_GLYPH[s.type]}
            </text>
            {deployMode && selected && (
              <text x={n.x} y={n.y + 28} textAnchor="middle" className="map-deploy-hint" pointerEvents="none">
                → клик по подходу / объекту
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

/** Clickable sectors for sensor move / layer coverage — approaches, corridors, objects */
function DeployAnchors({
  state,
  selection,
  onDeployNode,
}: {
  state: GameState
  selection: MapSelection
  onDeployNode: (nodeId: string) => void
}) {
  const layer =
    selection?.kind === 'layer'
      ? state.layers.find((l) => l.category === selection.id)
      : undefined
  const placingSensor = selection?.kind === 'sensor'
  if (!placingSensor && !layer) return null

  const rule = layer ? getLayerRule(layer.category) : null
  const covered = new Set(layer?.coverageNodes ?? [])
  const accent =
    selection?.kind === 'layer'
      ? (BELT.find((b) => b.category === selection.id)?.color ?? '#c4a35a')
      : '#5a9e78'

  const sites = state.map.nodes.filter((n) => {
    if (placingSensor) return isEligibleForSensor(n)
    if (!layer) return false
    return isEligibleForLayer(layer.category, n)
  })

  const atCap = Boolean(layer && rule && layer.coverageNodes.length >= rule.maxSlots)

  return (
    <g className="map-deploy-anchors">
      {sites.map((n) => {
        const active = covered.has(n.id)
        const blockedAdd = Boolean(layer && !active && atCap)
        return (
          <g
            key={`dep-${n.id}`}
            className="map-hit"
            role="button"
            tabIndex={0}
            opacity={blockedAdd ? 0.35 : 1}
            onClick={(e) => {
              e.stopPropagation()
              if (blockedAdd) return
              onDeployNode(n.id)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                if (blockedAdd) return
                onDeployNode(n.id)
              }
            }}
          >
            <circle
              cx={n.x}
              cy={n.y}
              r={placingSensor ? 12 : active ? 14 : 11}
              fill={active ? accent : '#0a100e'}
              fillOpacity={active ? 0.32 : 0.4}
              stroke={active ? accent : '#c4a35a'}
              strokeWidth={active ? 1.8 : 1}
              strokeDasharray={active ? undefined : '2.5 2'}
            />
            <text
              x={n.x}
              y={n.y - 16}
              textAnchor="middle"
              className="map-deploy-site-label"
              pointerEvents="none"
            >
              {n.label}
            </text>
            <text
              x={n.x}
              y={n.y + 22}
              textAnchor="middle"
              className="map-deploy-site-role"
              pointerEvents="none"
            >
              {siteRoleLabel(n.kind)}
              {active ? ' · в зоне' : ''}
            </text>
          </g>
        )
      })}
      {layer && rule && (
        <text x="14" y="392" className="map-deploy-hint" pointerEvents="none">
          {LAYER_LABELS[layer.category]}: {layer.coverageNodes.length}/{rule.maxSlots}{' '}
          {rule.slotNoun}
          {atCap ? ' · лимит — снимите сектор, чтобы взять другой' : ''}
        </text>
      )}
    </g>
  )
}

function ObjectCompound({
  terrainId,
  objectId,
  x,
  y,
  loss,
  selected,
}: {
  terrainId: GameState['terrainId']
  objectId: string
  x: number
  y: number
  loss: ObjectLossState
  selected: boolean
}) {
  const status =
    loss.id === 'offline'
      ? '#e87868'
      : loss.id === 'critical'
        ? '#e0a050'
        : loss.id === 'damaged'
          ? '#d4b85a'
          : '#7aab88'
  const accent = selected ? '#f0d878' : status
  const damage = loss.id !== 'nominal'

  return (
    <g
      transform={`translate(${x}, ${y})`}
      className={`map-object-compound compound-${terrainId} loss-${loss.id}${selected ? ' is-sel' : ''}`}
    >
      {/* Soft ground contact — no hard pad */}
      <ellipse cx="1" cy="18" rx="28" ry="7" fill="#0a0c08" opacity=".22" />

      {/* Selection / status halo — thin, elegant */}
      <ellipse
        cx="0"
        cy="0"
        rx="34"
        ry="28"
        fill="none"
        stroke={accent}
        strokeWidth={selected ? 1.1 : damage ? 0.7 : 0.45}
        strokeOpacity={selected ? 0.85 : damage ? 0.55 : 0.28}
        strokeDasharray={selected ? '3.5 2.5' : damage ? '2 3' : undefined}
      />
      {selected && (
        <ellipse cx="0" cy="0" rx="38" ry="31" fill="none" stroke={accent} strokeWidth="0.4" opacity=".35" />
      )}

      {/* Corner ticks instead of a box frame */}
      <g stroke={accent} strokeWidth={selected ? 1.2 : 0.75} strokeLinecap="round" fill="none" opacity={selected ? 0.95 : 0.55}>
        <path d="M-30-20h8M-30-20v7" />
        <path d="M30-20h-8M30-20v7" />
        <path d="M-30 18h8M-30 18v-7" />
        <path d="M30 18h-8M30 18v-7" />
      </g>

      {/* Building mass — photo-muted, no heavy outline */}
      {terrainId === 'industrial' && objectId === 'obj_power' && (
        <g>
          <rect x="-22" y="-12" width="44" height="26" rx="1" fill="#5a5648" opacity=".92" />
          <rect x="-18" y="-8" width="9" height="12" fill="#3a3a32" opacity=".9" />
          <rect x="-5" y="-8" width="9" height="12" fill="#3a3a32" opacity=".9" />
          <rect x="8" y="-8" width="9" height="12" fill="#3a3a32" opacity=".9" />
          <path d="M-16 12L-10 4M16 12L10 4" stroke="#c4b080" strokeWidth=".7" opacity=".4" />
        </g>
      )}
      {terrainId === 'industrial' && objectId === 'obj_plant' && (
        <g>
          <path d="M-24 14V-6L-16-14H18L26-5V14Z" fill="#545044" opacity=".92" />
          <path d="M-12-14V-28M2-14V-34M14-14V-26" stroke="#4a4e42" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M-12-29V-36M2-35V-42M14-27V-34" stroke="#9a9478" strokeWidth=".7" opacity=".55" />
        </g>
      )}
      {terrainId === 'industrial' && objectId === 'obj_hq' && (
        <g>
          <rect x="-20" y="-10" width="40" height="24" rx="1.5" fill="#3e4840" opacity=".92" />
          <path d="M-12-4H12M-12 4H12" stroke="#8aa090" strokeWidth=".6" opacity=".45" />
          <path d="M0-10V-24M0-24l-4 5M0-24l4 5" stroke="#c8b878" strokeWidth=".9" fill="none" opacity=".7" />
          <rect x="-5" y="6" width="10" height="8" fill="#1e2824" opacity=".85" />
        </g>
      )}

      {terrainId === 'port' && objectId === 'obj_power' && (
        <g>
          <rect x="-24" y="-11" width="48" height="24" rx="1" fill="#4e4638" opacity=".92" />
          {[-12, 0, 12].map((cx) => (
            <circle key={cx} cx={cx} cy="0" r="6" fill="#3e443c" stroke="#a89870" strokeWidth=".5" opacity=".9" />
          ))}
        </g>
      )}
      {terrainId === 'port' && objectId === 'obj_plant' && (
        <g>
          <rect x="-26" y="-12" width="52" height="26" rx="1" fill="#4a5044" opacity=".92" />
          {[-16, -4, 8].map((dx, i) => (
            <rect
              key={dx}
              x={dx}
              y={i === 1 ? -5 : -9}
              width="10"
              height="14"
              fill={i === 1 ? '#8a5a35' : '#6a6450'}
              opacity=".88"
            />
          ))}
        </g>
      )}
      {terrainId === 'port' && objectId === 'obj_hq' && (
        <g>
          <path d="M-22 14V-7L-12-15H14L24-6V14Z" fill="#3a4850" opacity=".92" />
          <path d="M-10-2H10M-10 5H10" stroke="#90b0a8" strokeWidth=".55" opacity=".5" />
          <path d="M0-15V-28M0-28l-3.5 5M0-28l3.5 5" stroke="#c8b878" strokeWidth=".85" fill="none" opacity=".7" />
        </g>
      )}

      {terrainId === 'urban' && objectId === 'obj_power' && (
        <g>
          <rect x="-22" y="-11" width="44" height="24" rx="1" fill="#5a4e3c" opacity=".92" />
          <path d="M-14-5H14M-14 2H14M-14 8H14" stroke="#b8a878" strokeWidth=".55" opacity=".45" />
          <path d="M-10-11V-20M0-11V-24M10-11V-20" stroke="#b8a878" strokeWidth=".7" opacity=".55" />
        </g>
      )}
      {terrainId === 'urban' && objectId === 'obj_plant' && (
        <g>
          <rect x="-26" y="-13" width="52" height="28" rx="1" fill="#544e46" opacity=".92" />
          <path d="M-16-7V12M-5-7V12M6-7V12M16-7V12" stroke="#b0a488" strokeWidth=".65" opacity=".5" />
          <path d="M-18 0H18M-18 7H18" stroke="#b0a488" strokeWidth=".45" opacity=".35" />
        </g>
      )}
      {terrainId === 'urban' && objectId === 'obj_hq' && (
        <g>
          <path d="M-22 14V-7L-12-15H14L24-6V14Z" fill="#445048" opacity=".92" />
          <path d="M-10-1H10M-10 6H10" stroke="#a0b098" strokeWidth=".55" opacity=".5" />
          <path d="M0-15V-28M0-28l-3.5 5M0-28l3.5 5" stroke="#c8b878" strokeWidth=".85" fill="none" opacity=".7" />
        </g>
      )}

      {/* Status gem — small, refined */}
      <circle cx="26" cy="-18" r="3.2" fill="#0c100c" opacity=".55" />
      <circle cx="26" cy="-18" r="2.2" fill={status} opacity={selected ? 1 : 0.9} />
      {selected && <circle cx="26" cy="-18" r="4.5" fill="none" stroke={accent} strokeWidth=".5" opacity=".6" />}

      {damage && (
        <g opacity=".75" pointerEvents="none">
          <path
            d="M-10 8l6-10 3 8 5-12 4 14"
            fill="none"
            stroke={status}
            strokeWidth="1.1"
            strokeLinecap="round"
            opacity=".7"
          />
          <circle cx="14" cy="-16" r="3.5" fill="#2a2820" opacity=".4" />
          <circle cx="12" cy="-14" r="2" fill={status} opacity=".25" />
        </g>
      )}
    </g>
  )
}

function ObjectCallout({
  x,
  y,
  name,
  status,
  statusId,
  selected,
}: {
  x: number
  y: number
  name: string
  status: string
  statusId: string
  selected: boolean
}) {
  const labelY = y + 34
  const midX = x + 20
  const pillW = 22 + name.length * 5.2 + status.length * 4.8
  const accent =
    statusId === 'offline'
      ? '#e87868'
      : statusId === 'critical'
        ? '#e0a050'
        : statusId === 'damaged'
          ? '#d4b85a'
          : '#d4b45c'
  const bar = selected ? '#f0d878' : accent

  return (
    <g className={`map-obj-callout${selected ? ' is-sel' : ''}`} pointerEvents="none">
      <path
        d={`M${x + 6} ${y + 14} L${midX} ${labelY - 9} L${midX + 14} ${labelY - 9}`}
        fill="none"
        stroke={bar}
        strokeWidth={selected ? 1 : 0.7}
        opacity={selected ? 0.95 : 0.75}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={x + 6} cy={y + 14} r="1.6" fill={bar} opacity=".9" />
      {/* Pill with color edge + left accent bar */}
      <rect
        x={midX + 12}
        y={labelY - 15}
        width={pillW}
        height={13}
        rx="1.5"
        fill="#0c100c"
        fillOpacity={selected ? 0.78 : 0.62}
        stroke={bar}
        strokeWidth={selected ? 0.85 : 0.55}
        strokeOpacity={selected ? 0.95 : 0.7}
      />
      <rect x={midX + 12} y={labelY - 15} width="2.4" height={13} rx="1" fill={bar} opacity={selected ? 0.95 : 0.8} />
      <text x={midX + 20} y={labelY - 5.5} className="map-obj-name">
        {name}
        <tspan dx="4" className={`map-obj-status st-${statusId}`}>
          {status}
        </tspan>
      </text>
    </g>
  )
}

function NodeMarkers({
  state,
  selection,
  onSelect,
}: {
  state: GameState
  selection: MapSelection
  onSelect: (sel: MapSelection) => void
}) {
  return (
    <g className="map-nodes">
      {state.map.nodes.map((n) => {
        const obj = state.objects.find((o) => o.nodeId === n.id)
        if (obj) {
          const loss = objectLossState(obj.damageState)
          const selected = selection?.kind === 'object' && selection.id === obj.id
          return (
            <g
              key={n.id}
              className={`map-hit ${selected ? 'is-selected' : ''}`}
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation()
                onSelect({ kind: 'object', id: obj.id })
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect({ kind: 'object', id: obj.id })
                }
              }}
            >
              <ObjectCompound
                terrainId={state.terrainId}
                objectId={obj.id}
                x={n.x}
                y={n.y}
                loss={loss}
                selected={selected}
              />
              <rect x={n.x - 36} y={n.y - 30} width={72} height={56} fill="transparent" />
              <ObjectCallout
                x={n.x}
                y={n.y}
                name={obj.name}
                status={loss.short}
                statusId={loss.id}
                selected={selected}
              />
            </g>
          )
        }

        if (n.kind === 'water') {
          return (
            <text key={n.id} x={n.x} y={n.y} textAnchor="middle" className="map-quiet-label water">
              {n.label}
            </text>
          )
        }

        return (
          <g key={n.id} pointerEvents="none" className="map-approach-label" opacity={0.72}>
            <text x={n.x} y={n.y + 3} textAnchor="middle" className="map-quiet-label">
              {n.label}
            </text>
            {n.kind === 'outer' && (
              <text x={n.x} y={n.y + 13} textAnchor="middle" className="map-quiet-sub">
                подход
              </text>
            )}
          </g>
        )
      })}
    </g>
  )
}

function TrackMarkers({
  state,
  mode,
  selection,
  onSelect,
}: {
  state: GameState
  mode: MapViewMode
  selection: MapSelection
  onSelect: (sel: MapSelection) => void
}) {
  const sorted = useMemo(
    () => [...state.tracks].sort((a, b) => b.priority - a.priority),
    [state.tracks],
  )

  const offsetCount = new Map<string, number>()

  return (
    <g className="map-tracks" opacity={mode === 'forces' ? 0.28 : 1}>
      {sorted.map((t) => {
        const n = state.map.nodes.find((x) => x.id === t.currentNodeId)
        if (!n) return null
        const idx = offsetCount.get(n.id) ?? 0
        offsetCount.set(n.id, idx + 1)
        const ox = (idx % 3) * 14 - 14
        const oy = -18 - Math.floor(idx / 3) * 22
        const eta = etaTurns(t)
        const decoy = t.classHypothesis === 'decoy'
        const urgent = !decoy && eta <= 2
        const selected = selection?.kind === 'track' && selection.id === t.id
        const label = `${t.id.replace('trk_', 'T-')} · ${Math.round(t.confidence)}% · ${shortClass(t)}`
        const target = state.objects.find((o) => {
          const threat = state.threats.find((th) => th.id === t.threatId)
          return threat && o.id === threat.targetObjectId
        })
        const tx = target ? state.map.nodes.find((x) => x.id === target.nodeId) : null
        const mark = decoy ? '#7a8a78' : urgent ? '#e07050' : '#e8c547'
        const edge = selected ? '#f0d878' : decoy ? '#5a6a58' : urgent ? '#c45c4a' : '#8a7a40'

        return (
          <g
            key={t.id}
            transform={`translate(${n.x + ox}, ${n.y + oy})`}
            className={`map-hit map-track-mark${selected ? ' is-selected' : ''}${urgent ? ' is-urgent' : ''}${decoy ? ' is-decoy' : ''}`}
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation()
              onSelect({ kind: 'track', id: t.id })
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                onSelect({ kind: 'track', id: t.id })
              }
            }}
          >
            {tx && mode === 'situation' && canShowTargetHypothesis(t) && (
              <line
                x1={0}
                y1={0}
                x2={tx.x - n.x - ox}
                y2={tx.y - n.y - oy}
                stroke={urgent ? '#c45c4a' : '#e8c547'}
                strokeWidth={1}
                strokeDasharray="2 5"
                opacity={0.28}
                pointerEvents="none"
              />
            )}
            <circle
              r={decoy ? 5.5 : 7}
              fill={mark}
              stroke={selected ? '#fff' : '#111'}
              strokeWidth={selected ? 2 : 1.2}
              opacity={decoy ? 0.75 : 1}
            />
            {decoy && (
              <text y={3} textAnchor="middle" className="map-track-decoy-x" pointerEvents="none">
                ×
              </text>
            )}
            <rect
              x={9}
              y={-11}
              width={Math.min(148, 12 + label.length * 5.8)}
              height={24}
              rx={1.5}
              fill="#0c1410"
              fillOpacity={decoy ? 0.72 : 0.92}
              stroke={edge}
              strokeWidth={selected ? 1.6 : 1}
            />
            <text x={13} y={-1} className="map-track-label">
              {label}
            </text>
            <text x={13} y={10} className="map-track-eta">
              {decoy ? 'ложная · не тратить резерв' : `ETA ~${eta} ход.${urgent ? ' !' : ''}`}
              {!decoy &&
                t.assignedLayerId &&
                ` · ${state.layers.find((l) => l.id === t.assignedLayerId)?.name?.replace(' эшелон', '') ?? ''}`}
            </text>
          </g>
        )
      })}

      {state.revealThreatsForDebug &&
        state.threats
          .filter((t) => t.status !== 'destroyed' && t.status !== 'leaked')
          .map((t) => {
            const n = state.map.nodes.find((x) => x.id === t.positionNodeId)
            if (!n) return null
            return (
              <circle
                key={`dbg-${t.id}`}
                cx={n.x - 10}
                cy={n.y - 8}
                r={3.5}
                fill="#c44"
                opacity={0.9}
                pointerEvents="none"
              />
            )
          })}
    </g>
  )
}

function MapLegend({
  mode,
  compact,
  view,
}: {
  mode: MapViewMode
  compact: boolean
  view: { x: number; y: number; w: number; h: number }
}) {
  const x = view.x + 12
  const y = compact
    ? view.y + view.h - 52
    : view.y + view.h - (mode === 'situation' ? 168 : 132)

  if (compact) {
    return (
      <g className="map-legend-box" transform={`translate(${x}, ${y})`}>
        <rect width="236" height="36" rx="2" fill="#0c1410" fillOpacity="0.88" stroke="#2a3d34" />
        <text x={8} y={14} className="map-legend-title">
          {mode === 'situation' ? 'Обстановка · треки и ETA' : 'Прикрытие · пояса и дыры'}
        </text>
        <text x={8} y={28} className="map-legend-item">
          Клик по элементу · колесо — масштаб
        </text>
      </g>
    )
  }

  return (
    <g className="map-legend-box" transform={`translate(${x}, ${y})`}>
      <rect width="248" height={mode === 'situation' ? 148 : 112} rx="2" fill="#0c1410" fillOpacity="0.94" stroke="#c4a35a" strokeOpacity="0.35" />
      <text x={8} y={16} className="map-legend-title">
        Легенда · {mode === 'situation' ? 'Обстановка' : 'Чем прикрыто'}
      </text>
      {mode === 'situation' ? (
        <>
          <circle cx={14} cy={32} r={4} fill="#e8c547" />
          <text x={24} y={35} className="map-legend-item">
            трек · ETA до объекта
          </text>
          <line x1={10} y1={46} x2={28} y2={46} stroke="#c4a35a" strokeWidth={1.6} strokeDasharray="5 3" />
          <text x={32} y={49} className="map-legend-item">
            траектория по узлам (туман по %)
          </text>
          <circle cx={14} cy={62} r={3.5} fill="#7a8a78" />
          <text x={24} y={65} className="map-legend-item">
            ложная · кольцо «риск» у объекта
          </text>
          <line x1={10} y1={78} x2={28} y2={78} stroke="#d4a84a" strokeWidth={2.5} strokeDasharray="4 3" />
          <text x={32} y={81} className="map-legend-item">
            коридор под давлением
          </text>
          <text x={8} y={100} className="map-legend-item">
            Клик по треку — маршрут ярче · следующий узел
          </text>
          <text x={8} y={118} className="map-legend-item">
            Объекты: норма → повреждён → критичен
          </text>
          <text x={8} y={136} className="map-legend-item">
            drag / +− — вид карты
          </text>
        </>
      ) : (
        <>
          <text x={8} y={34} className="map-legend-item">
            Пояс = эшелон (готовые / всего · слоты)
          </text>
          <text x={8} y={50} className="map-legend-item">
            РЛС / ОПТ / АК / ИК — сенсорный пост
          </text>
          <text x={8} y={66} className="map-legend-item">
            «дыра» на коридоре — слабое покрытие
          </text>
          <text x={8} y={90} className="map-legend-item">
            Клик по поясу или коридору — детали
          </text>
        </>
      )}
    </g>
  )
}

const DESIGN = { w: 520, h: 400 }

export function OperationsMap({
  state,
  mode,
  onModeChange,
  selection,
  onSelect,
  deployMode = false,
  onDeployNode,
}: Props) {
  const [zoom, setZoom] = useState(1.35)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [showLegend, setShowLegend] = useState(false)
  const [view, setView] = useState({ x: 0, y: 0, w: DESIGN.w, h: DESIGN.h })
  const dragRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const viewportRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0]?.contentRect ?? { width: 0, height: 0 }
      if (width < 2 || height < 2) return
      const aspect = width / height
      const designAspect = DESIGN.w / DESIGN.h
      let w: number
      let h: number
      if (aspect > designAspect) {
        h = DESIGN.h
        w = h * aspect
      } else {
        w = DESIGN.w
        h = w / aspect
      }
      setView({
        x: (DESIGN.w - w) / 2,
        y: (DESIGN.h - h) / 2,
        w,
        h,
      })
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const clampZoom = useCallback((z: number) => Math.min(3.2, Math.max(0.7, z)), [])

  const onWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    e.preventDefault()
    const delta = e.deltaY > 0 ? -0.1 : 0.1
    setZoom((z) => clampZoom(z + delta))
  }

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    const target = e.target as Element
    if (target.closest?.('.map-hit')) return
    dragRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return
    const dx = e.clientX - dragRef.current.x
    const dy = e.clientY - dragRef.current.y
    setPan({ x: dragRef.current.panX + dx * 0.45, y: dragRef.current.panY + dy * 0.45 })
  }

  const onPointerUp = (e: ReactPointerEvent<SVGSVGElement>) => {
    dragRef.current = null
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const resetView = () => {
    setZoom(1.35)
    setPan({ x: 0, y: 0 })
  }

  const contentX = 40 + pan.x
  const contentY = pan.y

  return (
    <div className="ops-map-wrap ops-map-wrap-stage">
      <div className="map-toolbar">
        <div className="map-mode-toggle" role="tablist" aria-label="Режим карты">
          <button
            type="button"
            role="tab"
            className={`map-mode-btn ${mode === 'situation' ? 'active' : ''}`}
            aria-selected={mode === 'situation'}
            onClick={() => onModeChange('situation')}
          >
            Обстановка
            <span className="map-mode-sub">угрозы и треки</span>
          </button>
          <button
            type="button"
            role="tab"
            className={`map-mode-btn ${mode === 'forces' ? 'active' : ''}`}
            aria-selected={mode === 'forces'}
            onClick={() => onModeChange('forces')}
          >
            Чем прикрыто
            <span className="map-mode-sub">
              {deployMode ? 'развёртывание' : 'эшелоны и сенсоры'}
            </span>
          </button>
        </div>
        {deployMode && (
          <div className="map-deploy-banner" role="status">
            {selection?.kind === 'sensor'
              ? 'Сенсор выбран — кликните подход, коридор или объект'
              : selection?.kind === 'layer'
                ? 'Эшелон выбран — отметьте секторы в его зоне (лимит слотов!)'
                : 'Выберите сенсор или пояс эшелона · слотов мало — всё прикрыть нельзя'}
          </div>
        )}
        <div className="map-zoom-controls" aria-label="Масштаб карты">
          <button type="button" className="btn ghost map-zoom-btn" onClick={() => setZoom((z) => clampZoom(z - 0.15))}>
            −
          </button>
          <button type="button" className="btn ghost map-zoom-btn" onClick={() => setZoom((z) => clampZoom(z + 0.15))}>
            +
          </button>
          <button type="button" className="btn ghost map-zoom-btn" onClick={resetView} title="Сбросить вид">
            1:1
          </button>
          <button
            type="button"
            className={`btn ghost map-zoom-btn ${showLegend ? 'active' : ''}`}
            onClick={() => setShowLegend((v) => !v)}
          >
            Легенда
          </button>
        </div>
      </div>

      <div className="ops-map-viewport" ref={viewportRef}>
        <svg
          ref={svgRef}
          viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`}
          preserveAspectRatio="xMidYMid meet"
          className="ops-map ops-map-stage"
          role="img"
          aria-label={`Оперативная карта: режим ${mode === 'situation' ? 'обстановка' : 'силы'}`}
          onWheel={onWheel}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={onPointerUp}
          onClick={() => onSelect(null)}
        >
          <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="#2e3a28" />
          <g transform={`translate(${contentX}, ${contentY}) scale(${zoom})`}>
            <g transform="translate(20, 0) scale(1.2)">
              <TerrainUnderlay
                terrainId={state.terrainId}
                layoutId={state.layoutId}
                densityId={state.densityId}
                map={state.map}
              />
              <EchelonBelts state={state} mode={mode} selection={selection} onSelect={onSelect} />
              <Corridors state={state} mode={mode} selection={selection} onSelect={onSelect} />
              <PredictedTrajectories state={state} mode={mode} selection={selection} />
              {mode === 'forces' && (
                <SensorMarkers
                  state={state}
                  selection={selection}
                  onSelect={onSelect}
                  deployMode={deployMode}
                />
              )}
              <NodeMarkers state={state} selection={selection} onSelect={onSelect} />
              <ObjectRiskHalos state={state} mode={mode} />
              {deployMode && mode === 'forces' && onDeployNode && (
                <DeployAnchors state={state} selection={selection} onDeployNode={onDeployNode} />
              )}
              <TrackMarkers state={state} mode={mode} selection={selection} onSelect={onSelect} />
            </g>
          </g>
          <g transform={`translate(${view.x + view.w - 28}, ${view.y + 28})`} opacity="0.85" pointerEvents="none">
            <circle r="14" fill="#0c1410" fillOpacity="0.7" stroke="#c4a35a" strokeWidth="0.8" />
            <polygon points="0,-10 3,2 0,0 -3,2" fill="#c4a35a" />
            <polygon points="0,10 3,-2 0,0 -3,-2" fill="#6a7a70" />
            <text y="-16" textAnchor="middle" className="map-compass">
              С
            </text>
          </g>
          <MapLegend mode={mode} compact={!showLegend} view={view} />
          <text x={view.x + 14} y={view.y + view.h - 10} className="map-hud">
            {state.map.name} · зум {Math.round(zoom * 100)}% ·{' '}
            {state.layers
              .filter((l) => l.maxUnits > 0)
              .map((l) => `${LAYER_LABELS[l.category][0]}${l.readyUnits}`)
              .join(' · ')}
          </text>
        </svg>
      </div>
    </div>
  )
}
