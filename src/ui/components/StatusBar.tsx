import type { GameState } from '../../domain/types'

type Props = {
  state: GameState
  onResetToSetup: () => void
  onToggleDebug: () => void
}

const phaseLabel = {
  setup: 'Подготовка',
  ops: 'Операции',
  upgrade: 'Развитие',
  debrief: 'Разбор',
} as const

export function StatusBar({ state, onResetToSetup, onToggleDebug }: Props) {
  return (
    <header className="status-bar status-bar-slim">
      <div className="brand-block">
        <div className="brand">КОНТУР</div>
        <div className="brand-sub">{state.scenario.name}</div>
      </div>
      <div className="status-metrics">
        <div>
          <span className="muted">Фаза</span>
          <strong>{phaseLabel[state.phase]}</strong>
        </div>
        <div>
          <span className="muted">Режим</span>
          <strong>{state.controlMode === 'rules' ? 'Правила' : 'Ручной'}</strong>
        </div>
        <div>
          <span className="muted">Счёт</span>
          <strong>{Math.round(state.score)}</strong>
        </div>
      </div>
      <div className="status-corner">
        <button type="button" className="linkish" onClick={onResetToSetup} title="Выбор урока">
          К урокам
        </button>
        <button
          type="button"
          className="linkish"
          onClick={onToggleDebug}
          title="Показать истинные цели поверх треков (для разбора)"
        >
          {state.revealThreatsForDebug ? 'Скрыть истину' : 'Истина целей'}
        </button>
      </div>
    </header>
  )
}
