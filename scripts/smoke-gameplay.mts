/**
 * Headless gameplay smoke: setup → deploy → turns → end.
 * Run: npx tsx scripts/smoke-gameplay.mts
 */
import { createInitialState } from '../src/engine/createInitialState.ts'
import { runTurn } from '../src/engine/simulation/runTurn.ts'
import { ALL_SCENARIOS } from '../src/data/scenarios/catalog.ts'
import { getLayerRule, isEligibleForLayer, isEligibleForSensor } from '../src/data/deployment/rules.ts'
import type { GameState, LayerCategory } from '../src/domain/types.ts'

type CaseResult = {
  name: string
  ok: boolean
  detail: string
}

function avgIntegrity(state: GameState): number {
  const objs = state.objects
  if (!objs.length) return 0
  return objs.reduce((s, o) => s + (100 - o.damageState), 0) / objs.length
}

function deployDefault(state: GameState): GameState {
  const next = structuredClone(state)
  next.phase = 'ops'
  next.deploymentDone = false

  // Place first sensor on first eligible node if needed
  const eligible = next.map.nodes.filter(isEligibleForSensor)
  if (eligible.length && next.sensors[0]) {
    next.sensors[0].nodeId = eligible[0].id
  }

  // Ensure each layer has legal coverage within slot budgets
  for (const layer of next.layers) {
    const rule = getLayerRule(layer.category as LayerCategory)
    const candidates = next.map.nodes
      .filter((n) => isEligibleForLayer(layer.category, n))
      .map((n) => n.id)
    const kept = layer.coverageNodes.filter((id) => candidates.includes(id)).slice(0, rule.maxSlots)
    if (kept.length < rule.minSlots) {
      for (const id of candidates) {
        if (kept.length >= rule.minSlots) break
        if (!kept.includes(id)) kept.push(id)
      }
    }
    layer.coverageNodes = kept.slice(0, rule.maxSlots)
  }

  next.deploymentDone = true
  return next
}

function runScenario(
  scenarioId: string,
  opts: {
    terrainId?: GameState['terrainId']
    layoutId?: GameState['layoutId']
    densityId?: GameState['densityId']
    doctrineId?: GameState['doctrineId']
    controlMode?: GameState['controlMode']
    maxTurns?: number
  } = {},
): CaseResult {
  const name = `${scenarioId} / ${opts.terrainId ?? 'default'} / ${opts.controlMode ?? 'rules'}`
  try {
    let state = createInitialState({
      scenarioId,
      startInSetup: true,
      ...opts,
    })

    if (state.phase !== 'setup') {
      return { name, ok: false, detail: `expected setup, got ${state.phase}` }
    }
    if (state.scenario.id !== scenarioId) {
      return { name, ok: false, detail: `scenario mismatch: ${state.scenario.id}` }
    }

    state = deployDefault(state)
    if (!state.deploymentDone || state.phase !== 'ops') {
      return { name, ok: false, detail: 'deploy failed' }
    }

    // Coverage budgets
    for (const layer of state.layers) {
      const rule = getLayerRule(layer.category)
      if (layer.coverageNodes.length < rule.minSlots || layer.coverageNodes.length > rule.maxSlots) {
        return {
          name,
          ok: false,
          detail: `${layer.category} slots ${layer.coverageNodes.length} outside ${rule.minSlots}-${rule.maxSlots}`,
        }
      }
      for (const id of layer.coverageNodes) {
        const node = state.map.nodes.find((n) => n.id === id)
        if (!node || !isEligibleForLayer(layer.category, node)) {
          return { name, ok: false, detail: `${layer.category} illegal coverage ${id}` }
        }
      }
    }

    const maxTurns = opts.maxTurns ?? 20
    let turns = 0
    while (state.status === 'running' && turns < maxTurns) {
      const before = state.turn
      state = runTurn(state)
      turns++
      if (state.turn === before && state.status === 'running') {
        return { name, ok: false, detail: `turn did not advance at ${before}` }
      }
      // Handle upgrade phase if present
      if (state.phase === 'upgrade' && state.status === 'running') {
        state = { ...state, phase: 'ops' }
      }
    }

    const integrity = avgIntegrity(state).toFixed(1)
    const detail = `status=${state.status} turn=${state.turn} integrity≈${integrity} tracks=${state.tracks.length} funnel=${state.funnel.detected}d/${state.funnel.intercepted}i/${state.funnel.leaked}L`
    // AFK rules run must survive early waves — turn-3 wipe was the regression we fixed.
    const minTurns = scenarioId === 'tutorial_01' && opts.controlMode !== 'manual' ? 6 : 3
    const ok =
      state.turn >= minTurns &&
      state.funnel.detected > 0 &&
      (state.status === 'victory' ||
        state.status === 'defeat' ||
        (state.status === 'running' && state.turn > 0))

    return { name, ok, detail }
  } catch (e) {
    return { name, ok: false, detail: e instanceof Error ? e.message : String(e) }
  }
}

function assertGuardrails(): CaseResult[] {
  const results: CaseResult[] = []

  // Engine gates on deploymentDone (same as store NEXT_TURN).
  let state = createInitialState({ scenarioId: 'tutorial_01', startInSetup: true })
  state = { ...state, phase: 'ops', deploymentDone: false }
  const blocked = runTurn(state)
  results.push({
    name: 'guard: no turn before deploy',
    ok: blocked.turn === state.turn && blocked.status === 'running',
    detail: `turn stayed ${blocked.turn}, status ${blocked.status}`,
  })

  // Setup selections preserve env
  state = createInitialState({
    scenarioId: 'lesson_object_only',
    terrainId: 'port',
    layoutId: 'coastal',
    densityId: 'dense',
    doctrineId: 'object_fortress',
    controlMode: 'manual',
    startInSetup: true,
  })
  results.push({
    name: 'guard: setup options stick',
    ok:
      state.terrainId === 'port' &&
      state.layoutId === 'coastal' &&
      state.densityId === 'dense' &&
      state.doctrineId === 'object_fortress' &&
      state.controlMode === 'manual' &&
      state.phase === 'setup',
    detail: `${state.terrainId}/${state.layoutId}/${state.densityId}/${state.doctrineId}/${state.controlMode}/${state.phase}`,
  })

  return results
}

const cases: CaseResult[] = [
  ...assertGuardrails(),
  ...ALL_SCENARIOS.map((s) => runScenario(s.id, { maxTurns: 24 })),
  runScenario('tutorial_01', {
    terrainId: 'urban',
    layoutId: 'spread',
    densityId: 'sparse',
    controlMode: 'manual',
    maxTurns: 18,
  }),
  runScenario('lesson_blind_c2', {
    terrainId: 'port',
    layoutId: 'coastal',
    densityId: 'dense',
    controlMode: 'rules',
    maxTurns: 18,
  }),
  runScenario('lesson_no_training', {
    terrainId: 'industrial',
    layoutId: 'axis',
    densityId: 'normal',
    doctrineId: 'echelon_first',
    maxTurns: 18,
  }),
]

const failed = cases.filter((c) => !c.ok)
for (const c of cases) {
  console.log(`${c.ok ? 'PASS' : 'FAIL'}  ${c.name}`)
  console.log(`       ${c.detail}`)
}
console.log(`\n${cases.length - failed.length}/${cases.length} passed`)
if (failed.length) process.exit(1)
