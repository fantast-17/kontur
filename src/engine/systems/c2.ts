import { roll } from '../../domain/math'
import type { Assignment, GameState, InterceptorLayer, Track } from '../../domain/types'
import { getDoctrine } from '../../data/doctrines/presets'
import { assignmentQuality, fatigueMod, interceptChance } from '../scoring/chances'

function layerTick(state: GameState): number {
  return state.turn * 100 + state.assignments.length
}

function doctrineFit(layer: InterceptorLayer, track: Track): number {
  if (track.classHypothesis === 'unknown') return 40
  if (layer.doctrineBias.includes(track.classHypothesis)) return 85
  if (layer.category === 'last_chance') return 55
  return 35
}

function layerPreference(layer: InterceptorLayer, track: Track, state: GameState): number {
  if (layer.maxUnits <= 0) return -1
  const node = track.currentNodeId
  if (!layer.coverageNodes.includes(node)) return -1
  if (layer.readyUnits <= 0) return -1

  const doctrine = getDoctrine(state.doctrineId)
  const effects = state.activeOrderEffects
  const nodeKind = state.map.nodes.find((n) => n.id === node)?.kind
  let tierBonus =
    doctrine.layerBias[layer.category] + (effects.layerBiasDelta?.[layer.category] ?? 0)

  if (nodeKind === 'outer' || nodeKind === 'transit') {
    if (layer.category === 'long') tierBonus += 10
    if (layer.category === 'medium') tierBonus += 6
  } else if (nodeKind === 'inner') {
    if (layer.category === 'medium' || layer.category === 'close') tierBonus += 8
  } else if (nodeKind === 'object') {
    if (layer.category === 'close' || layer.category === 'last_chance') tierBonus += 10
  }

  if (effects.holdLastChance && layer.category === 'last_chance' && nodeKind !== 'object') {
    tierBonus -= 35
  }

  let score = doctrineFit(layer, track) + tierBonus + layer.readyUnits * 3
  if (track.classHypothesis === 'unknown') {
    score -= doctrine.unknownEngagePenalty
  }
  return score
}

function createAssignment(
  state: GameState,
  track: Track,
  layer: InterceptorLayer,
  quality: number,
): boolean {
  // Reserve shot now so C2 cannot over-assign a depleted echelon in the same turn.
  if (layer.readyUnits <= 0 || layer.maxUnits <= 0 || state.resources.interceptReserve <= 0) {
    return false
  }
  layer.readyUnits -= 1
  layer.reloadCounter = layer.reloadTurns
  state.resources.interceptReserve -= 1

  const assignment: Assignment = {
    id: `asn_${track.id}_${layerTick(state)}`,
    trackId: track.id,
    threatId: track.threatId,
    layerId: layer.id,
    quality: quality * 100,
    resolved: false,
  }
  state.assignments.push(assignment)
  track.assignedLayerId = layer.id
  state.funnel.assigned += 1
  const threat = state.threats.find((t) => t.id === track.threatId)
  if (threat && threat.status !== 'destroyed') threat.status = 'engaged'
  return true
}

export function computeC2Load(state: GameState): void {
  const doctrine = getDoctrine(state.doctrineId)
  const activeTracks = state.tracks.filter((t) => {
    const threat = state.threats.find((x) => x.id === t.threatId)
    if (!threat || threat.status === 'destroyed' || threat.status === 'leaked') return false
    // Identified decoys that doctrine would skip do not clutter the desk.
    // priority_identify lowers the skip bar — doctrine alone is slower.
    const idBoost = state.selectedOrderIds.includes('priority_identify') ? 16 : 0
    if (
      t.classHypothesis === 'decoy' &&
      t.confidence >= doctrine.decoySkipConfidence - idBoost &&
      state.learning.doctrineMaturity >= Math.max(0, doctrine.decoySkipMaturity - idBoost)
    ) {
      return false
    }
    return true
  }).length
  const capacity = state.c2.maxConcurrentAssignments
  // Wave density and latency stress the desk; tracks matter, but must not auto-fail lessons.
  const raw =
    (activeTracks / Math.max(1, capacity)) * 28 +
    state.waveDensity * 0.28 +
    state.c2.latencyBase * 0.15
  state.c2.overload = Math.min(100, raw)
}

