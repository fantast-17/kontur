import type { GameState, UpgradeAction } from '../../domain/types'
import { UPGRADE_LABELS } from '../../engine/systems/upgrades'
import { getDoctrine } from '../../data/doctrines/presets'
import {
  MAX_ORDERS_PER_TURN,
  STAFF_ORDERS,
  type OrderId,
} from '../../data/orders/catalog'

type Props = {
  state: GameState
  onToggleOrder: (id: OrderId) => void
  onUpgrade: (a: UpgradeAction) => void
  onResume: () => void
}

const ACTIONS: UpgradeAction[] = [
  'train_sensor_teams',
  'train_c2_teams',
  'train_intercept_teams',
  'improve_fusion',
  'expand_sensor_coverage',
  'increase_layer_readiness',
  'improve_recovery',
  'collect_video_dataset',
]

export function ControlPanel({ state, onToggleOrder, onUpgrade, onResume }: Props) {
  const doctrine = getDoctrine(state.doctrineId)
  const orders = STAFF_ORDERS.filter((o) =>
    state.controlMode === 'rules' ? o.rulesMode : o.manualMode,
  )

  return (
    <div className="panel controls">
      <header className="panel-head">
        <h2>Приказы</h2>
        <span className="muted">
          до {MAX_ORDERS_PER_TURN} · {doctrine.shortLabel}
        </span>
      </header>

      <div className="doctrine-chip">
        SOP: <strong>{doctrine.name}</strong>
      </div>

      <div className="order-grid">
        {orders.map((o) => {
          const active = state.selectedOrderIds.includes(o.id)
          const blocked = !active && state.selectedOrderIds.length >= MAX_ORDERS_PER_TURN
          return (
            <button
              key={o.id}
              type="button"
              className={`order-card ${active ? 'active' : ''}`}
              disabled={blocked}
              onClick={() => onToggleOrder(o.id)}
              title={o.staffPhrase}
            >
              <strong>{o.title}</strong>
              <span className="order-phrase">«{o.staffPhrase}»</span>
            </button>
          )
        })}
      </div>

      <div className="stat-grid">
        <div>
          <span className="muted">C2</span>
          <strong>{Math.round(state.c2.overload)}</strong>
        </div>
        <div>
          <span className="muted">Резерв</span>
          <strong>{state.resources.interceptReserve}</strong>
        </div>
        <div>
          <span className="muted">Развитие</span>
          <strong>{state.resources.upgradePoints}</strong>
        </div>
        <div>
          <span className="muted">Плотность</span>
          <strong>{Math.round(state.waveDensity)}</strong>
        </div>
      </div>

      {state.phase === 'upgrade' && (
        <div className="upgrade-block">
          <h3>Межволновая адаптация</h3>
          <div className="upgrade-grid">
            {ACTIONS.map((a) => (
              <button
                key={a}
                type="button"
                className="btn ghost"
                disabled={state.resources.upgradePoints < 1}
                onClick={() => onUpgrade(a)}
              >
                {UPGRADE_LABELS[a]}
              </button>
            ))}
          </div>
          <button type="button" className="btn primary" onClick={onResume}>
            Вернуться к операциям
          </button>
        </div>
      )}
    </div>
  )
}
