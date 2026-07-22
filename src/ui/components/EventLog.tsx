import type { GameState } from '../../domain/types'

type Props = { state: GameState; compact?: boolean }

export function EventLog({ state, compact = false }: Props) {
  const recent = [...state.log].slice(compact ? -7 : -14).reverse()

  return (
    <div className={`panel event-log ${compact ? 'event-log-live' : ''}`}>
      <header className="panel-head">
        <h2>{compact ? 'Лента событий' : 'Журнал'}</h2>
        <span className="muted">живьём</span>
      </header>
      {recent.length === 0 ? (
        <p className="empty">Пока тихо.</p>
      ) : (
        <ul className={compact ? 'live-feed' : undefined}>
          {recent.map((e, i) => (
            <li key={`${e.turn}-${e.kind}-${i}`} className={`log-${e.severity} ${compact ? 'live-item' : ''}`}>
              <div className="live-meta">
                <span className="log-turn">T{e.turn}</span>
                <span className={`live-sev sev-${e.severity}`}>
                  {e.severity === 'critical' ? 'КРИТ' : e.severity === 'warn' ? 'ВНИМ' : 'ИНФО'}
                </span>
              </div>
              <p className="live-msg">{e.message}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
