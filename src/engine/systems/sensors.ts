import { clamp01, dist, roll, uid } from '../../domain/math'
import type { GameState, Observation, SensorType, Track } from '../../domain/types'
import {
  classificationChance,
  detectionChance,
  fatigueMod,
  trackingStability,
} from '../scoring/chances'

function signatureForSensor(
  threat: GameState['threats'][number],
  type: SensorType,
): number {
  switch (type) {
    case 'radar':
      return threat.signature.radar
    case 'optical':
      return threat.signature.optical
    case 'acoustic':
      return threat.signature.acoustic
    case 'ir':
      return threat.signature.thermal
    case 'rf':
      return threat.signature.em
  }
}

function edgeMod(
  state: GameState,
  sensorNodeId: string,
  threatNodeId: string,
  type: SensorType,
): number {
  const edge = state.map.edges.find(
    (e) =>
      (e.from === sensorNodeId && e.to === threatNodeId) ||
      (e.to === sensorNodeId && e.from === threatNodeId),
  )
  if (!edge) {
    // same node or multi-hop — soft coverage
    if (sensorNodeId === threatNodeId) return 1
    return 0.68
  }
  switch (type) {
    case 'radar':
      return edge.radarMod
    case 'optical':
      return edge.visibilityMod
    case 'acoustic':
      return edge.acousticMod
    case 'ir':
      return edge.irMod
    case 'rf':
      return 0.9
  }
}

export function updateSensorObservations(state: GameState, rng: () => number): void {
  state.observations = []
  const sensorTeam = state.teams.find((t) => t.role === 'sensor')
  const fat = fatigueMod(sensorTeam?.fatigue ?? 0)

  for (const threat of state.threats) {
    if (threat.status === 'destroyed' || threat.status === 'leaked') continue
    const threatNode = state.map.nodes.find((n) => n.id === threat.positionNodeId)
    if (!threatNode) continue

    for (const sensor of state.sensors.filter((s) => s.online)) {
      const sensorNode = state.map.nodes.find((n) => n.id === sensor.nodeId)
      if (!sensorNode) continue

      const d = dist(sensorNode.x, sensorNode.y, threatNode.x, threatNode.y)
      // SVG units ≈ map abstract; 40 units ~ 1 rangeKm-ish scale
      const rangePx = sensor.rangeKm * 12
      if (d > rangePx) continue

      const coverage = clamp01(1 - d / rangePx) * edgeMod(state, sensor.nodeId, threat.positionNodeId, sensor.type)
      const typesNearby = new Set(
        state.sensors
          .filter((s) => s.online)
          .filter((s) => {
            const sn = state.map.nodes.find((n) => n.id === s.nodeId)
            if (!sn) return false
            return dist(sn.x, sn.y, threatNode.x, threatNode.y) <= s.rangeKm * 12
          })
          .map((s) => s.type),
      )

      let chance = detectionChance({
        baseSensor: (sensor.reliability / 100) * (sensor.maintenance / 100) * fat,
        coverage,
        sensorTypesCount: typesNearby.size,
        teamTraining: sensorTeam?.training ?? 40,
        teamCohesion: sensorTeam?.cohesion ?? 40,
        environmentPenalty: state.environmentPenalty + threatNode.clutterScore * 0.3,
        waveDensity: state.waveDensity,
        signatureMatch: 0.5 + signatureForSensor(threat, sensor.type) * 0.5,
      })
      // Sensor standing on the same site as the threat almost always gets a contact.
      if (sensor.nodeId === threat.positionNodeId) {
        chance = Math.max(chance, 0.82)
      }

      if (roll(chance, rng)) {
        const obs: Observation = {
          id: uid('obs', rng),
          threatId: threat.id,
          sensorId: sensor.id,
          nodeId: threat.positionNodeId,
          strength: chance,
          turn: state.turn,
        }
        state.observations.push(obs)
        if (threat.status === 'hidden') {
          threat.status = 'detected'
          state.funnel.detected += 1
        }
      }
    }
  }
}

