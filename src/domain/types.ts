/** Domain types for Zone Shield Sim — contour-centric layered defense trainer. */

export type WeatherProfile = 'clear' | 'fog' | 'rain' | 'clutter_heavy'

export type ZoneKind = 'outer' | 'transit' | 'inner' | 'object' | 'water' | 'reserve'

export type AltitudeBand = 'low' | 'mid' | 'high'
export type AltitudeState = 'nap' | 'low' | 'mid'

export type ThreatClass =
  | 'slow_low'
  | 'fast_low'
  | 'small_quiet'
  | 'decoy'
  | 'swarm_unit'

export type ThreatStatus =
  | 'hidden'
  | 'detected'
  | 'classified'
  | 'tracked'
  | 'engaged'
  | 'destroyed'
  | 'leaked'

export type SensorType = 'radar' | 'optical' | 'acoustic' | 'ir' | 'rf'

export type LayerCategory = 'long' | 'medium' | 'close' | 'last_chance'

export type TeamRole = 'sensor' | 'c2' | 'intercept' | 'recovery'

export type ConsequenceKind =
  | 'fire'
  | 'debris'
  | 'unexploded'
  | 'panic'
  | 'power_loss'

export type UpgradeAction =
  | 'train_sensor_teams'
  | 'train_c2_teams'
  | 'train_intercept_teams'
  | 'improve_fusion'
  | 'expand_sensor_coverage'
  | 'increase_layer_readiness'
  | 'improve_recovery'
  | 'collect_video_dataset'

export type SignatureProfile = {
  radar: number
  optical: number
  acoustic: number
  thermal: number
  em: number
}

export type ZoneNode = {
  id: string
  kind: ZoneKind
  label: string
  x: number
  y: number
  altitudeBand?: AltitudeBand
  coverScore: number
  clutterScore: number
}

export type ZoneEdge = {
  id: string
  from: string
  to: string
  distanceKm: number
  visibilityMod: number
  acousticMod: number
  radarMod: number
  irMod: number
  threatFlowWeight: number
}

export type ProtectedObject = {
  id: string
  name: string
  nodeId: string
  criticality: number
  resilience: number
  damageState: number
  fireRisk: number
  downtimeTurns: number
}

export type MapGraph = {
  id: string
  name: string
  nodes: ZoneNode[]
  edges: ZoneEdge[]
  objects: ProtectedObject[]
}

export type ThreatWave = {
  turn: number
  count: number
  classes: ThreatClass[]
  preferredEntryNodes: string[]
  densityHint: number
}

export type ObjectiveRule = {
  id: string
  kind: 'survive_waves' | 'min_integrity' | 'min_readiness'
  threshold: number
}

export type ResourceState = {
  attentionBudget: number
  interceptReserve: number
  recoveryTeams: number
  upgradePoints: number
}

export type Scenario = {
  id: string
  name: string
  description: string
  mapId: string
  turnDurationSec: number
  totalTurns: number
  weatherProfile: WeatherProfile
  threatSchedule: ThreatWave[]
  objectives: ObjectiveRule[]
  startingResources: ResourceState
}

export type DoctrineId =
  | 'echelon_first'
  | 'balanced_sop'
  | 'object_fortress'
  | 'decoy_skeptic'

export type GamePhase = 'setup' | 'ops' | 'upgrade' | 'debrief'

export type Threat = {
  id: string
  class: ThreatClass
  positionNodeId: string
  path: string[]
  pathIndex: number
  targetObjectId: string
  speedClass: number
  maneuverClass: number
  signature: SignatureProfile
  hp: number
  damagePotential: number
  altitudeState: AltitudeState
  status: ThreatStatus
  /** Turns spent on the objective node; leak only after a full engage cycle there. */
  turnsAtObjective: number
}

export type SensorUnit = {
  id: string
  type: SensorType
  nodeId: string
  rangeKm: number
  arcDeg: number
  refreshRate: number
  reliability: number
  operatorTeamId?: string
  trackCapacity: number
  maintenance: number
  online: boolean
}

export type Observation = {
  id: string
  threatId: string
  sensorId: string
  nodeId: string
  strength: number
  turn: number
}

export type ControlMode = 'rules' | 'manual'
export type PlayerTrackIntent = 'auto' | 'skip' | 'force_layer'

export type Track = {
  id: string
  threatId?: string
  confidence: number
  classHypothesis: ThreatClass | 'unknown'
  currentNodeId: string
  predictedPath: string[]
  velocityEstimate: number
  maneuverEstimate: number
  sensorContributors: string[]
  ageTurns: number
  lostCounter: number
  priority: number
  assignedLayerId?: string
  /** Player exception / manual intent */
  playerIntent: PlayerTrackIntent
  playerLayerId?: string
}

