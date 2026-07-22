import { useReducer, useCallback } from 'react'
import type {
  ControlMode,
  DensityId,
  DoctrineId,
  GameState,
  LayerCategory,
  LayoutId,
  PlayerTrackIntent,
  TerrainId,
  UpgradeAction,
} from '../domain/types'
import { createInitialState } from '../engine/createInitialState'
import { runTurn } from '../engine/simulation/runTurn'
import { applyUpgrade } from '../engine/systems/upgrades'
import { getDoctrine } from '../data/doctrines/presets'
import { MAX_ORDERS_PER_TURN, type OrderId } from '../data/orders/catalog'
import {
  getLayerRule,
  isEligibleForLayer,
  isEligibleForSensor,
  siteRoleLabel,
} from '../data/deployment/rules'

type Action =
  | { type: 'RESET_TO_SETUP' }
  | { type: 'SELECT_SCENARIO'; scenarioId: string }
  | { type: 'SELECT_DOCTRINE'; doctrineId: DoctrineId }
  | { type: 'SELECT_CONTROL_MODE'; controlMode: ControlMode }
  | { type: 'SELECT_TERRAIN'; terrainId: TerrainId }
  | { type: 'SELECT_LAYOUT'; layoutId: LayoutId }
  | { type: 'SELECT_DENSITY'; densityId: DensityId }
  | { type: 'START_MISSION' }
  | { type: 'NEXT_TURN' }
  | { type: 'TOGGLE_ORDER'; orderId: OrderId }
  | { type: 'SET_TRACK_INTENT'; trackId: string; intent: PlayerTrackIntent; layerId?: string }
  | { type: 'UPGRADE'; action: UpgradeAction }
  | { type: 'RESUME_OPS' }
  | { type: 'TOGGLE_DEBUG' }
  | { type: 'MOVE_SENSOR'; sensorId: string; nodeId: string }
  | { type: 'TOGGLE_LAYER_COVERAGE'; category: LayerCategory; nodeId: string }
  | { type: 'CONFIRM_DEPLOYMENT' }

function envOpts(state: GameState) {
  return {
    terrainId: state.terrainId,
    layoutId: state.layoutId,
    densityId: state.densityId,
  }
}

function canDeploy(state: GameState): boolean {
  return state.phase === 'ops' && state.turn === 0 && !state.deploymentDone && state.status === 'running'
}

