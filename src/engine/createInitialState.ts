import { WEATHER_PENALTY } from '../domain/constants'
import type {
  ControlMode,
  DensityId,
  DoctrineId,
  GameState,
  InterceptorLayer,
  LayoutId,
  Team,
  TerrainId,
} from '../domain/types'
import { buildMap, getTerrain } from '../data/terrains/catalog'
import { clampCoverageToRules } from '../data/deployment/rules'
import { getScenario, type ScenarioMeta } from '../data/scenarios/catalog'
import { getDoctrine } from '../data/doctrines/presets'

export type CreateStateOptions = {
  scenarioId?: string
  doctrineId?: DoctrineId
  controlMode?: ControlMode
  terrainId?: TerrainId
  layoutId?: LayoutId
  densityId?: DensityId
  revealThreatsForDebug?: boolean
  /** If true, land on setup screen instead of ops */
  startInSetup?: boolean
}

function baseLayers(): InterceptorLayer[] {
  return [
    {
      id: 'layer_long',
      name: 'Дальний эшелон',
      category: 'long',
      coverageNodes: ['n_outer_n', 'n_outer_w'],
      readyUnits: 4,
      maxUnits: 5,
      reloadTurns: 1,
      reloadCounter: 0,
      guidanceQuality: 58,
      killPotential: 55,
      doctrineBias: ['slow_low', 'fast_low'],
      operatorTeamId: 'team_intercept',
    },
    {
      id: 'layer_medium',
      name: 'Средний эшелон',
      category: 'medium',
      coverageNodes: ['n_transit_nw', 'n_transit_se'],
      readyUnits: 4,
      maxUnits: 5,
      reloadTurns: 1,
      reloadCounter: 0,
      guidanceQuality: 62,
      killPotential: 60,
      doctrineBias: ['fast_low', 'swarm_unit', 'slow_low'],
      operatorTeamId: 'team_intercept',
    },
    {
      id: 'layer_close',
      name: 'Ближний эшелон',
      category: 'close',
      coverageNodes: ['n_inner', 'n_obj_hq'],
      readyUnits: 5,
      maxUnits: 6,
      reloadTurns: 1,
      reloadCounter: 0,
      guidanceQuality: 55,
      killPotential: 50,
      doctrineBias: ['small_quiet', 'swarm_unit', 'decoy'],
      operatorTeamId: 'team_intercept',
    },
    {
      id: 'layer_last',
      name: 'Последний шанс',
      category: 'last_chance',
      coverageNodes: ['n_obj_power', 'n_obj_hq'],
      readyUnits: 3,
      maxUnits: 3,
      reloadTurns: 2,
      reloadCounter: 0,
      guidanceQuality: 48,
      killPotential: 45,
      doctrineBias: ['small_quiet', 'fast_low', 'swarm_unit'],
      operatorTeamId: 'team_intercept',
    },
  ]
}

function baseTeams(): Team[] {
  return [
    {
      id: 'team_sensor',
      name: 'Операторы сенсоров',
      role: 'sensor',
      training: 55,
      cohesion: 50,
      fatigue: 10,
      discipline: 60,
      adaptability: 45,
      staffing: 80,
      morale: 70,
    },
    {
      id: 'team_c2',
      name: 'Боевое управление',
      role: 'c2',
      training: 50,
      cohesion: 48,
      fatigue: 12,
      discipline: 55,
      adaptability: 50,
      staffing: 70,
      morale: 68,
    },
    {
      id: 'team_intercept',
      name: 'Расчёты перехвата',
      role: 'intercept',
      training: 52,
      cohesion: 45,
      fatigue: 8,
      discipline: 58,
      adaptability: 40,
      staffing: 75,
      morale: 72,
    },
    {
      id: 'team_recovery',
      name: 'Аварийные службы',
      role: 'recovery',
      training: 48,
      cohesion: 55,
      fatigue: 5,
      discipline: 65,
      adaptability: 35,
      staffing: 60,
      morale: 65,
    },
  ]
}

function applyModifiers(
  scenario: ScenarioMeta,
  layers: InterceptorLayer[],
  teams: Team[],
  statePartial: Pick<GameState, 'resources' | 'c2' | 'learning'>,
): void {
  const m = scenario.modifiers
  if (!m) return

  if (m.disableOuterLayers) {
    for (const layer of layers) {
      if (layer.category === 'long' || layer.category === 'medium') {
        layer.readyUnits = 0
        layer.maxUnits = 0
      }
    }
    // Object-fortress lesson: give the near belts enough ammo to tell the story before collapse.
    for (const layer of layers) {
      if (layer.category === 'close') {
        layer.readyUnits = Math.max(layer.readyUnits, 6)
        layer.maxUnits = Math.max(layer.maxUnits, 7)
        layer.reloadTurns = 1
      }
      if (layer.category === 'last_chance') {
        layer.readyUnits = Math.max(layer.readyUnits, 4)
        layer.maxUnits = Math.max(layer.maxUnits, 4)
        layer.reloadTurns = 1
      }
    }
  }

  if (m.trainingPenalty) {
    for (const t of teams) {
      t.training = Math.max(15, t.training - m.trainingPenalty)
      t.cohesion = Math.max(15, t.cohesion - m.trainingPenalty * 0.6)
    }
    statePartial.learning.doctrineMaturity = Math.max(
      10,
      statePartial.learning.doctrineMaturity - 15,
    )
    statePartial.learning.simulatorHours = 0
  }

  if (m.lowUpgrades) {
    // Scarce — but enough for a meaningful «train vs iron» choice (2 points).
    statePartial.resources.upgradePoints = Math.min(2, statePartial.resources.upgradePoints)
  }

  if (m.blindC2) {
    statePartial.c2.attentionBudget = Math.min(60, statePartial.c2.attentionBudget)
    statePartial.c2.maxConcurrentAssignments = 3
    statePartial.c2.latencyBase = 35
    statePartial.resources.attentionBudget = statePartial.c2.attentionBudget
  }
}

