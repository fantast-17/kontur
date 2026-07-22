/**
 * Simulate a competent staff on Lesson 0: smart deploy + surge orders + upgrades.
 * Run: npx tsx scripts/skilled-play.mts
 */
import { createInitialState } from '../src/engine/createInitialState.ts'
import { runTurn } from '../src/engine/simulation/runTurn.ts'
import {
  deploySkilled,
  pickOrders,
  skilledSpend,
  spend,
  integ,
} from './lib/playtest.ts'

let state = deploySkilled(
  createInitialState({
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    controlMode: 'rules',
    startInSetup: true,
  }),
)

state = spend(state, skilledSpend)

console.log(
  'deploy',
  state.layers.map((l) => `${l.category}:${l.coverageNodes.join('+')}`),
  'sensors',
  state.sensors.map((s) => `${s.type}@${s.nodeId}`),
)

while (state.status === 'running' && state.turn < 28) {
  const orders = pickOrders(state, 'adaptive')
  state.selectedOrderIds = orders
  state = runTurn(state)
  const ready = state.layers.map((l) => l.readyUnits).join('/')
  console.log({
    t: state.turn,
    status: state.status,
    orders: orders.join('+'),
    funnel: `${state.funnel.detected}d/${state.funnel.assigned}a/${state.funnel.intercepted}i/${state.funnel.leaked}L`,
    integ: +integ(state).toFixed(0),
    maxDmg: +Math.max(...state.objects.map((o) => o.damageState)).toFixed(0),
    ready,
    up: state.resources.upgradePoints,
  })
  if (state.phase === 'upgrade') state = spend(state, skilledSpend)
}

console.log('\nRESULT', {
  status: state.status,
  turn: state.turn,
  integ: +integ(state).toFixed(0),
  funnel: state.funnel,
  score: state.score,
})
