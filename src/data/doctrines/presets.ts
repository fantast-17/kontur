import type { DoctrineId, LayerCategory } from '../../domain/types'

export type DoctrinePreset = {
  id: DoctrineId
  name: string
  shortLabel: string
  description: string
  whenToUse: string
  /** Preference bonus by layer category when scoring assignments */
  layerBias: Record<LayerCategory, number>
  /** Skip engaging decoys above this track confidence (0–100) */
  decoySkipConfidence: number
  /** Minimum doctrine maturity needed to skip decoys */
  decoySkipMaturity: number
  /** Soft penalty for engaging unknown class */
  unknownEngagePenalty: number
  /** Starting attention split suggestion */
  attentionHint: { classify: number; assign: number; recover: number }
  doctrineLevelBonus: number
}

export const DOCTRINE_PRESETS: DoctrinePreset[] = [
  {
    id: 'echelon_first',
    name: 'Дальние рубежи важнее',
    shortLabel: 'Эшелон',
    description:
      'Основную массу угроз снимать на дальнем и среднем рубежах. Средства «последнего шанса» беречь.',
    whenToUse: 'Базовый штабной SOP для зонально-объектовой защиты.',
    layerBias: { long: 35, medium: 25, close: 5, last_chance: -20 },
    decoySkipConfidence: 55,
    decoySkipMaturity: 35,
    unknownEngagePenalty: 8,
    attentionHint: { classify: 35, assign: 50, recover: 15 },
    doctrineLevelBonus: 10,
  },
  {
    id: 'balanced_sop',
    name: 'Сбалансированный контур',
    shortLabel: 'Баланс',
    description:
      'Равномерное распределение по эшелонам с умеренной осторожностью к ложным целям.',
    whenToUse: 'Когда профиль угроз ещё неясен.',
    layerBias: { long: 15, medium: 20, close: 15, last_chance: 5 },
    decoySkipConfidence: 65,
    decoySkipMaturity: 45,
    unknownEngagePenalty: 5,
    attentionHint: { classify: 40, assign: 45, recover: 15 },
    doctrineLevelBonus: 0,
  },
  {
    id: 'object_fortress',
    name: 'Крепость у объекта',
    shortLabel: 'Объект',
    description:
      'Ставка на ближние средства и «последний шанс». Дальние рубежи почти не используются.',
    whenToUse:
      'Учебный контраст: показывает, почему чисто объектовая оборона — тупик при плотных волнах.',
    layerBias: { long: -25, medium: -10, close: 30, last_chance: 40 },
    decoySkipConfidence: 90,
    decoySkipMaturity: 80,
    unknownEngagePenalty: 0,
    attentionHint: { classify: 25, assign: 55, recover: 20 },
    doctrineLevelBonus: -15,
  },
  {
    id: 'decoy_skeptic',
    name: 'Сначала отличить ложные',
    shortLabel: 'Анти-обман',
    description:
      'Много внимания на идентификацию. Не тратить перехват на сомнительные и ложные цели.',
    whenToUse: 'Когда противник насыщает волну ложными целями и перегружает C2.',
    layerBias: { long: 15, medium: 20, close: 15, last_chance: 5 },
    // Base bar is strict; priority_identify grants −16 confidence/maturity (see c2.ts).
    decoySkipConfidence: 52,
    decoySkipMaturity: 30,
    // Hold low-confidence unknowns for ID; shoot only after class is known (or track is solid).
    unknownEngagePenalty: 22,
    attentionHint: { classify: 50, assign: 40, recover: 10 },
    doctrineLevelBonus: 5,
  },
]

export function getDoctrine(id: DoctrineId): DoctrinePreset {
  return DOCTRINE_PRESETS.find((d) => d.id === id) ?? DOCTRINE_PRESETS[1]!
}