function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'RESET_TO_SETUP':
      return createInitialState({
        scenarioId: state.scenario.id,
        doctrineId: state.doctrineId,
        controlMode: state.controlMode,
        ...envOpts(state),
        revealThreatsForDebug: state.revealThreatsForDebug,
        startInSetup: true,
      })
    case 'SELECT_SCENARIO':
      return createInitialState({
        scenarioId: action.scenarioId,
        controlMode: state.controlMode,
        layoutId: state.layoutId,
        densityId: state.densityId,
        revealThreatsForDebug: state.revealThreatsForDebug,
        startInSetup: true,
      })
    case 'SELECT_DOCTRINE': {
      if (state.doctrineLocked) return state
      return createInitialState({
        scenarioId: state.scenario.id,
        doctrineId: action.doctrineId,
        controlMode: state.controlMode,
        ...envOpts(state),
        revealThreatsForDebug: state.revealThreatsForDebug,
        startInSetup: true,
      })
    }
    case 'SELECT_CONTROL_MODE': {
      const next = structuredClone(state)
      next.controlMode = action.controlMode
      return next
    }
    case 'SELECT_TERRAIN':
      return createInitialState({
        scenarioId: state.scenario.id,
        doctrineId: state.doctrineId,
        controlMode: state.controlMode,
        terrainId: action.terrainId,
        layoutId: state.layoutId,
        densityId: state.densityId,
        revealThreatsForDebug: state.revealThreatsForDebug,
        startInSetup: true,
      })
    case 'SELECT_LAYOUT':
      return createInitialState({
        scenarioId: state.scenario.id,
        doctrineId: state.doctrineId,
        controlMode: state.controlMode,
        terrainId: state.terrainId,
        layoutId: action.layoutId,
        densityId: state.densityId,
        revealThreatsForDebug: state.revealThreatsForDebug,
        startInSetup: true,
      })
    case 'SELECT_DENSITY':
      return createInitialState({
        scenarioId: state.scenario.id,
        doctrineId: state.doctrineId,
        controlMode: state.controlMode,
        terrainId: state.terrainId,
        layoutId: state.layoutId,
        densityId: action.densityId,
        revealThreatsForDebug: state.revealThreatsForDebug,
        startInSetup: true,
      })
    case 'START_MISSION': {
      const next = structuredClone(state)
      next.phase = 'ops'
      next.deploymentDone = false
      next.log.push({
        turn: 0,
        kind: 'start',
        message: `Миссия начата (${next.controlMode === 'rules' ? 'режим правил' : 'ручные назначения'}). Сначала разверните силы на карте «Чем прикрыто». ${state.learningGoal}`,
        severity: 'info',
      })
      next.log.push({
        turn: 0,
        kind: 'brief',
        message:
          'Развёртывание сменного пакета: силы уже разведены после налётов — слотов зоны мало, закрыть всё нельзя. Сенсор → клик по подходу/объекту. Эшелон → сектора в зоне. Затем «Завершить развёртывание».',
        severity: 'info',
      })
      return next
    }
    case 'MOVE_SENSOR': {
      if (!canDeploy(state)) return state
      const target = state.map.nodes.find((n) => n.id === action.nodeId)
      if (!target || !isEligibleForSensor(target)) return state
      const next = structuredClone(state)
      const sensor = next.sensors.find((s) => s.id === action.sensorId)
      if (!sensor) return state
      const occupant = next.sensors.find((s) => s.id !== sensor.id && s.nodeId === action.nodeId)
      const from = sensor.nodeId
      if (occupant) {
        occupant.nodeId = from
      }
      sensor.nodeId = action.nodeId
      const nodeLabel = target.label
      next.log.push({
        turn: 0,
        kind: 'deploy',
        message: occupant
          ? `Сенсоры поменялись местами у «${nodeLabel}»`
          : `Сенсор ${sensor.type.toUpperCase()} → ${siteRoleLabel(target.kind)} «${nodeLabel}»`,
        severity: 'info',
      })
      return next
    }
    case 'TOGGLE_LAYER_COVERAGE': {
      if (!canDeploy(state)) return state
      const target = state.map.nodes.find((n) => n.id === action.nodeId)
      if (!target) return state
      const next = structuredClone(state)
      const layer = next.layers.find((l) => l.category === action.category)
      if (!layer || layer.maxUnits <= 0) return state
      const rule = getLayerRule(action.category)
      if (!isEligibleForLayer(action.category, target)) return state
      const has = layer.coverageNodes.includes(action.nodeId)
      if (has) {
        if (layer.coverageNodes.length <= rule.minSlots) return state
        layer.coverageNodes = layer.coverageNodes.filter((id) => id !== action.nodeId)
      } else {
        if (layer.coverageNodes.length >= rule.maxSlots) return state
        layer.coverageNodes = [...layer.coverageNodes, action.nodeId]
      }
      next.log.push({
        turn: 0,
        kind: 'deploy',
        message: `${layer.name}: ${siteRoleLabel(target.kind)} «${target.label}» ${has ? 'снят' : 'взят'} (${layer.coverageNodes.length}/${rule.maxSlots})`,
        severity: 'info',
      })
      return next
    }
    case 'CONFIRM_DEPLOYMENT': {
      if (!canDeploy(state)) return state
      const next = structuredClone(state)
      next.deploymentDone = true
      next.log.push({
        turn: 0,
        kind: 'deploy',
        message: 'Развёртывание зафиксировано. Можно отдавать приказы и исполнять ход.',
        severity: 'info',
      })
      return next
    }
    case 'NEXT_TURN':
      if (state.phase === 'setup') return state
      if (!state.deploymentDone) return state
      return runTurn(state)
    case 'TOGGLE_ORDER': {
      if (!state.deploymentDone && state.turn === 0) return state
      const next = structuredClone(state)
      const id = action.orderId
      if (next.selectedOrderIds.includes(id)) {
        next.selectedOrderIds = next.selectedOrderIds.filter((x) => x !== id)
      } else if (next.selectedOrderIds.length < MAX_ORDERS_PER_TURN) {
        next.selectedOrderIds = [...next.selectedOrderIds, id]
      }
      return next
    }
    case 'SET_TRACK_INTENT': {
      const next = structuredClone(state)
      const track = next.tracks.find((t) => t.id === action.trackId)
      if (!track) return state
      track.playerIntent = action.intent
      if (action.intent === 'force_layer' && action.layerId) {
        track.playerLayerId = action.layerId
      } else if (action.intent !== 'force_layer') {
        track.playerLayerId = undefined
      }
      return next
    }
    case 'UPGRADE': {
      const next = structuredClone(state)
      applyUpgrade(next, action.action)
      return next
    }
    case 'RESUME_OPS': {
      const next = structuredClone(state)
      next.phase = 'ops'
      return next
    }
    case 'TOGGLE_DEBUG': {
      const next = structuredClone(state)
      next.revealThreatsForDebug = !next.revealThreatsForDebug
      return next
    }
    default:
      return state
  }
}

