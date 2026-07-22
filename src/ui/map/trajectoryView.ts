import type { GameState, Track } from '../../domain/types'

/** ETA in staff turns (includes current node hop in predictedPath). */
export function trackEta(track: Track): number {
  return Math.max(1, track.predictedPath.length || 1)
}

/**
 * Path hops shown for anticipation UI.
 * Low confidence / unknown → only near hops (fog); high confidence → full remaining route.
 * Engine priority still uses full predictedPath — display-only truncation.
 */
export function displayPath(track: Track): string[] {
  const path = track.predictedPath
  if (path.length === 0) return []
  if (track.classHypothesis === 'decoy') return path.slice(0, 1)
  if (track.classHypothesis === 'unknown' || track.confidence < 40) {
    return path.slice(0, Math.min(path.length, 2))
  }
  if (track.confidence < 65) {
    return path.slice(0, Math.min(path.length, 3))
  }
  return path
}

export function pathNodeLabels(state: GameState, nodeIds: string[]): string[] {
  return nodeIds.map((id) => state.map.nodes.find((n) => n.id === id)?.label ?? id)
}

/** «Коридор СВ → Ядро → …» for desk / inspector */
export function routeHint(state: GameState, track: Track): string {
  const hops = displayPath(track)
  if (hops.length <= 1) return 'маршрут неясен'
  const labels = pathNodeLabels(state, hops.slice(1))
  if (track.classHypothesis === 'unknown' || track.confidence < 40) {
    const next = labels[0]
    return next ? `далее: ${next} (?)` : 'маршрут неясен'
  }
  if (labels.length > 3) {
    return `далее: ${labels.slice(0, 3).join(' → ')}…`
  }
  return `далее: ${labels.join(' → ')}`
}

export function canShowTargetHypothesis(track: Track): boolean {
  return (
    track.classHypothesis !== 'decoy' &&
    track.classHypothesis !== 'unknown' &&
    track.confidence >= 55
  )
}

export type InboundThreat = {
  track: Track
  eta: number
}

/** Tracks whose displayed / predicted route ends at this object node. */
export function inboundToObject(state: GameState, objectNodeId: string): InboundThreat[] {
  const rows: InboundThreat[] = []
  for (const t of state.tracks) {
    if (t.classHypothesis === 'decoy') continue
    const path = t.predictedPath
    const end = path[path.length - 1]
    const threat = state.threats.find((th) => th.id === t.threatId)
    const aimsHere =
      end === objectNodeId ||
      (threat?.targetObjectId &&
        state.objects.find((o) => o.id === threat.targetObjectId)?.nodeId === objectNodeId)
    if (!aimsHere) continue
    rows.push({ track: t, eta: trackEta(t) })
  }
  return rows.sort((a, b) => a.eta - b.eta)
}
