import { DEFEAT_CRITICAL_DAMAGE } from './constants'

export type ObjectLossState = {
  id: 'nominal' | 'damaged' | 'critical' | 'offline'
  label: string
  short: string
  meaning: string
}

/** Human-readable loss immersion — not just a percentage */
export function objectLossState(damageState: number): ObjectLossState {
  if (damageState >= DEFEAT_CRITICAL_DAMAGE) {
    return {
      id: 'offline',
      label: 'Выведен из строя',
      short: 'ВЫВЕДЕН',
      meaning: 'Объект почти не выполняет функцию; риск каскада и поражения миссии.',
    }
  }
  if (damageState >= 40) {
    return {
      id: 'critical',
      label: 'Критические повреждения',
      short: 'КРИТИЧЕН',
      meaning: 'Существенные потери мощности/безопасности; нужны аварийные службы.',
    }
  }
  if (damageState >= 15) {
    return {
      id: 'damaged',
      label: 'Повреждён',
      short: 'ПОВРЕЖДЁН',
      meaning: 'Есть поражения инфраструктуры; работа деградирует, но объект ещё жив.',
    }
  }
  return {
    id: 'nominal',
    label: 'В норме',
    short: 'НОРМА',
    meaning: 'Штатный режим, заметных потерь нет.',
  }
}
