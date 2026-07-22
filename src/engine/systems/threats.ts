import { DEFAULT_SIGNATURES, THREAT_DEFAULTS } from '../../domain/constants'
import { pick, uid } from '../../domain/math'
import type { GameState, Threat, ThreatClass } from '../../domain/types'

function shortestPath(
  state: GameState,
  fromId: string,
  toId: string,
): string[] {
  if (fromId === toId) return [fromId]
  const adj = new Map<string, string[]>()
  for (const e of state.map.edges) {
    if (!adj.has(e.from)) adj.set(e.from, [])
    if (!adj.has(e.to)) adj.set(e.to, [])
    adj.get(e.from)!.push(e.to)
    adj.get(e.to)!.push(e.from)
  }
  const queue = [fromId]
  const prev = new Map<string, string | null>([[fromId, null]])
  while (queue.length) {
    const cur = queue.shift()!
    if (cur === toId) break
    for (const n of adj.get(cur) ?? []) {
      if (!prev.has(n)) {
        prev.set(n, cur)
        queue.push(n)
      }
    }
  }
  if (!prev.has(toId)) return [fromId]
  const path: string[] = []
  let c: string | null = toId
  while (c) {
    path.unshift(c)
    c = prev.get(c) ?? null
  }
  return path
}

export function spawnWaveUnits(state: GameState, rng: () => number): void {
  const wave = state.scenario.threatSchedule.find((w) => w.turn === state.turn)
  if (!wave) {
    state.waveDensity = Math.max(0, state.waveDensity - 8)
    return
  }

  state.waveDensity = wave.densityHint
  const objects = state.objects.filter((o) => o.damageState < 100)

  for (let i = 0; i < wave.count; i++) {
    const threatClass = pick(wave.classes, rng) as ThreatClass
    const entry = pick(wave.preferredEntryNodes, rng)
    const target = pick(objects.length ? objects : state.objects, rng)
    const defaults = THREAT_DEFAULTS[threatClass]
    const path = shortestPath(state, entry, target.nodeId)

    const threat: Threat = {
      id: uid('thr', rng),
      class: threatClass,
      positionNodeId: entry,
      path,
      pathIndex: 0,
      targetObjectId: target.id,
      speedClass: defaults.speedClass,
      maneuverClass: defaults.maneuverClass,
      signature: { ...DEFAULT_SIGNATURES[threatClass] },
      hp: defaults.hp,
      damagePotential: defaults.damagePotential,
      altitudeState: threatClass === 'small_quiet' ? 'nap' : 'low',
      status: 'hidden',
      turnsAtObjective: 0,
    }
    state.threats.push(threat)
    state.funnel.spawned += 1
  }

  state.log.push({
    turn: state.turn,
    kind: 'spawn',
    message: `Волна: +${wave.count} целей (плотность ${wave.densityHint}).`,
    severity: wave.densityHint >= 70 ? 'warn' : 'info',
  })
}

export function moveThreats(state: GameState): void {
  for (const threat of state.threats) {
    if (threat.status === 'destroyed' || threat.status === 'leaked') continue

    // One node per turn so each echelon gets a real engage window.
    // Speed still matters via intercept/maneuver scoring — not by skipping the medium belt.
    if (threat.pathIndex < threat.path.length - 1) {
      threat.pathIndex += 1
      threat.positionNodeId = threat.path[threat.pathIndex]!
    }

    const node = state.map.nodes.find((n) => n.id === threat.positionNodeId)
    const atObjective =
      threat.pathIndex >= threat.path.length - 1 && node?.kind === 'object'
    if (atObjective) {
      threat.turnsAtObjective += 1
    }
  }
}
