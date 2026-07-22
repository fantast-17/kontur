import type { Scenario, DoctrineId, TerrainId } from '../../domain/types'

export type ScenarioModifier = {
  /** Disable outer layers to force object-centric play */
  disableOuterLayers?: boolean
  /** Flat reduce team training */
  trainingPenalty?: number
  /** Cap upgrade points gained / starting */
  lowUpgrades?: boolean
  /** Shrink C2 attention and capacity */
  blindC2?: boolean
  /** Recommended / locked doctrine for the lesson */
  recommendedDoctrine?: DoctrineId
  lockDoctrine?: boolean
  /** Suggested landscape for the lesson (player may override) */
  recommendedTerrain?: TerrainId
}

export type ScenarioMeta = Scenario & {
  lessonTitle: string
  learningGoal: string
  howToPlay: string[]
  winHint: string
  modifiers?: ScenarioModifier
}

export const tutorialScenario: ScenarioMeta = {
  id: 'tutorial_01',
  name: 'Урок 0. Контур важнее «железа»',
  lessonTitle: 'Базовый контур',
  description:
    'Учебный сценарий. Удержите объекты через эшелонирование, мультисенсорность и управление вниманием штаба.',
  learningGoal:
    'Понять цепочку обнаружение → идентификация → назначение → перехват и увидеть, что слабое звено роняет весь контур.',
  howToPlay: [
    'Смотрите на жёлтые маркеры треков — это то, что «видит» штаб (туман войны).',
    'Распределяйте внимание C2: идентификация / назначение / восстановление.',
    'Между волнами вкладывайтесь в кадры и fusion, а не только в боезапас.',
  ],
  winHint: 'Пережить все волны при целостности объектов ≥ 75% — пассивный или паникующий штаб обычно не дотягивает.',
  mapId: 'map_tutorial_01',
  turnDurationSec: 15,
  totalTurns: 16,
  weatherProfile: 'clear',
  threatSchedule: [
    { turn: 1, count: 3, classes: ['slow_low'], preferredEntryNodes: ['n_outer_n'], densityHint: 25 },
    { turn: 3, count: 3, classes: ['slow_low', 'fast_low'], preferredEntryNodes: ['n_outer_w', 'n_outer_e'], densityHint: 40 },
    { turn: 5, count: 4, classes: ['fast_low', 'small_quiet', 'decoy'], preferredEntryNodes: ['n_outer_n', 'n_outer_w'], densityHint: 52 },
    { turn: 8, count: 5, classes: ['swarm_unit', 'fast_low', 'small_quiet'], preferredEntryNodes: ['n_outer_e', 'n_outer_w'], densityHint: 64 },
    // Peak pressure without a one-seed wipe for competent contour (NE corridor covered).
    { turn: 11, count: 5, classes: ['fast_low', 'small_quiet', 'decoy', 'swarm_unit', 'fast_low'], preferredEntryNodes: ['n_outer_n', 'n_outer_e', 'n_outer_w'], densityHint: 74 },
    { turn: 14, count: 5, classes: ['fast_low', 'small_quiet', 'swarm_unit'], preferredEntryNodes: ['n_outer_w', 'n_outer_e'], densityHint: 62 },
  ],
  objectives: [
    { id: 'survive', kind: 'survive_waves', threshold: 16 },
    // Above AFK / panic / fortress (~55–68%); skilled series clears ~73%+ (seed tail OK).
    { id: 'integrity', kind: 'min_integrity', threshold: 72 },
    { id: 'readiness', kind: 'min_readiness', threshold: 40 },
  ],
  startingResources: {
    attentionBudget: 100,
    interceptReserve: 20,
    recoveryTeams: 2,
    upgradePoints: 3,
  },
  modifiers: {
    recommendedDoctrine: 'echelon_first',
    recommendedTerrain: 'industrial',
  },
}

