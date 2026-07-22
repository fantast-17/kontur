/**
 * Shared helpers for balance / pedagogy playthrough scripts.
 */
import { createInitialState } from '../../src/engine/createInitialState.ts'
import { runTurn } from '../../src/engine/simulation/runTurn.ts'
import { applyUpgrade } from '../../src/engine/systems/upgrades.ts'
import { isEligibleForLayer, isEligibleForSensor, getLayerRule } from '../../src/data/deployment/rules.ts'
import { DEFEAT_C2_OVERLOAD, DEFEAT_CRITICAL_DAMAGE } from '../../src/domain/constants.ts'
import type {
  ControlMode,
  DensityId,
  DoctrineId,
  GameState,
  LayerCategory,
  LayoutId,
  TerrainId,
  UpgradeAction,
} from '../../src/domain/types.ts'
import type { OrderId } from '../../src/data/orders/catalog.ts'

export const skilledSpend: UpgradeAction[] = [
  'increase_layer_readiness',
  'train_intercept_teams',
  'expand_sensor_coverage',
  'improve_fusion',
  'train_sensor_teams',
  'train_c2_teams',
]

export const trainFirst: UpgradeAction[] = [
  'train_intercept_teams',
  'train_sensor_teams',
  'train_c2_teams',
  'improve_fusion',
  'increase_layer_readiness',
]

export const ironFirst: UpgradeAction[] = [
  'increase_layer_readiness',
  'expand_sensor_coverage',
  'train_intercept_teams',
  'improve_fusion',
]

export function integ(s: GameState): number {
  return s.objects.reduce((a, o) => a + (100 - o.damageState), 0) / Math.max(1, s.objects.length)
}

export function endReason(s: GameState): string {
  if (s.status !== 'defeat') return s.status
  const maxDmg = Math.max(...s.objects.map((o) => o.damageState), 0)
  if (maxDmg >= DEFEAT_CRITICAL_DAMAGE) return 'critical_object'
  if (s.c2.overload >= DEFEAT_C2_OVERLOAD) return 'c2_overload'
  if (s.turn >= s.scenario.totalTurns) return 'end_integrity'
  return 'other'
}

export function setCoverage(state: GameState, category: LayerCategory, nodeIds: string[]) {
  const layer = state.layers.find((l) => l.category === category)
  if (!layer || layer.maxUnits <= 0) return
  const rule = getLayerRule(category)
  const legal = nodeIds.filter((id) => {
    const n = state.map.nodes.find((x) => x.id === id)
    return n && isEligibleForLayer(category, n)
  })
  layer.coverageNodes = legal.slice(0, rule.maxSlots)
}

export function deployDefault(state: GameState): GameState {
  const next = structuredClone(state)
  next.phase = 'ops'
  next.deploymentDone = true
  return next
}

/**
 * Competent contour: N+W approaches, NW+NE corridors (closes east feed),
 * close/last chance on HQ+power, multi-sensor fan.
 */
export function deploySkilled(state: GameState): GameState {
  const next = deployDefault(state)
  setCoverage(next, 'long', ['n_outer_n', 'n_outer_w'])
  setCoverage(next, 'medium', ['n_transit_nw', 'n_transit_ne'])
  setCoverage(next, 'close', ['n_inner', 'n_obj_hq'])
  setCoverage(next, 'last_chance', ['n_obj_power', 'n_obj_hq'])
  const place: { type: string; node: string }[] = [
    { type: 'radar', node: 'n_outer_n' },
    { type: 'optical', node: 'n_inner' },
    { type: 'acoustic', node: 'n_transit_ne' },
    { type: 'ir', node: 'n_obj_power' },
  ]
  for (const p of place) {
    const sensor = next.sensors.find((s) => s.type === p.type)
    const node = next.map.nodes.find((n) => n.id === p.node)
    if (sensor && node && isEligibleForSensor(node)) sensor.nodeId = p.node
  }
  return next
}

export function deployBad(state: GameState): GameState {
  const next = deployDefault(state)
  setCoverage(next, 'long', ['n_outer_e'])
  setCoverage(next, 'medium', ['n_transit_se'])
  setCoverage(next, 'close', ['n_obj_plant', 'n_obj_plant'])
  setCoverage(next, 'last_chance', ['n_obj_plant'])
  for (const s of next.sensors) s.nodeId = 'n_obj_plant'
  return next
}

export function spend(state: GameState, priority: UpgradeAction[]): GameState {
  const next = structuredClone(state)
  while (next.resources.upgradePoints > 0) {
    let ok = false
    for (const a of priority) {
      if (applyUpgrade(next, a)) {
        ok = true
        break
      }
    }
    if (!ok) break
  }
  next.phase = 'ops'
  return next
}

export type OrderMode = 'none' | 'static' | 'adaptive' | 'wrong' | 'manual_adaptive'

