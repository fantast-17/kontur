import { clamp100 } from '../../domain/math'
import type { GameState, UpgradeAction } from '../../domain/types'

const COST = 1

export const UPGRADE_LABELS: Record<UpgradeAction, string> = {
  train_sensor_teams: 'Тренировка сенсорных расчётов',
  train_c2_teams: 'Тренировка C2',
  train_intercept_teams: 'Тренировка перехвата',
  improve_fusion: 'Улучшить fusion сенсоров',
  expand_sensor_coverage: 'Расширить покрытие',
  increase_layer_readiness: 'Поднять готовность эшелонов',
  improve_recovery: 'Усилить аварийные службы',
  collect_video_dataset: 'База видеоперехватов (ИИ)',
}

export function applyUpgrade(state: GameState, action: UpgradeAction): boolean {
  if (state.resources.upgradePoints < COST) return false
  state.resources.upgradePoints -= COST

  // Bigger payoff when crews start weak — Lesson 2 «train first» must feel different.
  // Not a one-shot win: opening train helps, mid-wave train spends finish the job.
  const undertrained = state.teams.some((t) => t.training < 40)
  const gain = (undertrained ? 12 : 6) + state.learning.simulatorHours * 0.15

  switch (action) {
    case 'train_sensor_teams': {
      const t = state.teams.find((x) => x.role === 'sensor')
      if (t) {
        t.training = clamp100(t.training + gain)
        t.cohesion = clamp100(t.cohesion + gain * 0.6)
      }
      state.learning.simulatorHours += 2
      break
    }
    case 'train_c2_teams': {
      const t = state.teams.find((x) => x.role === 'c2')
      if (t) {
        t.training = clamp100(t.training + gain)
        t.discipline = clamp100(t.discipline + gain * 0.5)
      }
      state.learning.doctrineMaturity = clamp100(state.learning.doctrineMaturity + 4)
      break
    }
    case 'train_intercept_teams': {
      const t = state.teams.find((x) => x.role === 'intercept')
      if (t) {
        t.training = clamp100(t.training + gain)
        t.cohesion = clamp100(t.cohesion + gain * 0.5)
      }
      state.learning.simulatorHours += 2
      break
    }
    case 'improve_fusion':
      state.learning.fusionQuality = clamp100(state.learning.fusionQuality + 8)
      break
    case 'expand_sensor_coverage':
      for (const s of state.sensors) {
        s.rangeKm += 1
        s.reliability = clamp100(s.reliability + 3)
      }
      break
    case 'increase_layer_readiness':
      for (const l of state.layers) {
        l.readyUnits = Math.min(l.maxUnits, l.readyUnits + 1)
        l.guidanceQuality = clamp100(l.guidanceQuality + 2)
      }
      state.resources.interceptReserve += 3
      break
    case 'improve_recovery': {
      const t = state.teams.find((x) => x.role === 'recovery')
      if (t) t.training = clamp100(t.training + gain)
      state.resources.recoveryTeams += 1
      break
    }
    case 'collect_video_dataset':
      state.learning.videoDataset = clamp100(state.learning.videoDataset + 12)
      state.learning.fusionQuality = clamp100(
        state.learning.fusionQuality + state.learning.videoDataset * 0.05,
      )
      state.c2.aiAssistLevel = clamp100(state.c2.aiAssistLevel + 5)
      break
  }

  state.log.push({
    turn: state.turn,
    kind: 'upgrade',
    message: `Улучшение: ${UPGRADE_LABELS[action]}.`,
    severity: 'info',
  })
  return true
}

/** Grant upgrade points between major waves */
export function maybeGrantUpgradePhase(state: GameState): void {
  const isWaveTurn = state.scenario.threatSchedule.some((w) => w.turn === state.turn)
  if (isWaveTurn && state.turn > 1) {
    state.resources.upgradePoints += 1
    state.phase = 'upgrade'
  }
}