export const lessonObjectOnly: ScenarioMeta = {
  id: 'lesson_object_only',
  name: 'Урок 1. Ловушка объектовой обороны',
  lessonTitle: 'Почему «только у объекта» — тупик',
  description:
    'Дальний и средний эшелоны отключены. Защита держится у объектов. Волны нарастают — сравните исход с Уроком 0.',
  learningGoal:
    'На своём опыте увидеть: абсолютная объектовая защита невозможна при росте плотности налёта; эшелонирование обязательно.',
  howToPlay: [
    'Доктрина «Крепость у объекта» зафиксирована — так задумано для урока.',
    'Наблюдайте, как быстро иссякает «последний шанс» и растёт ущерб.',
    'После поражения (или чуда-победы) сравните воронку с базовым уроком.',
  ],
  winHint: 'Почти нереалистичная победа — нормальный исход урока: провал учит сильнее.',
  mapId: 'map_tutorial_01',
  turnDurationSec: 15,
  totalTurns: 12,
  weatherProfile: 'clear',
  threatSchedule: [
    { turn: 1, count: 2, classes: ['slow_low'], preferredEntryNodes: ['n_outer_n'], densityHint: 25 },
    { turn: 3, count: 3, classes: ['fast_low', 'slow_low'], preferredEntryNodes: ['n_outer_w', 'n_outer_e'], densityHint: 42 },
    { turn: 5, count: 4, classes: ['fast_low', 'swarm_unit', 'small_quiet'], preferredEntryNodes: ['n_outer_n', 'n_outer_e'], densityHint: 58 },
    { turn: 8, count: 6, classes: ['fast_low', 'small_quiet', 'swarm_unit', 'decoy'], preferredEntryNodes: ['n_outer_n', 'n_outer_w', 'n_outer_e'], densityHint: 75 },
    { turn: 10, count: 5, classes: ['fast_low', 'small_quiet'], preferredEntryNodes: ['n_outer_w'], densityHint: 65 },
  ],
  objectives: [
    { id: 'survive', kind: 'survive_waves', threshold: 12 },
    // Trap: even a skilled fortress try should usually fail the lesson bar.
    { id: 'integrity', kind: 'min_integrity', threshold: 82 },
  ],
  startingResources: {
    attentionBudget: 100,
    interceptReserve: 28,
    recoveryTeams: 2,
    upgradePoints: 2,
  },
  modifiers: {
    disableOuterLayers: true,
    recommendedDoctrine: 'object_fortress',
    lockDoctrine: true,
    recommendedTerrain: 'industrial',
  },
}

export const lessonNoTraining: ScenarioMeta = {
  id: 'lesson_no_training',
  name: 'Урок 2. Без подготовки кадров',
  lessonTitle: 'Кадры — не «+5%», а центр системы',
  description:
    'Расчёты слабо обучены, очков развития мало. Даже при хорошей технике контур деградирует к середине миссии.',
  learningGoal:
    'Увидеть цену недообучения: падает идентификация, срывается наведение, растёт усталость и прорывы.',
  howToPlay: [
    'Стартовая подготовка команд занижена — это условие урока.',
    'Тратьте редкие очки развития в первую очередь на тренировки, не на «ещё единиц».',
    'Смотрите воронку: где именно «сыпется» контур из‑за кадров.',
  ],
  winHint: 'Удержать целостность ≥ 75%: тренировки между волнами + приказы. Одно вложение в кадры без ведения хода не спасает.',
  mapId: 'map_tutorial_01',
  turnDurationSec: 15,
  totalTurns: 14,
  weatherProfile: 'fog',
  threatSchedule: [
    { turn: 1, count: 2, classes: ['slow_low'], preferredEntryNodes: ['n_outer_n'], densityHint: 22 },
    { turn: 3, count: 3, classes: ['slow_low', 'fast_low'], preferredEntryNodes: ['n_outer_e'], densityHint: 36 },
    { turn: 5, count: 4, classes: ['fast_low', 'small_quiet'], preferredEntryNodes: ['n_outer_w', 'n_outer_n'], densityHint: 50 },
    { turn: 8, count: 5, classes: ['swarm_unit', 'fast_low', 'decoy'], preferredEntryNodes: ['n_outer_e', 'n_outer_w'], densityHint: 65 },
    { turn: 11, count: 5, classes: ['fast_low', 'small_quiet', 'swarm_unit'], preferredEntryNodes: ['n_outer_n', 'n_outer_w'], densityHint: 72 },
  ],
  objectives: [
    { id: 'survive', kind: 'survive_waves', threshold: 14 },
    // Train+series clears; iron or train-then-idle / panic falls short.
    { id: 'integrity', kind: 'min_integrity', threshold: 75 },
  ],
  startingResources: {
    attentionBudget: 100,
    interceptReserve: 20,
    recoveryTeams: 2,
    upgradePoints: 3,
  },
  modifiers: {
    trainingPenalty: 32,
    lowUpgrades: true,
    recommendedDoctrine: 'balanced_sop',
    recommendedTerrain: 'port',
  },
}