export function useGameStore() {
  const [state, dispatch] = useReducer(reducer, undefined, () =>
    createInitialState({ startInSetup: true }),
  )

  const nextTurn = useCallback(() => dispatch({ type: 'NEXT_TURN' }), [])
  const resetToSetup = useCallback(() => dispatch({ type: 'RESET_TO_SETUP' }), [])
  const selectScenario = useCallback(
    (scenarioId: string) => dispatch({ type: 'SELECT_SCENARIO', scenarioId }),
    [],
  )
  const selectDoctrine = useCallback((doctrineId: DoctrineId) => {
    const d = getDoctrine(doctrineId)
    dispatch({ type: 'SELECT_DOCTRINE', doctrineId: d.id })
  }, [])
  const selectControlMode = useCallback(
    (controlMode: ControlMode) => dispatch({ type: 'SELECT_CONTROL_MODE', controlMode }),
    [],
  )
  const selectTerrain = useCallback(
    (terrainId: TerrainId) => dispatch({ type: 'SELECT_TERRAIN', terrainId }),
    [],
  )
  const selectLayout = useCallback(
    (layoutId: LayoutId) => dispatch({ type: 'SELECT_LAYOUT', layoutId }),
    [],
  )
  const selectDensity = useCallback(
    (densityId: DensityId) => dispatch({ type: 'SELECT_DENSITY', densityId }),
    [],
  )
  const startMission = useCallback(() => dispatch({ type: 'START_MISSION' }), [])
  const toggleOrder = useCallback(
    (orderId: OrderId) => dispatch({ type: 'TOGGLE_ORDER', orderId }),
    [],
  )
  const setTrackIntent = useCallback(
    (trackId: string, intent: PlayerTrackIntent, layerId?: string) =>
      dispatch({ type: 'SET_TRACK_INTENT', trackId, intent, layerId }),
    [],
  )
  const upgrade = useCallback((action: UpgradeAction) => dispatch({ type: 'UPGRADE', action }), [])
  const resumeOps = useCallback(() => dispatch({ type: 'RESUME_OPS' }), [])
  const toggleDebug = useCallback(() => dispatch({ type: 'TOGGLE_DEBUG' }), [])
  const moveSensor = useCallback(
    (sensorId: string, nodeId: string) => dispatch({ type: 'MOVE_SENSOR', sensorId, nodeId }),
    [],
  )
  const toggleLayerCoverage = useCallback(
    (category: LayerCategory, nodeId: string) =>
      dispatch({ type: 'TOGGLE_LAYER_COVERAGE', category, nodeId }),
    [],
  )
  const confirmDeployment = useCallback(() => dispatch({ type: 'CONFIRM_DEPLOYMENT' }), [])

  return {
    state,
    nextTurn,
    resetToSetup,
    selectScenario,
    selectDoctrine,
    selectControlMode,
    selectTerrain,
    selectLayout,
    selectDensity,
    startMission,
    toggleOrder,
    setTrackIntent,
    upgrade,
    resumeOps,
    toggleDebug,
    moveSensor,
    toggleLayerCoverage,
    confirmDeployment,
  }
}
