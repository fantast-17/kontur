import type { SignatureProfile, ThreatClass } from './types'

export const CLAMP_MIN = 0
export const CLAMP_MAX = 1

export const THREAT_LABELS: Record<ThreatClass, string> = {
  slow_low: 'Медленная низкая',
  fast_low: 'Быстрая низкая',
  small_quiet: 'Малая тихая',
  decoy: 'Ложная цель',
  swarm_unit: 'Рой (единица)',
}

export const LAYER_LABELS = {
  long: 'Дальний рубеж',
  medium: 'Средний рубеж',
  close: 'Ближний рубеж',
  last_chance: 'Последний шанс',
} as const

export const DEFAULT_SIGNATURES: Record<ThreatClass, SignatureProfile> = {
  slow_low: { radar: 0.7, optical: 0.6, acoustic: 0.55, thermal: 0.5, em: 0.3 },
  fast_low: { radar: 0.55, optical: 0.45, acoustic: 0.7, thermal: 0.65, em: 0.4 },
  small_quiet: { radar: 0.25, optical: 0.35, acoustic: 0.2, thermal: 0.3, em: 0.15 },
  decoy: { radar: 0.8, optical: 0.5, acoustic: 0.4, thermal: 0.35, em: 0.2 },
  swarm_unit: { radar: 0.4, optical: 0.5, acoustic: 0.45, thermal: 0.4, em: 0.25 },
}

export const THREAT_DEFAULTS: Record<
  ThreatClass,
  { speedClass: number; maneuverClass: number; damagePotential: number; hp: number }
> = {
  slow_low: { speedClass: 35, maneuverClass: 20, damagePotential: 55, hp: 1 },
  fast_low: { speedClass: 70, maneuverClass: 45, damagePotential: 70, hp: 1 },
  small_quiet: { speedClass: 45, maneuverClass: 60, damagePotential: 40, hp: 1 },
  decoy: { speedClass: 50, maneuverClass: 30, damagePotential: 5, hp: 1 },
  swarm_unit: { speedClass: 40, maneuverClass: 35, damagePotential: 25, hp: 1 },
}

/** Environment penalty by weather */
export const WEATHER_PENALTY = {
  clear: 10,
  fog: 35,
  rain: 25,
  clutter_heavy: 40,
} as const

export const SCORE_WEIGHTS = {
  threatsDestroyed: 10,
  threatsDiverted: 6,
  infrastructureIntegrity: 2,
  readinessAverage: 1.5,
  learningGain: 1.2,
  leakedThreats: 12,
  criticalDamageEvents: 25,
  unresolvedGroundConsequences: 8,
} as const

export const VICTORY_MIN_INTEGRITY = 55
export const DEFEAT_CRITICAL_DAMAGE = 90
export const DEFEAT_C2_OVERLOAD = 100
