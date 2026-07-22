/**
 * AFK vs intended-play profiles for lessons 1–3.
 * Run: npx tsx scripts/lesson-balance.mts
 */
import { createInitialState } from '../src/engine/createInitialState.ts'
import { runTurn } from '../src/engine/simulation/runTurn.ts'
import { applyUpgrade } from '../src/engine/systems/upgrades.ts'
import { DEFEAT_C2_OVERLOAD, DEFEAT_CRITICAL_DAMAGE } from '../src/domain/constants.ts'
import type { DoctrineId, GameState, UpgradeAction } from '../src/domain/types.ts'
import type { OrderId } from '../src/data/orders/catalog.ts'

function deploy(state: GameState): GameState {
  const next = structuredClone(state)
  next.phase = 'ops'
  next.deploymentDone = true
  return next
}

function integ(s: GameState) {
  return s.objects.reduce((a, o) => a + (100 - o.damageState), 0) / Math.max(1, s.objects.length)
}

function spend(state: GameState, priority: UpgradeAction[]): GameState {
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

type PlayResult = {
  label: string
  scenarioId: string
  status: GameState['status']
  reason: string
  integ: number
}

function play(
  scenarioId: string,
  label: string,
  opts: {
    doctrineId?: DoctrineId
    orders: OrderId[]
    upgrades: UpgradeAction[]
    spendOpen?: boolean
  },
): PlayResult {
  let s = deploy(
    createInitialState({
      scenarioId,
      doctrineId: opts.doctrineId,
      controlMode: 'rules',
      startInSetup: true,
    }),
  )
  if (opts.spendOpen) s = spend(s, opts.upgrades)

  while (s.status === 'running' && s.turn < 24) {
    s.selectedOrderIds = opts.orders
    s = runTurn(s)
    if (s.phase === 'upgrade') s = spend(s, opts.upgrades)
  }

  const reason =
    s.status !== 'defeat'
      ? s.status
      : Math.max(...s.objects.map((o) => o.damageState)) >= DEFEAT_CRITICAL_DAMAGE
        ? 'critical_object'
        : s.c2.overload >= DEFEAT_C2_OVERLOAD
          ? 'c2_overload'
          : s.turn >= s.scenario.totalTurns
            ? 'end_integrity'
            : 'other'

  const result: PlayResult = {
    label,
    scenarioId,
    status: s.status,
    reason,
    integ: +integ(s).toFixed(1),
  }

  console.log({
    ...result,
    turn: s.turn,
    maxDmg: +Math.max(...s.objects.map((o) => o.damageState)).toFixed(0),
    c2: +s.c2.overload.toFixed(0),
    tracks: s.tracks.length,
    funnel: `${s.funnel.spawned}s/${s.funnel.detected}d/${s.funnel.intercepted}i/${s.funnel.leaked}L`,
    reserve: s.resources.interceptReserve,
  })
  return result
}

const trainFirst: UpgradeAction[] = [
  'train_intercept_teams',
  'train_sensor_teams',
  'train_intercept_teams',
  'train_c2_teams',
  'improve_fusion',
  'increase_layer_readiness',
]
const ironFirst: UpgradeAction[] = [
  'increase_layer_readiness',
  'expand_sensor_coverage',
  'train_intercept_teams',
  'train_sensor_teams',
]

console.log('thresholds', { DEFEAT_CRITICAL_DAMAGE, DEFEAT_C2_OVERLOAD })

console.log('\n=== Lesson 1 object_only (trap: usually lose by end) ===')
const l1 = play('lesson_object_only', 'fortress surge', {
  doctrineId: 'object_fortress',
  orders: ['surge_intercept', 'recover_critical'],
  upgrades: ironFirst,
  spendOpen: true,
})

console.log('\n=== Lesson 2 no_training (train should beat iron) ===')
const l2Iron = play('lesson_no_training', 'WRONG: iron first', {
  doctrineId: 'balanced_sop',
  orders: ['surge_intercept', 'priority_long'],
  upgrades: ironFirst,
  spendOpen: true,
})
const l2Train = play('lesson_no_training', 'RIGHT: train first', {
  doctrineId: 'balanced_sop',
  orders: ['surge_intercept', 'priority_long'],
  upgrades: trainFirst,
  spendOpen: true,
})

console.log('\n=== Lesson 3 blind_c2 (decoy discipline should beat spray) ===')
const l3Spray = play('lesson_blind_c2', 'WRONG: spray (fortress never skips decoys)', {
  doctrineId: 'object_fortress',
  orders: ['surge_intercept', 'priority_long'],
  upgrades: ironFirst,
  spendOpen: true,
})
const l3Right = play('lesson_blind_c2', 'RIGHT: skeptic + identify + surge', {
  doctrineId: 'decoy_skeptic',
  orders: ['priority_identify', 'surge_intercept'],
  upgrades: trainFirst,
  spendOpen: true,
})
const l3NoId = play('lesson_blind_c2', 'WEAK: skeptic + surge + long (no ID)', {
  doctrineId: 'decoy_skeptic',
  orders: ['surge_intercept', 'priority_long'],
  upgrades: trainFirst,
  spendOpen: true,
})

const checks = [
  { ok: l1.status === 'defeat', msg: 'L1 fortress should lose' },
  { ok: l2Iron.status === 'defeat', msg: 'L2 iron-first should lose' },
  { ok: l2Train.status === 'victory', msg: 'L2 train-first should win' },
  { ok: l2Train.integ > l2Iron.integ + 8, msg: 'L2 train integ clearly above iron' },
  { ok: l3Spray.status === 'defeat', msg: 'L3 spray should lose' },
  { ok: l3Right.status === 'victory', msg: 'L3 skeptic+identify should win' },
  { ok: l3Right.integ > l3Spray.integ, msg: 'L3 skeptic integ above spray' },
  {
    ok: l3NoId.status === 'defeat' || l3Right.integ > l3NoId.integ + 3,
    msg: 'L3 identify series beats no-ID',
  },
]

let failed = 0
console.log('\n=== Pedagogy checks ===')
for (const c of checks) {
  console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.msg}`)
  if (!c.ok) failed++
}
if (failed) {
  console.error(`\n${failed} pedagogy check(s) failed`)
  process.exit(1)
}
console.log('\nAll pedagogy checks passed')
