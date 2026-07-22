import { clamp01 } from '../../domain/math'

export type DetectionContext = {
  baseSensor: number
  coverage: number
  sensorTypesCount: number
  teamTraining: number
  teamCohesion: number
  environmentPenalty: number
  waveDensity: number
  signatureMatch: number
}

export function detectionChance(ctx: DetectionContext): number {
  const multi = 1 + Math.min(0.35, 0.12 * Math.max(0, ctx.sensorTypesCount - 1))
  // Milder stacking: fog of war lives in classification/C2, not "blind radar on the pad".
  const team = 0.72 + ctx.teamTraining / 280 + ctx.teamCohesion / 560
  const env = 1 - ctx.environmentPenalty / 200
  const load = 1 - ctx.waveDensity / 260
  const raw = ctx.baseSensor * ctx.coverage * multi * team * env * load * ctx.signatureMatch
  // Soft floor so a competent co-coverage look is usually actionable for the staff.
  return clamp01(raw * 0.85 + 0.12)
}

export type ClassifyContext = {
  trackConfidence: number
  sensorTypesCount: number
  analystTraining: number
  availableAttention: number
}

export function classificationChance(ctx: ClassifyContext): number {
  const raw =
    ctx.trackConfidence *
    (0.85 + ctx.sensorTypesCount * 0.12) *
    (0.65 + ctx.analystTraining / 200) *
    (0.7 + ctx.availableAttention / 180)
  return clamp01(raw * 0.7 + 0.28)
}

export type TrackContext = {
  prior: number
  refreshRate: number
  c2Quality: number
  maneuverPenalty: number
  clutterPenalty: number
}

export function trackingStability(ctx: TrackContext): number {
  const raw =
    ctx.prior *
    (0.75 + ctx.refreshRate / 22) *
    (0.7 + ctx.c2Quality / 220) *
    (1 - ctx.maneuverPenalty * 0.85) *
    (1 - ctx.clutterPenalty * 0.85)
  return clamp01(raw * 0.8 + 0.15)
}

export type AssignmentContext = {
  doctrineFit: number
  currentAssignments: number
  maxAssignments: number
  trackQuality: number
  teamDiscipline: number
}

export function assignmentQuality(ctx: AssignmentContext): number {
  const overloadPenalty = Math.max(0.4, 1 - ctx.currentAssignments / Math.max(1, ctx.maxAssignments))
  return clamp01(
    (0.5 + ctx.doctrineFit / 200) *
      overloadPenalty *
      (0.5 + ctx.trackQuality / 200) *
      (0.6 + ctx.teamDiscipline / 250),
  )
}

export type InterceptContext = {
  assignmentQuality: number
  layerReadiness: number
  distancePenalty: number
  guidanceQuality: number
  trackQuality: number
  targetManeuver: number
  killPotential: number
  operatorTraining: number
  finalNoise: number
}

export function interceptChance(ctx: InterceptContext): number {
  const pApproach =
    (0.62 + ctx.assignmentQuality / 200) *
    (0.68 + ctx.layerReadiness / 240) *
    (1 - ctx.distancePenalty * 0.85)

  const pLock =
    (0.58 + ctx.guidanceQuality / 220) *
    (0.58 + ctx.trackQuality / 220) *
    (1 - ctx.targetManeuver / 180)

  const pFinal =
    (0.52 + ctx.killPotential / 200) *
    (0.62 + ctx.operatorTraining / 240) *
    (1 - ctx.finalNoise / 160)

  // Blend instead of pure product — skilled staff should clear most engaged tracks.
  // Floor 0.43 trims one-seed combat tails without lifting AFK past the integrity bar.
  const raw = pApproach * pLock * pFinal
  let chance = clamp01(raw * 0.5 + 0.43)
  // Undertrained crews (Lesson 2) cannot be rescued by ammo alone.
  if (ctx.operatorTraining < 38) {
    chance *= clamp01(0.38 + ctx.operatorTraining / 65)
  }
  return clamp01(chance)
}

export function fatigueMod(f: number): number {
  if (f < 20) return 1
  if (f < 50) return 0.92
  if (f < 75) return 0.8
  return 0.65
}

export function threatPriority(params: {
  criticality: number
  timeUrgency: number
  confidence: number
  damagePotential: number
}): number {
  return (
    params.criticality * 0.35 +
    params.timeUrgency * 0.3 +
    params.confidence * 0.2 +
    params.damagePotential * 0.15
  )
}
