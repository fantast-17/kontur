import { getDoctrine } from '../../data/doctrines/presets'
import {
  MAX_ORDERS_PER_TURN,
  ORDER_EFFECTS,
  getOrder,
  type OrderEffect,
  type OrderId,
} from '../../data/orders/catalog'
import type { GameState, LayerCategory } from '../../domain/types'

export function mergeOrderEffects(orderIds: OrderId[]): OrderEffect {
  const merged: OrderEffect = {
    layerBiasDelta: { long: 0, medium: 0, close: 0, last_chance: 0 },
  }

  for (const id of orderIds.slice(0, MAX_ORDERS_PER_TURN)) {
    const e = ORDER_EFFECTS[id]
    if (e.attentionSplit) merged.attentionSplit = e.attentionSplit
    if (e.skipUncertainBelow != null) {
      merged.skipUncertainBelow = Math.max(
        merged.skipUncertainBelow ?? 0,
        e.skipUncertainBelow,
      )
    }
    if (e.holdLastChance) merged.holdLastChance = true
    if (e.recoverFocus) merged.recoverFocus = true
    if (e.autoFillUnassigned) merged.autoFillUnassigned = true
    if (e.maxAssignmentsBonus) {
      merged.maxAssignmentsBonus = (merged.maxAssignmentsBonus ?? 0) + e.maxAssignmentsBonus
    }
    if (e.layerBiasDelta && merged.layerBiasDelta) {
      for (const key of Object.keys(e.layerBiasDelta) as LayerCategory[]) {
        merged.layerBiasDelta[key] =
          (merged.layerBiasDelta[key] ?? 0) + (e.layerBiasDelta[key] ?? 0)
      }
    }
  }

  return merged
}

/** Apply selected staff orders → hidden C2 attention + turn modifiers */
export function applyOrdersToState(state: GameState): void {
  const doctrine = getDoctrine(state.doctrineId)
  const orderIds = state.selectedOrderIds as OrderId[]
  const effects = mergeOrderEffects(orderIds)
  state.activeOrderEffects = effects

  state.c2.attentionSplit = effects.attentionSplit
    ? { ...effects.attentionSplit }
    : { ...doctrine.attentionHint }

  // Reset to base then apply bonus
  state.c2.maxConcurrentAssignments = state.baseMaxAssignments
  if (effects.maxAssignmentsBonus) {
    state.c2.maxConcurrentAssignments = Math.max(
      1,
      state.baseMaxAssignments + effects.maxAssignmentsBonus,
    )
  }

  const titles = orderIds.map((id) => getOrder(id)?.title ?? id)
  const hasOuterPush = orderIds.some((id) => id === 'priority_long' || id === 'surge_intercept')
  // Panic-at-object without outer pressure: desk shrinks — recovery spam is not a win button.
  if (effects.holdLastChance && effects.recoverFocus && !hasOuterPush) {
    state.c2.maxConcurrentAssignments = Math.max(1, state.c2.maxConcurrentAssignments - 2)
    if (effects.layerBiasDelta) {
      effects.layerBiasDelta.long = (effects.layerBiasDelta.long ?? 0) - 15
      effects.layerBiasDelta.medium = (effects.layerBiasDelta.medium ?? 0) - 10
    }
  }

  // Passive desk (no orders): doctrine alone must not carry the lesson.
  // Forces a *series* of staff decisions — AFK / open-upgrade-then-idle should struggle.
  if (orderIds.length === 0) {
    state.c2.maxConcurrentAssignments = Math.max(1, state.baseMaxAssignments - 2)
    state.c2.attentionSplit = { classify: 22, assign: 38, recover: 40 }
    // Drift toward object panic without explicit outer priority.
    if (effects.layerBiasDelta) {
      effects.layerBiasDelta.long = (effects.layerBiasDelta.long ?? 0) - 12
      effects.layerBiasDelta.medium = (effects.layerBiasDelta.medium ?? 0) - 8
      effects.layerBiasDelta.last_chance = (effects.layerBiasDelta.last_chance ?? 0) + 10
    }
    if (state.turn > 0 && state.turn % 3 === 0) {
      state.log.push({
        turn: state.turn,
        kind: 'orders',
        message: 'Штаб без приказов: реактивный режим, дальние рубежи слабеют.',
        severity: 'warn',
      })
    }
  } else {
    state.log.push({
      turn: state.turn,
      kind: 'orders',
      message: `Приказы хода: ${titles.join(' · ')}.`,
      severity: 'info',
    })
  }
}
