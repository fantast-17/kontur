import type { GameState } from '../../domain/types'
import { createRng } from '../../domain/math'
import { spawnWaveUnits, moveThreats } from '../systems/threats'
import {
  updateSensorObservations,
  fuseObservationsIntoTracks,
  classifyTracks,
  predictThreatPaths,
} from '../systems/sensors'
import {
  computeC2Load,
  assignLayersToTracks,
  resolveInterceptAttempts,
} from '../systems/c2'
import {
  resolveLeaksAndObjectDamage,
  resolveGroundConsequences,
  updateFatigueAndMorale,
  restoreReloadsAndReadiness,
  scoreTurn,
  checkMissionEnd,
} from '../systems/consequences'
import { maybeGrantUpgradePhase } from '../systems/upgrades'
import { applyOrdersToState } from '../systems/orders'

export type RunTurnOptions = {
  seed?: number
}

/**
 * One discrete ops turn (staff loop):
 * apply orders → spawn → sense → fuse → classify → predict → C2 → intercept → move → consequences.
 *
 * Sense/engage before movement so a new wave on an approach can be seen and fought
 * on the same turn — otherwise threats skip the entry sensor and collapse the lesson.
 */
export function runTurn(state: GameState, options: RunTurnOptions = {}): GameState {
  if (
    state.status !== 'running' ||
    state.phase === 'debrief' ||
    state.phase === 'setup' ||
    !state.deploymentDone
  ) {
    return state
  }

  if (state.phase === 'upgrade') {
    state.phase = 'ops'
  }

  const next: GameState = structuredClone(state)
  next.turn += 1

  // Restore baseline capacity before order bonuses
  next.c2.maxConcurrentAssignments = next.baseMaxAssignments

  applyOrdersToState(next)

  const baseSeed = options.seed ?? 1000 + next.turn * 997 + next.funnel.spawned * 13
  // Separate streams: spawn uid/pick must not poison detect/intercept rolls.
  const spawnRng = createRng(baseSeed)
  const senseRng = createRng(baseSeed + 17_411)
  const combatRng = createRng(baseSeed + 31_337)

  // Keep player intents; clear only engine assignment locks
  for (const t of next.tracks) t.assignedLayerId = undefined

  spawnWaveUnits(next, spawnRng)
  updateSensorObservations(next, senseRng)
  fuseObservationsIntoTracks(next)
  classifyTracks(next, senseRng)
  predictThreatPaths(next)
  computeC2Load(next)
  assignLayersToTracks(next)
  resolveInterceptAttempts(next, combatRng)
  moveThreats(next)
  resolveLeaksAndObjectDamage(next, combatRng)
  resolveGroundConsequences(next)
  updateFatigueAndMorale(next)
  restoreReloadsAndReadiness(next)
  scoreTurn(next)
  checkMissionEnd(next)

  if (next.status === 'running') {
    maybeGrantUpgradePhase(next)
  }

  return next
}
