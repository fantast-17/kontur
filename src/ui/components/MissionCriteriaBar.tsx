import {
  DEFEAT_C2_OVERLOAD,
  DEFEAT_CRITICAL_DAMAGE,
  VICTORY_MIN_INTEGRITY,
} from '../../domain/constants'
import type { GameState } from '../../domain/types'

type Props = { state: GameState }

function meterClass(value: number, goodMin?: number): string {
  if (goodMin != null) {
    if (value < goodMin) return 'crit-bad'
    if (value < goodMin + 10) return 'crit-warn'
    return 'crit-ok'
  }
  return 'crit-ok'
}

export function MissionCriteriaBar({ state }: Props) {
  const integrity =
    state.objects.reduce((s, o) => s + (100 - o.damageState), 0) / Math.max(1, state.objects.length)
  const maxObjectDamage = Math.max(...state.objects.map((o) => o.damageState), 0)
  const readiness =
    state.layers.reduce((s, l) => s + (l.maxUnits > 0 ? (l.readyUnits / l.maxUnits) * 100 : 0), 0) /
    Math.max(1, state.layers.filter((l) => l.maxUnits > 0).length)

  const integrityObj = state.scenario.objectives.find((o) => o.kind === 'min_integrity')
  const readinessObj = state.scenario.objectives.find((o) => o.kind === 'min_readiness')
  const surviveObj = state.scenario.objectives.find((o) => o.kind === 'survive_waves')

  const winIntegrity = integrityObj?.threshold ?? VICTORY_MIN_INTEGRITY
  const winReadiness = readinessObj?.threshold ?? 40
  const totalTurns = surviveObj?.threshold ?? state.scenario.totalTurns

  const nearDefeat =
    maxObjectDamage >= DEFEAT_CRITICAL_DAMAGE - 15 || state.c2.overload >= DEFEAT_C2_OVERLOAD - 15

  return (
    <section className={`criteria-bar ${nearDefeat ? 'criteria-alert' : ''}`}>
      <div className="criteria-head">
        <div>
          <span className="criteria-kicker">Критерии миссии</span>
          <strong className="criteria-title">{state.scenario.name}</strong>
        </div>
        <p className="criteria-win-hint">{state.winHint}</p>
      </div>

      <div className="criteria-grid">
        <div className="criteria-block win">
          <h3>Победа, если к концу миссии</h3>
          <ul>
            <li>
              Пройти все волны:{' '}
              <strong>
                ход {state.turn}/{totalTurns}
              </strong>
            </li>
            <li className={meterClass(integrity, winIntegrity)}>
              Целостность объектов ≥ {winIntegrity}%:{' '}
              <strong>сейчас {Math.round(integrity)}%</strong>
            </li>
            {readinessObj && (
              <li className={meterClass(readiness, winReadiness)}>
                Готовность эшелонов ≥ {winReadiness}%:{' '}
                <strong>сейчас {Math.round(readiness)}%</strong>
              </li>
            )}
          </ul>
        </div>

        <div className="criteria-block lose">
          <h3>Поражение немедленно, если</h3>
          <ul>
            <li className={maxObjectDamage >= DEFEAT_CRITICAL_DAMAGE - 20 ? 'crit-warn' : ''}>
              Ущерб любого объекта ≥ {DEFEAT_CRITICAL_DAMAGE}%:{' '}
              <strong>макс. сейчас {Math.round(maxObjectDamage)}%</strong>
            </li>
            <li className={state.c2.overload >= DEFEAT_C2_OVERLOAD - 20 ? 'crit-warn' : ''}>
              Коллапс C2 (перегруз ≥ {DEFEAT_C2_OVERLOAD}):{' '}
              <strong>сейчас {Math.round(state.c2.overload)}</strong>
            </li>
            <li>Или к финалу целостность / готовность ниже порогов победы</li>
          </ul>
        </div>
      </div>
    </section>
  )
}
