import { clamp100, roll, uid } from '../../domain/math'
import type { GameState, GroundConsequence } from '../../domain/types'
import { DEFEAT_C2_OVERLOAD, DEFEAT_CRITICAL_DAMAGE, SCORE_WEIGHTS, VICTORY_MIN_INTEGRITY } from '../../domain/constants'
import { fatigueMod } from '../scoring/chances'

export function resolveLeaksAndObjectDamage(state: GameState, rng: () => number): void {
  for (const threat of state.threats) {
    if (threat.status === 'destroyed' || threat.status === 'leaked') continue

    const node = state.map.nodes.find((n) => n.id === threat.positionNodeId)
    const atTarget =
      threat.pathIndex >= threat.path.length - 1 && node?.kind === 'object'

    // First turn on the object is the last-chance engage window; leak from the second.
    if (!atTarget || threat.turnsAtObjective < 2) continue

    threat.status = 'leaked'
    state.funnel.leaked += 1
    state.score -= SCORE_WEIGHTS.leakedThreats

    const obj = state.objects.find((o) => o.id === threat.targetObjectId)
    if (!obj) continue

    const mitigated = threat.class === 'decoy'
    // Decoys punish shots, not discipline: ignored false targets do not wreck the object.
    const damage = mitigated
      ? 0
      : Math.max(6, threat.damagePotential * (1 - obj.resilience / 180) * 0.62)

    obj.damageState = clamp100(obj.damageState + damage)
    obj.fireRisk = clamp100(obj.fireRisk + (mitigated ? 0 : damage * 0.4))
    if (obj.damageState > 40) obj.downtimeTurns = Math.max(obj.downtimeTurns, 2)

    state.log.push({
      turn: state.turn,
      kind: 'leak',
      message: mitigated
        ? `Ложная цель прошла к «${obj.name}» без ущерба — правильно, что не жгли резерв.`
        : `Прорыв к объекту «${obj.name}»: +${Math.round(damage)} ущерба.`,
      severity: mitigated ? 'info' : 'critical',
    })

    if (!mitigated && (obj.fireRisk > 50 || roll(0.35, rng))) {
      const kind = roll(0.5, rng) ? 'fire' : roll(0.5, rng) ? 'debris' : 'unexploded'
      const c: GroundConsequence = {
        id: uid('gc', rng),
        objectId: obj.id,
        severity: Math.min(100, damage + 10),
        kind,
        unresolvedTurns: kind === 'fire' ? 3 : 2,
      }
      state.consequences.push(c)
      state.score -= SCORE_WEIGHTS.criticalDamageEvents * 0.3
    }
  }
}

export function resolveGroundConsequences(state: GameState): void {
  const recovery = state.teams.find((t) => t.role === 'recovery')
  const capacity = Math.max(
    1,
    Math.floor(
      state.resources.recoveryTeams *
        fatigueMod(recovery?.fatigue ?? 0) *
        (0.5 + (recovery?.training ?? 40) / 200) *
        (state.c2.attentionSplit.recover / 40),
    ),
  )

  let handled = 0
  for (const c of state.consequences) {
    if (handled >= capacity) {
      c.unresolvedTurns += 1
      const obj = state.objects.find((o) => o.id === c.objectId)
      if (obj) obj.damageState = clamp100(obj.damageState + c.severity * 0.08)
      continue
    }
    c.unresolvedTurns -= 1
    handled += 1
    if (c.unresolvedTurns <= 0) {
      state.score += 3
    }
  }
  state.consequences = state.consequences.filter((c) => c.unresolvedTurns > 0)
  state.score -= state.consequences.length * SCORE_WEIGHTS.unresolvedGroundConsequences * 0.1
}

export function updateFatigueAndMorale(state: GameState): void {
  const assignmentsHandled = state.assignments.filter((a) => a.resolved).length
  for (const team of state.teams) {
    team.fatigue = clamp100(
      team.fatigue + state.waveDensity * 0.06 + assignmentsHandled * (team.role === 'c2' ? 0.8 : 0.35),
    )
    if (state.waveDensity < 20) team.fatigue = clamp100(team.fatigue - 2)
    if (state.funnel.intercepted > state.funnel.leaked) {
      team.morale = clamp100(team.morale + 0.4)
    } else if (state.funnel.leaked > 0) {
      team.morale = clamp100(team.morale - 0.8)
    }
  }
}