export function pickOrders(
  state: GameState,
  mode: OrderMode,
  staticOrders?: OrderId[],
): OrderId[] {
  if (mode === 'none') return []
  if (mode === 'static') return (staticOrders ?? ['surge_intercept', 'priority_long']).slice(0, 2)
  if (mode === 'wrong') return ['recover_critical', 'hold_last_chance']

  const maxDmg = Math.max(...state.objects.map((o) => o.damageState), 0)

  if (mode === 'manual_adaptive') {
    // Manual: no surge_intercept — use auto_fill + outer bias / recover / ID.
    if (maxDmg >= 45) return ['auto_fill_rest', 'recover_critical']
    if (state.scenario.id === 'lesson_blind_c2') {
      const clutter = state.tracks.some(
        (t) => t.classHypothesis === 'unknown' || t.classHypothesis === 'decoy',
      )
      if (clutter || state.turn <= 10) return ['priority_identify', 'auto_fill_rest']
    }
    return ['auto_fill_rest', 'priority_long']
  }

  // Adaptive rules series
  if (maxDmg >= 45) return ['surge_intercept', 'recover_critical']
  if (state.scenario.id === 'lesson_blind_c2') {
    const clutter = state.tracks.some(
      (t) => t.classHypothesis === 'unknown' || t.classHypothesis === 'decoy',
    )
    if (clutter || state.turn <= 10) return ['priority_identify', 'surge_intercept']
  }
  return ['surge_intercept', 'priority_long']
}

/** Manual staff: force best covering layer on top-priority tracks; skip confident decoys. */
export function applyManualIntents(state: GameState): void {
  const sorted = [...state.tracks].sort((a, b) => b.priority - a.priority)
  const capacity = Math.max(2, Math.floor(state.c2.maxConcurrentAssignments * 0.85))
  let forced = 0

  for (const track of sorted) {
    if (forced >= capacity) break

    if (
      track.classHypothesis === 'decoy' &&
      track.confidence >= 55 &&
      !state.selectedOrderIds.includes('priority_identify')
    ) {
      track.playerIntent = 'skip'
      continue
    }

    const scored = state.layers
      .map((layer) => {
        if (layer.maxUnits <= 0 || layer.readyUnits <= 0) return { layer, score: -1 }
        if (!layer.coverageNodes.includes(track.currentNodeId)) return { layer, score: -1 }
        const kind = state.map.nodes.find((n) => n.id === track.currentNodeId)?.kind
        let score = layer.readyUnits * 3 + layer.killPotential * 0.2
        if (kind === 'outer' && layer.category === 'long') score += 20
        if (kind === 'transit' && (layer.category === 'medium' || layer.category === 'long'))
          score += 16
        if (kind === 'inner' && (layer.category === 'close' || layer.category === 'medium'))
          score += 14
        if (kind === 'object' && (layer.category === 'close' || layer.category === 'last_chance'))
          score += 18
        return { layer, score }
      })
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)

    const best = scored[0]
    if (!best) continue
    track.playerIntent = 'force_layer'
    track.playerLayerId = best.layer.id
    forced += 1
  }
}

export type PlayProfile = {
  label: string
  scenarioId: string
  doctrineId?: DoctrineId
  controlMode?: ControlMode
  deploy: 'default' | 'skilled' | 'bad'
  orders: OrderMode
  staticOrders?: OrderId[]
  upgrades: 'none' | 'open_only' | 'always' | 'iron' | 'train'
  seedOffset?: number
  terrainId?: TerrainId
  layoutId?: LayoutId
  densityId?: DensityId
}

export type PlayRow = {
  label: string
  scenarioId: string
  status: GameState['status']
  reason: string
  turn: number
  integ: number
  maxDmg: number
  leaked: number
  intercepted: number
  spawned: number
  reserve: number
  score: number
}

export function playProfile(p: PlayProfile): PlayRow {
  let s = createInitialState({
    scenarioId: p.scenarioId,
    doctrineId: p.doctrineId,
    controlMode: p.controlMode ?? 'rules',
    terrainId: p.terrainId,
    layoutId: p.layoutId,
    densityId: p.densityId,
    startInSetup: true,
  })
  s =
    p.deploy === 'skilled' ? deploySkilled(s) : p.deploy === 'bad' ? deployBad(s) : deployDefault(s)

  const upPri =
    p.upgrades === 'iron'
      ? ironFirst
      : p.upgrades === 'train'
        ? trainFirst
        : p.upgrades === 'always'
          ? skilledSpend
          : ironFirst

  if (
    p.upgrades === 'open_only' ||
    p.upgrades === 'always' ||
    p.upgrades === 'iron' ||
    p.upgrades === 'train'
  ) {
    s = spend(s, upPri)
  }

  while (s.status === 'running' && s.turn < 28) {
    const orders = pickOrders(s, p.orders, p.staticOrders)
    s.selectedOrderIds = orders
    if ((p.controlMode ?? 'rules') === 'manual') applyManualIntents(s)
    const seed = p.seedOffset != null ? 5000 + p.seedOffset * 7919 + s.turn * 997 : undefined
    s = runTurn(s, seed != null ? { seed } : undefined)
    if (s.phase === 'upgrade') {
      if (p.upgrades === 'always' || p.upgrades === 'iron' || p.upgrades === 'train') {
        s = spend(s, upPri)
      } else {
        s = { ...s, phase: 'ops' }
      }
    }
  }

  return {
    label: p.label,
    scenarioId: p.scenarioId,
    status: s.status,
    reason: endReason(s),
    turn: s.turn,
    integ: +integ(s).toFixed(1),
    maxDmg: +Math.max(...s.objects.map((o) => o.damageState)).toFixed(0),
    leaked: s.funnel.leaked,
    intercepted: s.funnel.intercepted,
    spawned: s.funnel.spawned,
    reserve: s.resources.interceptReserve,
    score: +s.score.toFixed(0),
  }
}
