import type { GameState } from '../../domain/types'
import { objectLossState } from '../../domain/objectStatus'

type Props = { state: GameState }

export function ObjectsPanel({ state }: Props) {
  return (
    <div className="panel objects-panel">
      <header className="panel-head">
        <h2>Объекты</h2>
      </header>
      <ul className="obj-list">
        {state.objects.map((o) => {
          const loss = objectLossState(o.damageState)
          const ground = state.consequences.filter((c) => c.objectId === o.id)
          return (
            <li key={o.id} className={`obj-card loss-${loss.id}`}>
              <div className="obj-top">
                <div className="obj-name">{o.name}</div>
                <span className={`loss-badge loss-${loss.id}`}>{loss.short}</span>
              </div>
              <div className="obj-status-label">{loss.label}</div>
              <div className="bar-bg">
                <div className="bar-fill damage" style={{ width: `${o.damageState}%` }} />
              </div>
              <div className="muted">{loss.meaning}</div>
              {ground.length > 0 && (
                <div className="obj-ground">
                  На земле: {ground.map((g) => g.kind).join(', ')}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
