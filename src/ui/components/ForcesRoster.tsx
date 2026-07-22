import { LAYER_LABELS } from '../../domain/constants'
import { getLayerRule, siteRoleLabel } from '../../data/deployment/rules'
import type { GameState } from '../../domain/types'

type Props = { state: GameState; deployMode?: boolean }

/** Roster that makes «Силы и средства» readable as a force table */
export function ForcesRoster({ state, deployMode }: Props) {
  return (
    <aside className="panel forces-roster">
      <header className="panel-head">
        <h2>Чем прикрыто</h2>
        <span className="muted">{deployMode ? 'развёртывание' : 'табель'}</span>
      </header>
      {deployMode ? (
        <p className="forces-intro">
          Табель сменного пакета: куда уже поставлены зоны и посты. Почему лимиты такие — в блоке
          «Пакет сил на эту смену» сверху.
        </p>
      ) : (
        <p className="forces-intro">
          Какие эшелоны готовы бить и где сенсоры видят (или не видят) подходы.
        </p>
      )}

      <h3 className="forces-h">Эшелоны</h3>
      <ul className="forces-list">
        {state.layers.map((l) => {
          const pct = l.maxUnits > 0 ? (l.readyUnits / l.maxUnits) * 100 : 0
          const off = l.maxUnits <= 0
          const rule = getLayerRule(l.category)
          const zones = l.coverageNodes
            .map((id) => {
              const n = state.map.nodes.find((x) => x.id === id)
              return n?.label ?? id
            })
            .join(' · ')
          return (
            <li key={l.id} className={off ? 'force-off' : ''}>
              <div className="force-row">
                <strong>{l.name}</strong>
                <span>{off ? 'выкл' : `${l.readyUnits}/${l.maxUnits}`}</span>
              </div>
              <div className="bar-bg">
                <div className="bar-fill force" style={{ width: `${pct}%` }} />
              </div>
              <div className="muted">
                {LAYER_LABELS[l.category]} · зона {l.coverageNodes.length}/{rule.maxSlots}
                {l.reloadCounter > 0 ? ` · перезарядка ${l.reloadCounter}` : ''}
              </div>
              {!off && <div className="force-zones muted">{zones || '—'}</div>}
            </li>
          )
        })}
      </ul>

      <h3 className="forces-h">Сенсоры</h3>
      <ul className="forces-list">
        {state.sensors.map((s) => {
          const node = state.map.nodes.find((n) => n.id === s.nodeId)
          return (
            <li key={s.id}>
              <div className="force-row">
                <strong>
                  {s.type.toUpperCase()} ·{' '}
                  {node ? `${siteRoleLabel(node.kind)} «${node.label}»` : s.nodeId}
                </strong>
                <span className={s.online ? 'on' : 'off'}>{s.online ? 'онлайн' : 'оффлайн'}</span>
              </div>
              <div className="muted">
                дальность ~{s.rangeKm} · надёжность {s.reliability}%
              </div>
            </li>
          )
        })}
      </ul>

      <p className="hint tiny">
        {deployMode
          ? 'Выберите пояс эшелона или сенсор на карте, затем сектор с подписью. «Завершить развёртывание» зафиксирует ставку.'
          : 'Пояса центрированы на ядре защищаемых объектов; лучи — назначенные секторы.'}
      </p>
    </aside>
  )
}
