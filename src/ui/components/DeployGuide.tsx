import { useState } from 'react'
import type { MapSelection } from './OperationsMap'
import type { GameState } from '../../domain/types'
import { getLayerRule, siteRoleLabel } from '../../data/deployment/rules'
import { getForcePackageBrief, LAYER_FORCE_NOTES } from '../../data/deployment/forcePackage'
import { LAYER_LABELS } from '../../domain/constants'

type Props = {
  state: GameState
  selection: MapSelection
  mapIsForces: boolean
  onSwitchForces: () => void
  onConfirm: () => void
}

/**
 * Step-by-step how-to for pre-combat deployment — always visible while deploying.
 */
export function DeployGuide({ state, selection, mapIsForces, onSwitchForces, onConfirm }: Props) {
  const [showWhy, setShowWhy] = useState(true)
  const brief = getForcePackageBrief(state)
  const layer =
    selection?.kind === 'layer'
      ? state.layers.find((l) => l.category === selection.id)
      : undefined
  const sensor =
    selection?.kind === 'sensor' ? state.sensors.find((s) => s.id === selection.id) : undefined
  const rule = layer ? getLayerRule(layer.category) : null
  const layerNote = layer ? LAYER_FORCE_NOTES[layer.category] : null

  let stepNow = 1
  if (!mapIsForces) stepNow = 1
  else if (!selection) stepNow = 2
  else if (selection.kind === 'sensor' || selection.kind === 'layer') stepNow = 3
  else stepNow = 2

  return (
    <section className="deploy-guide" aria-label="Как провести развёртывание">
      <header className="deploy-guide-head">
        <div>
          <h2>Как развернуть силы</h2>
          <p className="deploy-guide-lead">
            До первого хода — расстановка сменного пакета. Слотов мало не «для сложности», а потому
            что силы уже разведены по другим объектам после налётов.
          </p>
        </div>
        <button type="button" className="btn primary" onClick={onConfirm}>
          Завершить развёртывание
        </button>
      </header>

      <div className="deploy-force-brief">
        <button
          type="button"
          className="deploy-force-toggle"
          aria-expanded={showWhy}
          onClick={() => setShowWhy((v) => !v)}
        >
          <span>
            <strong>{brief.title}</strong>
            <span className="muted">
              {' '}
              · резерв {brief.snapshot.interceptReserve} · C2 {brief.snapshot.attention} · сенсоров{' '}
              {brief.snapshot.sensorCount}
            </span>
          </span>
          <span className="deploy-force-chevron" aria-hidden>
            {showWhy ? '▾' : '▸'}
          </span>
        </button>
        {showWhy && (
          <div className="deploy-force-body">
            <p className="deploy-force-lead">{brief.lead}</p>
            <p className="deploy-force-backdrop">{brief.backdrop}</p>

            <div className="deploy-force-grid" role="list">
              {brief.layers.map((n) => {
                const live = state.layers.find((l) => l.category === n.category)
                const off = !live || live.maxUnits <= 0
                return (
                  <article
                    key={n.category}
                    className={`deploy-force-card${off ? ' is-off' : ''}`}
                    role="listitem"
                  >
                    <header>
                      <strong>{n.title}</strong>
                      <span>{off ? 'не выделен в этот пакет' : n.slots}</span>
                    </header>
                    <p>{n.why}</p>
                  </article>
                )
              })}
              <article className="deploy-force-card" role="listitem">
                <header>
                  <strong>{brief.sensors.title}</strong>
                  <span>{brief.sensors.countLabel}</span>
                </header>
                <p>{brief.sensors.why}</p>
              </article>
              <article className="deploy-force-card" role="listitem">
                <header>
                  <strong>{brief.reserve.title}</strong>
                  <span>
                    резерв {brief.snapshot.interceptReserve} · внимание {brief.snapshot.attention}
                  </span>
                </header>
                <p>{brief.reserve.why}</p>
              </article>
            </div>

            {brief.footnotes.length > 0 && (
              <ul className="deploy-force-footnotes">
                {brief.footnotes.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {!mapIsForces && (
        <div className="deploy-guide-alert">
          Сейчас открыта «Обстановка». Переключитесь на{' '}
          <button type="button" className="linkish deploy-guide-link" onClick={onSwitchForces}>
            «Чем прикрыто»
          </button>{' '}
          — там идёт развёртывание.
        </div>
      )}

      <ol className="deploy-steps">
        <li className={stepNow === 1 ? 'is-current' : stepNow > 1 ? 'is-done' : ''}>
          <span className="deploy-step-num">1</span>
          <div>
            <strong>Откройте «Чем прикрыто»</strong>
            <p>Вкладки сверху карты: «Обстановка» | «Чем прикрыто». Нужна вторая.</p>
          </div>
        </li>
        <li className={stepNow === 2 ? 'is-current' : stepNow > 2 ? 'is-done' : ''}>
          <span className="deploy-step-num">2</span>
          <div>
            <strong>Выберите, что правите</strong>
            <p>
              Клик по <em>цветному поясу</em> эшелона (Дальний / Средний / …) или по{' '}
              <em>маркеру сенсора</em> (прямоугольник с буквой над кругом дальности).
            </p>
          </div>
        </li>
        <li className={stepNow === 3 ? 'is-current' : ''}>
          <span className="deploy-step-num">3</span>
          <div>
            <strong>Кликните сектор на карте</strong>
            {sensor ? (
              <p className="deploy-step-live">
                Выбран сенсор <strong>{sensor.type.toUpperCase()}</strong>. Кликните подход, коридор
                или объект с подписью — сенсор переедет туда. В пакете только четыре поста.
              </p>
            ) : layer && rule && layerNote ? (
              <p className="deploy-step-live">
                Выбран <strong>{LAYER_LABELS[layer.category]}</strong> ({layer.coverageNodes.length}/
                {rule.maxSlots} {rule.slotNoun}). {layerNote.why}
                {layer.coverageNodes.length >= rule.maxSlots
                  ? ' Лимит пакета заполнен — снимите сектор, чтобы взять другой.'
                  : ''}
              </p>
            ) : (
              <p>
                Появятся подписи вроде «Северный подход», «коридор», «объект». Клик по ним —
                назначить зону эшелона или место сенсора.
              </p>
            )}
          </div>
        </li>
        <li>
          <span className="deploy-step-num">4</span>
          <div>
            <strong>Зафиксируйте ставку</strong>
            <p>
              «Завершить развёртывание» фиксирует пакет на смену. Позиции больше не двигаются —
              дальше только приказы и ход.
            </p>
          </div>
        </li>
      </ol>

      <div className="deploy-guide-legend">
        <div>
          <strong>Лимиты пакета (куда можно)</strong>
          <ul>
            <li>
              <b>Дальний</b> — внешние <em>подходы</em> · {LAYER_FORCE_NOTES.long.slots}
            </li>
            <li>
              <b>Средний</b> — <em>коридоры</em> · {LAYER_FORCE_NOTES.medium.slots}
            </li>
            <li>
              <b>Ближний</b> — <em>ядро / объекты</em> · {LAYER_FORCE_NOTES.close.slots}
            </li>
            <li>
              <b>Последний шанс</b> — только <em>объекты</em> · {LAYER_FORCE_NOTES.last_chance.slots}
            </li>
            <li>
              <b>Сенсор</b> — один пост = одна позиция (подход / коридор / объект)
            </li>
          </ul>
        </div>
        <div className="deploy-guide-now">
          <strong>Сейчас</strong>
          {!mapIsForces && <p>Нужен режим «Чем прикрыто».</p>}
          {mapIsForces && !selection && (
            <p>Ничего не выбрано — кликните пояс эшелона или сенсор.</p>
          )}
          {mapIsForces && sensor && (
            <p>
              Сенсор {sensor.type.toUpperCase()}
              {(() => {
                const n = state.map.nodes.find((x) => x.id === sensor.nodeId)
                return n ? ` · ${siteRoleLabel(n.kind)} «${n.label}»` : ''
              })()}
            </p>
          )}
          {mapIsForces && layer && rule && (
            <p>
              {LAYER_LABELS[layer.category]} · зона {layer.coverageNodes.length}/{rule.maxSlots}
              {layer.maxUnits <= 0 ? ' · не в пакете' : ''}
            </p>
          )}
          {mapIsForces && selection && selection.kind !== 'sensor' && selection.kind !== 'layer' && (
            <p>Выберите пояс или сенсор (не объект/коридор).</p>
          )}
        </div>
      </div>
    </section>
  )
}
