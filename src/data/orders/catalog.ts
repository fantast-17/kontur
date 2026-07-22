import type { LayerCategory } from '../../domain/types'

export type OrderId =
  | 'priority_long'
  | 'priority_identify'
  | 'surge_intercept'
  | 'hold_last_chance'
  | 'skip_uncertain'
  | 'recover_critical'
  | 'auto_fill_rest'

export type StaffOrder = {
  id: OrderId
  title: string
  staffPhrase: string
  hint: string
  /** Shown in rules mode */
  rulesMode: boolean
  /** Shown in manual mode */
  manualMode: boolean
}

/** Internal effect applied when order is active this turn */
export type OrderEffect = {
  attentionSplit?: { classify: number; assign: number; recover: number }
  layerBiasDelta?: Partial<Record<LayerCategory, number>>
  skipUncertainBelow?: number
  holdLastChance?: boolean
  recoverFocus?: boolean
  autoFillUnassigned?: boolean
  maxAssignmentsBonus?: number
}

export const STAFF_ORDERS: StaffOrder[] = [
  {
    id: 'priority_long',
    title: 'Дальние рубежи',
    staffPhrase: 'Снимать основную массу на дальнем и среднем эшелоне.',
    hint: 'Усиливает назначения на внешних коридорах, бережёт «последний шанс».',
    rulesMode: true,
    manualMode: true,
  },
  {
    id: 'priority_identify',
    title: 'Сначала опознать',
    staffPhrase: 'Приоритет идентификации. Не торопить назначения.',
    hint: 'Больше внимания classify, меньше одновременных перехватов.',
    rulesMode: true,
    manualMode: true,
  },
  {
    id: 'surge_intercept',
    title: 'Плотный перехват',
    staffPhrase: 'Максимум назначений по приоритетным трекам.',
    hint: 'Больше слотов назначения, меньше осторожности в classify.',
    rulesMode: true,
    manualMode: false,
  },
  {
    id: 'hold_last_chance',
    title: 'Беречь last chance',
    staffPhrase: 'Средства последнего шанса не трогать без крайней нужды.',
    hint: 'Штраф за использование last_chance, пока цель не у объекта.',
    rulesMode: true,
    manualMode: true,
  },
  {
    id: 'skip_uncertain',
    title: 'Не бить неясное',
    staffPhrase: 'Не назначать перехват на треки с низкой уверенностью / unknown.',
    hint: 'Экономит резерв, но риск прорыва, если класс ошибочен.',
    rulesMode: true,
    manualMode: true,
  },
  {
    id: 'recover_critical',
    title: 'Спасать объекты',
    staffPhrase: 'Внимание аварийным службам и критическим объектам.',
    hint: 'Сильнее recovery, чуть слабее боевой контур.',
    rulesMode: true,
    manualMode: true,
  },
  {
    id: 'auto_fill_rest',
    title: 'Остальное — по доктрине',
    staffPhrase: 'Неназначенные мной треки закрыть автоматом по SOP.',
    hint: 'Только для режима ручных назначений. Ускоряет ход.',
    rulesMode: false,
    manualMode: true,
  },
]

export const ORDER_EFFECTS: Record<OrderId, OrderEffect> = {
  priority_long: {
    attentionSplit: { classify: 30, assign: 55, recover: 15 },
    layerBiasDelta: { long: 25, medium: 15, close: 0, last_chance: -25 },
    holdLastChance: true,
  },
  priority_identify: {
    attentionSplit: { classify: 55, assign: 35, recover: 10 },
    // No assign penalty — ID discipline must not starve the fire loop.
  },
  surge_intercept: {
    attentionSplit: { classify: 20, assign: 65, recover: 15 },
    maxAssignmentsBonus: 2,
  },
  hold_last_chance: {
    layerBiasDelta: { last_chance: -40, close: 5, long: 10, medium: 10 },
    holdLastChance: true,
  },
  skip_uncertain: {
    skipUncertainBelow: 55,
    attentionSplit: { classify: 50, assign: 35, recover: 15 },
  },
  recover_critical: {
    attentionSplit: { classify: 30, assign: 35, recover: 35 },
    recoverFocus: true,
  },
  auto_fill_rest: {
    autoFillUnassigned: true,
  },
}

export function getOrder(id: OrderId): StaffOrder {
  return STAFF_ORDERS.find((o) => o.id === id)!
}

export const MAX_ORDERS_PER_TURN = 2