export type InterceptorLayer = {
  id: string
  name: string
  category: LayerCategory
  coverageNodes: string[]
  readyUnits: number
  maxUnits: number
  reloadTurns: number
  reloadCounter: number
  guidanceQuality: number
  killPotential: number
  doctrineBias: ThreatClass[]
  operatorTeamId?: string
}

export type Team = {
  id: string
  name: string
  role: TeamRole
  training: number
  cohesion: number
  fatigue: number
  discipline: number
  adaptability: number
  staffing: number
  morale: number
}

export type C2State = {
  attentionBudget: number
  maxConcurrentAssignments: number
  latencyBase: number
  overload: number
  doctrineLevel: number
  aiAssistLevel: number
  /** Derived from staff orders / doctrine — not shown as sliders in UI */
  attentionSplit: {
    classify: number
    assign: number
    recover: number
  }
}

export type GroundConsequence = {
  id: string
  objectId: string
  severity: number
  kind: ConsequenceKind
  unresolvedTurns: number
}

export type Assignment = {
  id: string
  trackId: string
  threatId?: string
  layerId: string
  quality: number
  resolved: boolean
  success?: boolean
}

export type LearningState = {
  videoDataset: number
  simulatorHours: number
  doctrineMaturity: number
  fusionQuality: number
}

export type FunnelStats = {
  spawned: number
  detected: number
  classified: number
  tracked: number
  assigned: number
  intercepted: number
  leaked: number
}

export type EventLogEntry = {
  turn: number
  kind: string
  message: string
  severity: 'info' | 'warn' | 'critical'
}

export type TurnMetrics = {
  detectionScore: number
  classificationScore: number
  trackingScore: number
  assignmentScore: number
  interceptScore: number
  leakScore: number
  recoveryScore: number
  c2Load: number
}

export type MissionStatus = 'running' | 'victory' | 'defeat'

/** Visual + didactic terrain pack chosen at setup */
export type TerrainId = 'industrial' | 'port' | 'urban'

/** Object / corridor placement preset — keeps node ids, changes coordinates */
export type LayoutId = 'compact' | 'spread' | 'axis' | 'coastal'

/** Environment density: clutter scores + visual fill of underlay */
export type DensityId = 'sparse' | 'normal' | 'dense'

/** Runtime order modifiers for the current turn (from staff order cards) */
export type ActiveOrderEffects = {
  layerBiasDelta?: Partial<Record<LayerCategory, number>>
  skipUncertainBelow?: number
  holdLastChance?: boolean
  recoverFocus?: boolean
  autoFillUnassigned?: boolean
  maxAssignmentsBonus?: number
}

export type GameState = {
  scenario: Scenario
  /** Pedagogical copy bound to current scenario */
  lessonTitle: string
  learningGoal: string
  howToPlay: string[]
  winHint: string
  doctrineId: DoctrineId
  doctrineLocked: boolean
  /** rules = SOP+приказы; manual = ЛПР назначает эшелоны на треки */
  controlMode: ControlMode
  /** Up to 2 staff orders selected for the upcoming turn */
  selectedOrderIds: string[]
  activeOrderEffects: ActiveOrderEffects
  /** Baseline C2 capacity before order bonuses */
  baseMaxAssignments: number
  map: MapGraph
  /** Landscape pack: underlay + object set flavor */
  terrainId: TerrainId
  /** Object placement preset */
  layoutId: LayoutId
  /** Environment clutter / visual density */
  densityId: DensityId
  turn: number
  phase: GamePhase
  /**
   * Pre-combat force placement. While false (and turn === 0), player may move
   * sensors and retarget echelon coverage on the «Чем прикрыто» map.
   */
  deploymentDone: boolean
  resources: ResourceState
  threats: Threat[]
  observations: Observation[]
  tracks: Track[]
  sensors: SensorUnit[]
  layers: InterceptorLayer[]
  teams: Team[]
  c2: C2State
  objects: ProtectedObject[]
  consequences: GroundConsequence[]
  assignments: Assignment[]
  learning: LearningState
  log: EventLogEntry[]
  score: number
  funnel: FunnelStats
  lastMetrics: TurnMetrics | null
  status: MissionStatus
  environmentPenalty: number
  waveDensity: number
  /** Fog of war: UI must never show raw threats — only tracks */
  revealThreatsForDebug: boolean
}
