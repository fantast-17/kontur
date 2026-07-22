import type { LayerCategory, ZoneKind, ZoneNode } from '../../domain/types'

export type DeploySiteRole = 'approach' | 'corridor' | 'object' | 'core' | 'water'

export type LayerDeployRule = {
  category: LayerCategory
  /** Max sectors this echelon may cover — cannot blanket the map */
  maxSlots: number
  minSlots: number
  eligibleKinds: ZoneKind[]
  /** Short player-facing hint */
  hint: string
  /** What the player is placing */
  slotNoun: string
}

/** Hard budgets: covering everything is impossible by design */
export const LAYER_DEPLOY_RULES: Record<LayerCategory, LayerDeployRule> = {
  long: {
    category: 'long',
    maxSlots: 2,
    minSlots: 1,
    eligibleKinds: ['outer'],
    hint:
      'Дальний рубеж: 1–2 подхода. Расчёты и боезапас после переброски тянут не больше двух направлений — третье останется без устойчивого наведения.',
    slotNoun: 'подход',
  },
  medium: {
    category: 'medium',
    maxSlots: 2,
    minSlots: 1,
    eligibleKinds: ['transit'],
    hint:
      'Средний рубеж: 1–2 коридора. Исторически при трёх «горловинах» стол C2 опаздывал с назначением на ход.',
    slotNoun: 'коридор',
  },
  close: {
    category: 'close',
    maxSlots: 2,
    minSlots: 1,
    eligibleKinds: ['inner', 'object'],
    hint:
      'Ближний рубеж: ядро + один приоритетный объект. Пакета вплотную на всё ядро не хватает — это ставка, не баг.',
    slotNoun: 'объект / ядро',
  },
  last_chance: {
    category: 'last_chance',
    maxSlots: 2,
    minSlots: 1,
    eligibleKinds: ['object'],
    hint:
      'Последний шанс: 1–2 критических объекта. Штучный дорогой резерв; размазать по всем = пустой магазин к пику.',
    slotNoun: 'объект',
  },
}

/** Where sensors may stand during deployment */
export const SENSOR_ELIGIBLE_KINDS: ZoneKind[] = ['outer', 'transit', 'inner', 'object', 'water']

export function siteRole(kind: ZoneKind): DeploySiteRole {
  if (kind === 'outer') return 'approach'
  if (kind === 'transit') return 'corridor'
  if (kind === 'object') return 'object'
  if (kind === 'water') return 'water'
  return 'core'
}

export function siteRoleLabel(kind: ZoneKind): string {
  switch (kind) {
    case 'outer':
      return 'подход'
    case 'transit':
      return 'коридор'
    case 'object':
      return 'объект'
    case 'water':
      return 'акватория'
    case 'inner':
      return 'ядро'
    default:
      return 'сектор'
  }
}

export function isEligibleForLayer(category: LayerCategory, node: ZoneNode): boolean {
  return LAYER_DEPLOY_RULES[category].eligibleKinds.includes(node.kind)
}

export function isEligibleForSensor(node: ZoneNode): boolean {
  return SENSOR_ELIGIBLE_KINDS.includes(node.kind)
}

export function getLayerRule(category: LayerCategory): LayerDeployRule {
  return LAYER_DEPLOY_RULES[category]
}

/** Trim coverage to budget and eligibility (used at mission init) */
export function clampCoverageToRules(
  category: LayerCategory,
  coverageNodes: string[],
  nodes: ZoneNode[],
): string[] {
  const rule = LAYER_DEPLOY_RULES[category]
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]))
  const eligible = coverageNodes.filter((id) => {
    const n = byId[id]
    return n && rule.eligibleKinds.includes(n.kind)
  })
  const trimmed = eligible.slice(0, rule.maxSlots)
  if (trimmed.length >= rule.minSlots) return trimmed
  // Fallback: pick first eligible nodes on map
  const fill = nodes
    .filter((n) => rule.eligibleKinds.includes(n.kind) && !trimmed.includes(n.id))
    .slice(0, rule.minSlots - trimmed.length)
    .map((n) => n.id)
  return [...trimmed, ...fill]
}

/** Default lean coverage for a fresh mission — already under budget */
export const DEFAULT_COVERAGE: Record<LayerCategory, string[]> = {
  long: ['n_outer_n', 'n_outer_w'],
  medium: ['n_transit_nw', 'n_transit_se'],
  close: ['n_inner', 'n_obj_hq'],
  last_chance: ['n_obj_power', 'n_obj_hq'],
}