export const lessonBlindC2: ScenarioMeta = {
  id: 'lesson_blind_c2',
  name: 'Урок 3. Слепой штаб и ложные цели',
  lessonTitle: 'Перегрузка C2 и цена ошибки идентификации',
  description:
    'Внимание штаба урезано, в волнах много ложных целей. Без дисциплины доктрины резерв перехватов сгорает впустую.',
  learningGoal:
    'Научиться приоритизировать идентификацию и не тратить средства на decoy при дефиците внимания C2.',
  howToPlay: [
    'Рекомендуется доктрина «Сначала отличить ложные».',
    'Сдвиньте внимание в сторону идентификации.',
    'Следите: каждое назначение по ложной цели — минус к резерву и плюс к перегрузу.',
  ],
  winHint: 'Целостность ≥ 76%: доктрина + приказы на ID по ходам. Одна «правильная» доктрина без идентификации не вытягивает.',
  mapId: 'map_tutorial_01',
  turnDurationSec: 15,
  totalTurns: 14,
  weatherProfile: 'clutter_heavy',
  threatSchedule: [
    { turn: 1, count: 3, classes: ['slow_low', 'decoy', 'decoy'], preferredEntryNodes: ['n_outer_n'], densityHint: 28 },
    { turn: 3, count: 4, classes: ['decoy', 'fast_low', 'decoy', 'decoy'], preferredEntryNodes: ['n_outer_w', 'n_outer_e'], densityHint: 42 },
    { turn: 5, count: 5, classes: ['decoy', 'small_quiet', 'decoy', 'fast_low', 'decoy'], preferredEntryNodes: ['n_outer_n', 'n_outer_e'], densityHint: 52 },
    { turn: 8, count: 5, classes: ['decoy', 'swarm_unit', 'decoy', 'fast_low', 'decoy'], preferredEntryNodes: ['n_outer_n', 'n_outer_w', 'n_outer_e'], densityHint: 62 },
    // Final pressure is mostly real — magazines already burned on decoys will show.
    { turn: 11, count: 5, classes: ['fast_low', 'small_quiet', 'fast_low', 'swarm_unit'], preferredEntryNodes: ['n_outer_w', 'n_outer_n'], densityHint: 60 },
  ],
  objectives: [
    { id: 'survive', kind: 'survive_waves', threshold: 14 },
    // Spray / no-ID usually below; skeptic + identify series clears.
    { id: 'integrity', kind: 'min_integrity', threshold: 76 },
  ],
  startingResources: {
    attentionBudget: 60,
    // Tight reserve: spraying decoys empties the magazine before real threats peak.
    interceptReserve: 14,
    recoveryTeams: 2,
    upgradePoints: 2,
  },
  modifiers: {
    blindC2: true,
    recommendedDoctrine: 'decoy_skeptic',
    recommendedTerrain: 'urban',
  },
}

export const ALL_SCENARIOS: ScenarioMeta[] = [
  tutorialScenario,
  lessonObjectOnly,
  lessonNoTraining,
  lessonBlindC2,
]

export function getScenario(id: string): ScenarioMeta {
  return ALL_SCENARIOS.find((s) => s.id === id) ?? tutorialScenario
}
