import type { FunnelStats, GameState, TurnMetrics } from '../../domain/types'
import {
  DEFEAT_C2_OVERLOAD,
  DEFEAT_CRITICAL_DAMAGE,
  VICTORY_MIN_INTEGRITY,
} from '../../domain/constants'
import { getDoctrine } from '../../data/doctrines/presets'
import { objectLossState } from '../../domain/objectStatus'

type ContourKey =
  | 'detectionScore'
  | 'classificationScore'
  | 'trackingScore'
  | 'assignmentScore'
  | 'interceptScore'

const CONTOUR_STEPS: {
  key: ContourKey
  label: string
  competence: string
}[] = [
  { key: 'detectionScore', label: 'Обнаружение', competence: 'Системная динамика' },
  { key: 'classificationScore', label: 'Идентификация', competence: 'Трансрациональность' },
  { key: 'trackingScore', label: 'Сопровождение', competence: 'Антиципация' },
  { key: 'assignmentScore', label: 'Назначение', competence: 'Системная динамика' },
  { key: 'interceptScore', label: 'Перехват', competence: 'Антиципация' },
]

function FunnelBar({ funnel }: { funnel: FunnelStats }) {
  const steps: { key: keyof FunnelStats; label: string }[] = [
    { key: 'spawned', label: 'Появилось' },
    { key: 'detected', label: 'Обнаружено' },
    { key: 'classified', label: 'Идентиф.' },
    { key: 'tracked', label: 'Сопровожд.' },
    { key: 'assigned', label: 'Назначено' },
    { key: 'intercepted', label: 'Перехвачено' },
    { key: 'leaked', label: 'Прорыв' },
  ]
  const max = Math.max(1, funnel.spawned)

  return (
    <div className="funnel" aria-label="Воронка контура">
      {steps.map((s, i) => {
        const v = funnel[s.key]
        const pct = (v / max) * 100
        const prev = i === 0 ? v : funnel[steps[i - 1].key]
        const drop = i > 0 && prev > 0 && s.key !== 'leaked' ? Math.round((1 - v / prev) * 100) : null
        return (
          <div key={s.key} className={`funnel-row${s.key === 'leaked' ? ' is-leak' : ''}`}>
            <span className="funnel-label">{s.label}</span>
            <div className="funnel-bar-bg">
              <div
                className={`funnel-bar-fill ${s.key === 'leaked' ? 'leak' : ''}`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="funnel-val">
              {v}
              {drop != null && drop > 0 ? (
                <span className="funnel-drop" title="Потери на этом звене">
                  −{drop}%
                </span>
              ) : null}
            </span>
          </div>
        )
      })}
    </div>
  )
}

function ContourMeters({ metrics }: { metrics: TurnMetrics }) {
  const ranked = [...CONTOUR_STEPS].sort((a, b) => metrics[a.key] - metrics[b.key])
  const weakestKey = ranked[0]?.key

  return (
    <div className="contour-meters" aria-label="Звенья контура">
      {CONTOUR_STEPS.map((s) => {
        const v = Math.round(metrics[s.key])
        const weak = s.key === weakestKey
        return (
          <div key={s.key} className={`contour-meter${weak ? ' is-weak' : ''}`}>
            <div className="contour-meter-top">
              <span>{s.label}</span>
              <strong>{v}%</strong>
            </div>
            <div className="contour-meter-bg">
              <div
                className="contour-meter-fill"
                style={{ width: `${Math.max(2, Math.min(100, v))}%` }}
              />
            </div>
            <span className="contour-meter-tag">{s.competence}</span>
          </div>
        )
      })}
    </div>
  )
}

function tipForWeakest(label: string): string {
  switch (label) {
    case 'Обнаружение':
      return 'Слабое обнаружение: дыры сенсорного поля или перегруз на дальних подходах.'
    case 'Идентификация':
      return 'Слабая идентификация: ложные цели и unknown съедают ресурс.'
    case 'Назначение':
      return 'Слабое назначение: перегруз C2 или доктрина не совпала с обстановкой.'
    case 'Перехват':
      return 'Слабый перехват: недообучение расчётов или ставка на last chance.'
    default:
      return 'Слабое сопровождение: трек теряется в clutter / при манёвре.'
  }
}

function endReason(state: GameState, integrity: number, winIntegrity: number): string {
  const fromLog = [...state.log].reverse().find((e) => e.kind === 'victory' || e.kind === 'defeat')
  if (fromLog?.message) return fromLog.message

  const maxDmg = Math.max(...state.objects.map((o) => o.damageState), 0)
  if (maxDmg >= DEFEAT_CRITICAL_DAMAGE) return 'Критический объект выведен из строя.'
  if (state.c2.overload >= DEFEAT_C2_OVERLOAD) return 'Коллапс C2 от перегрузки.'
  if (state.status === 'victory') {
    return `Целостность ${Math.round(integrity)}% ≥ ${winIntegrity}%.`
  }
  return `Целостность ${Math.round(integrity)}% ниже порога ${winIntegrity}%.`
}

function lessonTakeaway(state: GameState, integrity: number): string {
  const id = state.scenario.id
  const won = state.status === 'victory'
  if (id === 'lesson_object_only') {
    return won
      ? 'Редкий исход: даже «крепость» иногда держит. Сравните воронку с Уроком 0 — цена отключённых дальних рубежей всё равно видна.'
      : 'Задумано так: абсолютная объектовая защита не масштабируется. Без дальнего и среднего эшелона last chance выгорает.'
  }
  if (id === 'lesson_no_training') {
    return won
      ? 'Тренировки сработали: кадры — центр контура, а не «+5% к железу». Запомните, куда ушли редкие очки развития.'
      : 'Если очки ушли в «ещё единиц», перехват сыплется раньше волн. В следующей попытке — сначала обучение расчётов.'
  }
  if (id === 'lesson_blind_c2') {
    return won
      ? 'Дисциплина по decoy сохранила резерв к реальной волне. Идентификация — не роскошь при слепом C2.'
      : 'Стрельба «по всему» сжигает магазин на ложных. Доктрина «сначала отличить» и приказ на ID — ключ урока.'
  }
  // tutorial / default
  return won
    ? `Контур удержан (целостность ${Math.round(integrity)}%). Смотрите, какое звено воронки было самым узким — его усиливайте первым.`
    : `Контур не удержал порог. Узкое место воронки — точка следующей тренировки, а не «ещё ПВО у объекта».`
}

function competenceFocus(weakLabel: string | null): { title: string; body: string } {
  if (weakLabel === 'Идентификация') {
    return {
      title: 'Трансрациональность',
      body: 'Пришлось выбирать между «стрелять сразу» и «проверить класс». Цена ошибки — резерв и прорыв позже.',
    }
  }
  if (weakLabel === 'Обнаружение' || weakLabel === 'Назначение') {
    return {
      title: 'Системная динамика',
      body: 'Задержки и истощение: сенсорное поле и C2 связаны. Дыра на подходе отзывается у объекта через несколько ходов.',
    }
  }
  return {
    title: 'Антиципация',
    body: 'Ставка на следующий ход угрозы (ETA, коридор, эшелон) важнее реакции на уже «горящий» трек у объекта.',
  }
}

type Props = { state: GameState; onReset: () => void }

export function Debrief({ state, onReset }: Props) {
  const ended = state.status === 'victory' || state.status === 'defeat'
  const doctrine = getDoctrine(state.doctrineId)

  const metrics = state.lastMetrics
  const weakest =
    metrics == null
      ? null
      : ([...CONTOUR_STEPS]
          .map((s) => [s.label, metrics[s.key]] as [string, number])
          .sort((a, b) => a[1] - b[1])[0] ?? null)

  if (!ended) {
    return (
      <div className="panel debrief debrief-live">
        <header className="panel-head">
          <h2>Контур в работе</h2>
          <span className="muted">счёт {Math.round(state.score)}</span>
        </header>
        <FunnelBar funnel={state.funnel} />
        {metrics && <ContourMeters metrics={metrics} />}
        <p className="hint tiny">Полный разбор, критерии и вывод урока — после завершения миссии.</p>
      </div>
    )
  }

  const integrity =
    state.objects.reduce((s, o) => s + (100 - o.damageState), 0) / Math.max(1, state.objects.length)
  const winIntegrity =
    state.scenario.objectives.find((o) => o.kind === 'min_integrity')?.threshold ??
    VICTORY_MIN_INTEGRITY
  const reason = endReason(state, integrity, winIntegrity)
  const takeaway = lessonTakeaway(state, integrity)
  const competence = competenceFocus(weakest?.[0] ?? null)
  const tip = weakest ? tipForWeakest(weakest[0]) : null
  const leakPct = state.funnel.spawned
    ? Math.round((state.funnel.leaked / state.funnel.spawned) * 100)
    : 0

  return (
    <div className={`panel debrief debrief-final is-${state.status}`}>
      <header className="debrief-outcome">
        <div className="debrief-outcome-main">
          <p className="debrief-kicker">{state.lessonTitle || state.scenario.name}</p>
          <h2>{state.status === 'victory' ? 'Успех контура' : 'Провал контура'}</h2>
          <p className="debrief-reason">{reason}</p>
        </div>
        <div className="debrief-outcome-stats" aria-label="Ключевые итоги">
          <div>
            <span className="muted">Целостность</span>
            <strong
              className={
                state.status === 'victory' ? 'ok' : integrity < winIntegrity ? 'bad' : 'warn'
              }
            >
              {Math.round(integrity)}%
            </strong>
            <span className="tiny muted">порог {winIntegrity}%</span>
          </div>
          <div>
            <span className="muted">Прорыв</span>
            <strong className={leakPct > 35 ? 'bad' : state.status === 'victory' ? 'ok' : ''}>
              {leakPct}%
            </strong>
            <span className="tiny muted">
              {state.funnel.leaked}/{state.funnel.spawned}
            </span>
          </div>
          <div>
            <span className="muted">Счёт</span>
            <strong>{Math.round(state.score)}</strong>
            <span className="tiny muted">ход {state.turn}</span>
          </div>
        </div>
      </header>

      <div className="insight-block">
        <h3>Воронка контура</h3>
        <FunnelBar funnel={state.funnel} />
        {metrics && <ContourMeters metrics={metrics} />}
        <p className="insight">
          Узкое звено:{' '}
          <strong>
            {weakest ? `${weakest[0]} (${Math.round(weakest[1])}%)` : 'нет данных'}
          </strong>
        </p>
        {tip && <p className="hint">{tip}</p>}
      </div>

      <div className="insight-block debrief-competence">
        <h3>Когнитивный фокус · {competence.title}</h3>
        <p className="insight-lead">{competence.body}</p>
      </div>

      <div className="insight-block">
        <h3>Объекты и критерии</h3>
        <ul className="debrief-objects">
          {state.objects.map((o) => {
            const loss = objectLossState(o.damageState)
            return (
              <li key={o.id} className={`st-${loss.id}`}>
                <span>{o.name}</span>
                <span>
                  {loss.short} · {Math.round(100 - o.damageState)}%
                </span>
              </li>
            )
          })}
        </ul>
        <ul className="rules-list debrief-criteria">
          <li>
            Мгновенное поражение: ущерб объекта ≥ {DEFEAT_CRITICAL_DAMAGE}% или C2 ≥{' '}
            {DEFEAT_C2_OVERLOAD}
          </li>
          <li>C2 сейчас: {Math.round(state.c2.overload)} · резерв: {state.resources.interceptReserve}</li>
          <li>{state.winHint}</li>
        </ul>
      </div>

      <div className="insight-block highlight">
        <h3>Что забрать с собой</h3>
        <p className="insight-lead">{takeaway}</p>
        <p className="hint debrief-goal">Цель урока: {state.learningGoal}</p>
        <p className="hint">
          Доктрина: {doctrine.name}. Режим:{' '}
          {state.controlMode === 'rules' ? 'правила + приказы' : 'ручные назначения'}.
        </p>
        <ol className="insight-steps">
          {state.howToPlay.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </div>

      <button type="button" className="btn primary" onClick={onReset}>
        К выбору следующего урока
      </button>
    </div>
  )
}