export function fuseObservationsIntoTracks(state: GameState): void {
  for (const obs of state.observations) {
    let track = state.tracks.find((t) => t.threatId === obs.threatId && t.lostCounter < 3)
    if (!track) {
      track = {
        id: `trk_${obs.threatId}`,
        threatId: obs.threatId,
        confidence: obs.strength * 70,
        classHypothesis: 'unknown',
        currentNodeId: obs.nodeId,
        predictedPath: [obs.nodeId],
        velocityEstimate: 40,
        maneuverEstimate: 30,
        sensorContributors: [obs.sensorId],
        ageTurns: 0,
        lostCounter: 0,
        priority: 0,
        playerIntent: 'auto',
      }
      state.tracks.push(track)
    } else {
      track.confidence = Math.min(100, track.confidence + obs.strength * 18)
      track.currentNodeId = obs.nodeId
      if (!track.sensorContributors.includes(obs.sensorId)) {
        track.sensorContributors.push(obs.sensorId)
      }
      track.lostCounter = 0
    }
  }

  // Drop tracks whose threats are gone — otherwise ghost tracks overload C2 forever.
  state.tracks = state.tracks.filter((t) => {
    const threat = state.threats.find((x) => x.id === t.threatId)
    return threat && threat.status !== 'destroyed' && threat.status !== 'leaked'
  })

  // age / lose tracks without observations
  const seen = new Set(state.observations.map((o) => o.threatId))
  for (const track of state.tracks) {
    track.ageTurns += 1
    if (track.threatId && !seen.has(track.threatId)) {
      track.lostCounter += 1
      track.confidence = Math.max(0, track.confidence - 15)
    }
  }
  state.tracks = state.tracks.filter((t) => t.lostCounter < 4 && t.confidence > 5)
}

export function classifyTracks(state: GameState, rng: () => number): void {
  const sensorTeam = state.teams.find((t) => t.role === 'sensor')
  const attention = state.c2.attentionBudget * (state.c2.attentionSplit.classify / 100)

  for (const track of state.tracks) {
    const threat = state.threats.find((t) => t.id === track.threatId)
    if (!threat) continue

    const sensorTypes = new Set(
      track.sensorContributors
        .map((id) => state.sensors.find((s) => s.id === id)?.type)
        .filter(Boolean),
    ).size

    let chance = classificationChance({
      trackConfidence: track.confidence / 100,
      sensorTypesCount: Math.max(1, sensorTypes),
      analystTraining: (sensorTeam?.training ?? 40) * fatigueMod(sensorTeam?.fatigue ?? 0),
      availableAttention: attention,
    })
    // Staff order «приоритет ID» — серия ходов с идентификацией, не один клик доктрины.
    if (state.selectedOrderIds.includes('priority_identify')) {
      chance = Math.min(0.95, chance + 0.18)
    }

    if (track.classHypothesis === 'unknown' && roll(chance, rng)) {
      // misclassification possible under load
      const mis = state.waveDensity > 60 && rng() < 0.15
      track.classHypothesis = mis
        ? ((['decoy', 'slow_low', 'small_quiet'] as const)[Math.floor(rng() * 3)] as Track['classHypothesis'])
        : threat.class
      track.confidence = Math.min(100, track.confidence + 12)
      if (threat.status === 'detected') {
        threat.status = 'classified'
        state.funnel.classified += 1
      }
    } else if (track.classHypothesis !== 'unknown' && threat.status === 'detected') {
      threat.status = 'classified'
      state.funnel.classified += 1
    }
  }
}

export function predictThreatPaths(state: GameState): void {
  const c2Team = state.teams.find((t) => t.role === 'c2')
  const c2Quality =
    (state.c2.doctrineLevel + (c2Team?.training ?? 40) + state.learning.fusionQuality) / 3

  for (const track of state.tracks) {
    const threat = state.threats.find((t) => t.id === track.threatId)
    const node = state.map.nodes.find((n) => n.id === track.currentNodeId)
    const stability = trackingStability({
      prior: track.confidence / 100,
      refreshRate: 8,
      c2Quality,
      maneuverPenalty: (threat?.maneuverClass ?? 30) / 200,
      clutterPenalty: (node?.clutterScore ?? 20) / 200,
    })

    track.confidence = Math.min(100, track.confidence * (0.85 + stability * 0.2))
    if (threat) {
      track.predictedPath = threat.path.slice(threat.pathIndex)
      track.velocityEstimate = threat.speedClass
      track.maneuverEstimate = threat.maneuverClass
      if (
        stability > 0.45 &&
        (threat.status === 'classified' || threat.status === 'detected')
      ) {
        state.funnel.tracked += 1
        threat.status = 'tracked'
      }
    }

    const target = state.objects.find((o) => o.id === threat?.targetObjectId)
    const hopsLeft = Math.max(1, track.predictedPath.length)
    const timeUrgency = Math.max(0, 100 - hopsLeft * 18)
    track.priority =
      (target?.criticality ?? 50) * 0.35 +
      timeUrgency * 0.3 +
      track.confidence * 0.2 +
      (threat?.damagePotential ?? 40) * 0.15
  }
}