export function createInitialState(options: CreateStateOptions = {}): GameState {
  const scenario = structuredClone(getScenario(options.scenarioId ?? 'tutorial_01'))
  const recommendedTerrain =
    scenario.modifiers?.recommendedTerrain ?? ('industrial' as TerrainId)
  const terrainId = options.terrainId ?? recommendedTerrain
  const layoutId = options.layoutId ?? 'spread'
  const densityId = options.densityId ?? (terrainId === 'urban' ? 'dense' : 'normal')
  const map = buildMap({ terrainId, layoutId, densityId })
  const terrain = getTerrain(terrainId)
  const recommended = scenario.modifiers?.recommendedDoctrine ?? 'echelon_first'
  const doctrineId = options.doctrineId ?? recommended
  const doctrine = getDoctrine(doctrineId)
  const layers = baseLayers()
  const teams = baseTeams()

  const resources = { ...scenario.startingResources }
  const c2 = {
    attentionBudget: scenario.startingResources.attentionBudget,
    maxConcurrentAssignments: 5,
    latencyBase: 25,
    overload: 0,
    doctrineLevel: Math.max(20, Math.min(100, 50 + doctrine.doctrineLevelBonus)),
    aiAssistLevel: 10,
    attentionSplit: { ...doctrine.attentionHint },
  }
  const learning = {
    videoDataset: 10,
    simulatorHours: 5,
    doctrineMaturity: 40,
    fusionQuality: 50,
  }

  applyModifiers(scenario, layers, teams, { resources, c2, learning })

  for (const layer of layers) {
    layer.coverageNodes = clampCoverageToRules(layer.category, layer.coverageNodes, map.nodes)
  }

  const startInSetup = options.startInSetup ?? true

  return {
    scenario: {
      id: scenario.id,
      name: scenario.name,
      description: scenario.description,
      mapId: map.id,
      turnDurationSec: scenario.turnDurationSec,
      totalTurns: scenario.totalTurns,
      weatherProfile: scenario.weatherProfile,
      threatSchedule: scenario.threatSchedule,
      objectives: scenario.objectives,
      startingResources: scenario.startingResources,
    },
    lessonTitle: scenario.lessonTitle,
    learningGoal: scenario.learningGoal,
    howToPlay: scenario.howToPlay,
    winHint: scenario.winHint,
    doctrineId,
    doctrineLocked: Boolean(scenario.modifiers?.lockDoctrine),
    controlMode: options.controlMode ?? 'rules',
    selectedOrderIds: [],
    activeOrderEffects: {},
    baseMaxAssignments: c2.maxConcurrentAssignments,
    map,
    terrainId,
    layoutId,
    densityId,
    turn: 0,
    phase: startInSetup ? 'setup' : 'ops',
    deploymentDone: false,
    resources,
    threats: [],
    observations: [],
    tracks: [],
    sensors: [
      {
        id: 'sen_radar_n',
        type: 'radar',
        nodeId: 'n_outer_n',
        rangeKm: 18,
        arcDeg: 120,
        refreshRate: 8,
        reliability: 70,
        operatorTeamId: 'team_sensor',
        trackCapacity: 8,
        maintenance: 90,
        online: true,
      },
      {
        id: 'sen_optical_inner',
        type: 'optical',
        nodeId: 'n_inner',
        rangeKm: 8,
        arcDeg: 360,
        refreshRate: 10,
        reliability: 65,
        operatorTeamId: 'team_sensor',
        trackCapacity: 6,
        maintenance: 85,
        online: true,
      },
      {
        id: 'sen_acoustic_sw',
        type: 'acoustic',
        nodeId: 'n_transit_sw',
        rangeKm: 6,
        arcDeg: 180,
        refreshRate: 6,
        reliability: terrainId === 'port' ? 45 : 55,
        operatorTeamId: 'team_sensor',
        trackCapacity: 4,
        maintenance: 80,
        online: true,
      },
      {
        id: 'sen_ir_plant',
        type: 'ir',
        nodeId: 'n_obj_plant',
        rangeKm: 5,
        arcDeg: 90,
        refreshRate: 7,
        reliability: terrainId === 'urban' ? 50 : 60,
        operatorTeamId: 'team_sensor',
        trackCapacity: 4,
        maintenance: 88,
        online: true,
      },
    ],
    layers,
    teams,
    c2,
    objects: map.objects.map((o) => ({ ...o })),
    consequences: [],
    assignments: [],
    learning,
    log: [
      {
        turn: 0,
        kind: 'brief',
        message: `Подготовка: «${scenario.lessonTitle}». Ландшафт: ${terrain.name}. Доктрина: ${doctrine.name}.`,
        severity: 'info',
      },
    ],
    score: 0,
    funnel: {
      spawned: 0,
      detected: 0,
      classified: 0,
      tracked: 0,
      assigned: 0,
      intercepted: 0,
      leaked: 0,
    },
    lastMetrics: null,
    status: 'running',
    environmentPenalty: WEATHER_PENALTY[scenario.weatherProfile],
    waveDensity: 0,
    revealThreatsForDebug: options.revealThreatsForDebug ?? false,
  }
}
