import {
  DEFEAT_C2_OVERLOAD,
  DEFEAT_CRITICAL_DAMAGE,
  VICTORY_MIN_INTEGRITY,
} from '../../domain/constants'
import type { GameState } from '../../domain/types'

type Props = { state: GameState; compact?: boolean }

/** Always-visible mission frame: turn status + win/lose criteria */
export function MissionStatusStrip({ state, compact = false }: Props) {
  const integrity =
    state.objects.reduce((s, o) => s + (100 - o.damageState), 0) / Math.max(1, state.objects.length)
  const maxObjectDamage = Math.max(...state.objects.map((o) => o.damageState), 0)
  const integrityObj = state.scenario.objectives.find((o) => o.kind === 'min_integrity')
  const winIntegrity = integrityObj?.threshold ?? VICTORY_MIN_INTEGRITY
  const totalTurns =
    state.scenario.objectives.find((o) => o.kind === 'survive_waves')?.threshold ??
    state.scenario.totalTurns
  const nearDefeat =
    maxObjectDamage >= DEFEAT_CRITICAL_DAMAGE - 15 || state.c2.overload >= DEFEAT_C2_OVERLOAD - 15

  if (compact) {
    return (
      <div className={`mission-strip-compact ${nearDefeat ? 'alert' : ''}`}>
        <span>
          Ход <strong>{state.turn}/{totalTurns}</strong>
        </span>
        <span>
          Целостн. <strong className={integrity < winIntegrity ? 'metric-bad' : ''}>{Math.round(integrity)}%</strong>
        </span>
        <span>
          Ущерб <strong className={maxObjectDamage >= 40 ? 'metric-warn' : ''}>{Math.round(maxObjectDamage)}%</strong>
        </span>
        <span>
          C2 <strong className={state.c2.overload >= 80 ? 'metric-bad' : ''}>{Math.round(state.c2.overload)}</strong>
        </span>
        <span className="mc-mini win">победа ≥{winIntegrity}%</span>
        <span className="mc-mini lose">пораж. ≥{DEFEAT_CRITICAL_DAMAGE}% / C2≥{DEFEAT_C2_OVERLOAD}</span>
      </div>
    )
  }

  return (
    <div className={`mission-frame ${nearDefeat ? 'alert' : ''}`}>
      <div className="mission-frame-top">
        <div className="mss-item">
          <span className="muted">Ход</span>
          <strong>
            {state.turn}/{totalTurns}
          </strong>
        </div>
        <div className="mss-item">
          <span className="muted">Целостность сети</span>
          <strong className={integrity < winIntegrity ? 'metric-bad' : ''}>
            {Math.round(integrity)}%
          </strong>
        </div>
        <div className="mss-item">
          <span className="muted">Худший объект</span>
          <strong className={maxObjectDamage >= 40 ? 'metric-warn' : ''}>
            {Math.round(maxObjectDamage)}%
          </strong>
        </div>
        <div className="mss-item">
          <span className="muted">Перегруз C2</span>
          <strong className={state.c2.overload >= 80 ? 'metric-bad' : ''}>
            {Math.round(state.c2.overload)}
          </strong>
        </div>
        <div className="mss-item">
          <span className="muted">Резерв</span>
          <strong>{state.resources.interceptReserve}</strong>
        </div>
      </div>

      <div className="mission-criteria-row">
        <div className="mc-win">
          <span className="mc-label">Победа</span>
          <span>
            пройти все волны · целостность ≥ {winIntegrity}% к концу
            <em> (сейчас {Math.round(integrity)}%)</em>
          </span>
        </div>
        <div className="mc-lose">
          <span className="mc-label">Поражение</span>
          <span>
            любой объект ≥ {DEFEAT_CRITICAL_DAMAGE}% ущерба · или C2 ≥ {DEFEAT_C2_OVERLOAD}
            <em>
              {' '}
              (сейчас макс. {Math.round(maxObjectDamage)}% · C2 {Math.round(state.c2.overload)})
            </em>
          </span>
        </div>
      </div>
    </div>
  )
}