export function restoreReloadsAndReadiness(state: GameState): void {
  for (const layer of state.layers) {
    if (layer.reloadCounter > 0) {
      layer.reloadCounter -= 1
      if (layer.reloadCounter === 0 && layer.readyUnits < layer.maxUnits) {
        layer.readyUnits += 1
      }
    } else if (layer.readyUnits < layer.maxUnits && state.turn % 2 === 0) {
      layer.readyUnits += 1
    }
  }
  if (state.turn % 3 === 0) {
    state.resources.interceptReserve = Math.min(
      40,
      state.resources.interceptReserve + 2,
    )
  }
}

function layerReadinessAvg(state: GameState): number {
  const active = state.layers.filter((l) => l.maxUnits > 0)
  if (!active.length) return 0
  return active.reduce((s, l) => s + (l.readyUnits / l.maxUnits) * 100, 0) / active.length
}

export function scoreTurn(state: GameState): void {
  const integrity =
    state.objects.reduce((s, o) => s + (100 - o.damageState), 0) / Math.max(1, state.objects.length)
  const readiness = layerReadinessAvg(state)

  state.lastMetrics = {
    detectionScore: state.funnel.spawned
      ? (state.funnel.detected / state.funnel.spawned) * 100
      : 0,
    classificationScore: state.funnel.detected
      ? (state.funnel.classified / Math.max(1, state.funnel.detected)) * 100
      : 0,
    trackingScore: state.funnel.classified
      ? (state.funnel.tracked / Math.max(1, state.funnel.classified)) * 100
      : 0,
    assignmentScore: state.funnel.tracked
      ? (state.funnel.assigned / Math.max(1, state.funnel.tracked)) * 100
      : 0,
    interceptScore: state.funnel.assigned
      ? (state.funnel.intercepted / Math.max(1, state.funnel.assigned)) * 100
      : 0,
    leakScore: state.funnel.spawned
      ? (state.funnel.leaked / state.funnel.spawned) * 100
      : 0,
    recoveryScore: Math.max(0, 100 - state.consequences.length * 20),
    c2Load: state.c2.overload,
  }

  state.score += integrity * 0.02 + readiness * 0.01
}

export function checkMissionEnd(state: GameState): void {
  const integrity =
    state.objects.reduce((s, o) => s + (100 - o.damageState), 0) / Math.max(1, state.objects.length)
  const maxDamage = Math.max(...state.objects.map((o) => o.damageState), 0)

  if (maxDamage >= DEFEAT_CRITICAL_DAMAGE || state.c2.overload >= DEFEAT_C2_OVERLOAD) {
    state.status = 'defeat'
    state.phase = 'debrief'
    state.log.push({
      turn: state.turn,
      kind: 'defeat',
      message:
        maxDamage >= DEFEAT_CRITICAL_DAMAGE
          ? 'Поражение: критический объект выведен из строя.'
          : 'Поражение: коллапс C2 от перегрузки.',
      severity: 'critical',
    })
    return
  }

  if (state.turn >= state.scenario.totalTurns) {
    const readiness = layerReadinessAvg(state)
    const winIntegrity =
      state.scenario.objectives.find((o) => o.kind === 'min_integrity')?.threshold ??
      VICTORY_MIN_INTEGRITY
    const winReadiness =
      state.scenario.objectives.find((o) => o.kind === 'min_readiness')?.threshold ?? 40
    if (integrity >= winIntegrity && readiness >= winReadiness) {
      state.status = 'victory'
      state.score += SCORE_WEIGHTS.infrastructureIntegrity * integrity
    } else {
      state.status = 'defeat'
    }
    state.phase = 'debrief'
    const failWhy =
      integrity < winIntegrity
        ? `целостность ${Math.round(integrity)}% < ${winIntegrity}%`
        : `готовность эшелонов ${Math.round(readiness)}% < ${winReadiness}%`
    state.log.push({
      turn: state.turn,
      kind: state.status,
      message:
        state.status === 'victory'
          ? `Миссия выполнена. Целостность ${Math.round(integrity)}% (порог ${winIntegrity}%).`
          : `Миссия провалена: ${failWhy}.`,
      severity: state.status === 'victory' ? 'info' : 'critical',
    })
  }
}