export function assignLayersToTracks(state: GameState): void {
  state.assignments = state.assignments.filter((a) => !a.resolved)
  const c2Team = state.teams.find((t) => t.role === 'c2')
  const doctrine = getDoctrine(state.doctrineId)
  const effects = state.activeOrderEffects
  const attention = state.c2.attentionBudget * (state.c2.attentionSplit.assign / 100)
  // Keep a usable floor: early waves must be engageable, or the contour never forms.
  const maxAssign = Math.max(
    2,
    Math.floor(
      state.c2.maxConcurrentAssignments *
        (0.55 + attention / 180) *
        fatigueMod(c2Team?.fatigue ?? 0) *
        (1 - state.c2.overload / 220),
    ),
  )

  const sorted = [...state.tracks].sort((a, b) => b.priority - a.priority)
  let assigned = 0
  const autoFill =
    state.controlMode === 'rules' || Boolean(effects.autoFillUnassigned)

  for (const track of sorted) {
    if (assigned >= maxAssign) break
    if (track.assignedLayerId) continue

    if (track.playerIntent === 'skip') {
      state.log.push({
        turn: state.turn,
        kind: 'exception_skip',
        message: `Исключение: трек ${track.id.replace('trk_', 'T-')} — не назначать.`,
        severity: 'info',
      })
      continue
    }

    const skipBelow = effects.skipUncertainBelow ?? 0
    if (
      track.playerIntent === 'auto' &&
      skipBelow > 0 &&
      (track.confidence < skipBelow || track.classHypothesis === 'unknown')
    ) {
      continue
    }

    const idBoost = state.selectedOrderIds.includes('priority_identify') ? 16 : 0
    if (
      track.classHypothesis === 'decoy' &&
      track.confidence >= doctrine.decoySkipConfidence - idBoost &&
      state.learning.doctrineMaturity >= Math.max(0, doctrine.decoySkipMaturity - idBoost) &&
      track.playerIntent === 'auto'
    ) {
      const decoy = state.threats.find((t) => t.id === track.threatId)
      if (decoy && decoy.status !== 'destroyed' && decoy.status !== 'leaked') {
        decoy.status = 'destroyed'
        state.score += 3
      }
      state.log.push({
        turn: state.turn,
        kind: 'doctrine_skip',
        message: `Доктрина «${doctrine.shortLabel}»: ${track.id.replace('trk_', 'T-')} опознан как ложный — снят, резерв сохранён.`,
        severity: 'info',
      })
      state.tracks = state.tracks.filter((t) => t.id !== track.id)
      continue
    }

    // Manual / exception: forced layer
    if (track.playerIntent === 'force_layer' && track.playerLayerId) {
      const layer = state.layers.find((l) => l.id === track.playerLayerId)
      if (layer && layer.readyUnits > 0 && layer.maxUnits > 0) {
        const quality = assignmentQuality({
          doctrineFit: doctrineFit(layer, track) + state.c2.doctrineLevel * 0.15,
          currentAssignments: assigned,
          maxAssignments: maxAssign,
          trackQuality: track.confidence,
          teamDiscipline: c2Team?.discipline ?? 50,
        })
        if (createAssignment(state, track, layer, quality)) assigned += 1
        continue
      }
    }

    // Rules mode or auto-fill: doctrine picks layer
    if (!autoFill && track.playerIntent === 'auto') {
      continue
    }

    const scored = state.layers
      .map((layer) => ({ layer, score: layerPreference(layer, track, state) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)

    const best = scored[0]
    if (!best) continue

    if (
      track.classHypothesis === 'unknown' &&
      doctrine.unknownEngagePenalty >= 20 &&
      track.confidence < 40 &&
      track.playerIntent === 'auto'
    ) {
      continue
    }

    const quality = assignmentQuality({
      doctrineFit: doctrineFit(best.layer, track) + state.c2.doctrineLevel * 0.15,
      currentAssignments: assigned,
      maxAssignments: maxAssign,
      trackQuality: track.confidence,
      teamDiscipline: c2Team?.discipline ?? 50,
    })

    if (createAssignment(state, track, best.layer, quality)) assigned += 1
  }
}

export function resolveInterceptAttempts(state: GameState, rng: () => number): void {
  const interceptTeam = state.teams.find((t) => t.role === 'intercept')

  for (const assignment of state.assignments) {
    if (assignment.resolved) continue
    const layer = state.layers.find((l) => l.id === assignment.layerId)
    const track = state.tracks.find((t) => t.id === assignment.trackId)
    const threat = state.threats.find((t) => t.id === assignment.threatId)
    if (!layer || !track || !threat || threat.status === 'destroyed' || threat.status === 'leaked') {
      // Shot was reserved at assign time — refund if the target is already gone.
      if (layer && threat && (threat.status === 'destroyed' || threat.status === 'leaked')) {
        layer.readyUnits = Math.min(layer.maxUnits, layer.readyUnits + 1)
        state.resources.interceptReserve = Math.min(40, state.resources.interceptReserve + 1)
      }
      assignment.resolved = true
      assignment.success = false
      continue
    }

    const nodeKind = state.map.nodes.find((n) => n.id === threat.positionNodeId)?.kind
    const distancePenalty =
      nodeKind === 'object' ? 0.25 : nodeKind === 'inner' ? 0.15 : nodeKind === 'transit' ? 0.08 : 0.05

    // Readiness for chance: include the reserved shot (already deducted).
    const readinessPct =
      ((layer.readyUnits + 1) / Math.max(1, layer.maxUnits)) * 100

    const chance = interceptChance({
      assignmentQuality: assignment.quality,
      layerReadiness: readinessPct,
      distancePenalty,
      guidanceQuality: layer.guidanceQuality,
      trackQuality: track.confidence,
      targetManeuver: threat.maneuverClass,
      killPotential: layer.killPotential,
      operatorTraining: (interceptTeam?.training ?? 50) * fatigueMod(interceptTeam?.fatigue ?? 0),
      finalNoise: state.environmentPenalty * 0.5 + state.c2.overload * 0.2,
    })

    const success = roll(chance, rng)
    assignment.resolved = true
    assignment.success = success

    if (success) {
      threat.status = 'destroyed'
      state.funnel.intercepted += 1
      if (threat.class === 'decoy') {
        // Hitting a decoy burns an extra magazine — tax for undisciplined fire.
        state.resources.interceptReserve = Math.max(0, state.resources.interceptReserve - 1)
        state.score += 2
        state.log.push({
          turn: state.turn,
          kind: 'intercept_ok',
          message: `${layer.name}: сбил ложную цель (${Math.round(chance * 100)}%) — лишний расход резерва.`,
          severity: 'warn',
        })
      } else {
        state.score += 10
        state.learning.videoDataset = Math.min(100, state.learning.videoDataset + 1.5)
        state.log.push({
          turn: state.turn,
          kind: 'intercept_ok',
          message: `${layer.name}: перехват успешен (${Math.round(chance * 100)}%).`,
          severity: 'info',
        })
      }
    } else {
      track.assignedLayerId = undefined
      state.log.push({
        turn: state.turn,
        kind: 'intercept_fail',
        message: `${layer.name}: срыв наведения (${Math.round(chance * 100)}%).`,
        severity: 'warn',
      })
    }
  }
}
