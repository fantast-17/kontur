import { useId, useState } from 'react'
import { ALL_SCENARIOS } from '../../data/scenarios/catalog'
import { DOCTRINE_PRESETS } from '../../data/doctrines/presets'
import { DENSITY_PACKS, LAYOUT_PACKS } from '../../data/layouts/catalog'
import { TERRAIN_PACKS } from '../../data/terrains/catalog'
import type {
  ControlMode,
  DensityId,
  DoctrineId,
  GameState,
  LayoutId,
  TerrainId,
} from '../../domain/types'
import frameFacility from '../../assets/title/facility.png'
import frameOps from '../../assets/title/ops.png'
import frameDrones from '../../assets/title/drones.png'

type SetupView = 'title' | 'details'

type Props = {
  state: GameState
  onSelectScenario: (id: string) => void
  onSelectDoctrine: (id: DoctrineId) => void
  onSelectControlMode: (mode: ControlMode) => void
  onSelectTerrain: (id: TerrainId) => void
  onSelectLayout: (id: LayoutId) => void
  onSelectDensity: (id: DensityId) => void
  onStart: () => void
}

const SETUP_SUBTITLE =
  'Тренажёр эшелонированной обороны от дронов в условиях повышенной неопределённости'

function ContourMark({ className }: { className?: string }) {
  const uid = useId().replace(/:/g, '')
  const core = `contourCore-${uid}`
  const fog = `contourFog-${uid}`
  const soft = `contourSoft-${uid}`

  return (
    <svg
      className={className}
      viewBox="0 0 320 260"
      aria-hidden
      focusable="false"
    >
      <defs>
        <radialGradient id={core} cx="50%" cy="58%" r="42%">
          <stop offset="0%" stopColor="#c4a35a" stopOpacity="0.28" />
          <stop offset="70%" stopColor="#1a3028" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#0b1210" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={fog} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#7f9588" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#7f9588" stopOpacity="0" />
        </linearGradient>
        <filter id={soft} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.2" />
        </filter>
      </defs>

      <ellipse cx="160" cy="210" rx="128" ry="28" fill="#121c18" stroke="#2a3d34" strokeWidth="1" />
      <path
        d="M40 208 C90 188 130 182 160 182 C190 182 230 188 280 208"
        fill="none"
        stroke="#2a3d34"
        strokeWidth="1.2"
      />

      <ellipse cx="70" cy="96" rx="54" ry="36" fill={`url(#${fog})`} filter={`url(#${soft})`} />
      <ellipse cx="92" cy="118" rx="40" ry="24" fill={`url(#${fog})`} opacity="0.7" />

      <circle cx="160" cy="150" r="92" fill={`url(#${core})`} />

      <path
        d="M78 150 A82 82 0 0 1 242 150"
        fill="none"
        stroke="#3d5a4a"
        strokeWidth="10"
        strokeLinecap="round"
        opacity="0.35"
      />
      <path
        d="M78 150 A82 82 0 0 1 242 150"
        fill="none"
        stroke="#5a9e78"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="2 8"
      />
      <path
        d="M98 150 A62 62 0 0 1 222 150"
        fill="none"
        stroke="#c4a35a"
        strokeWidth="8"
        strokeLinecap="round"
        opacity="0.28"
      />
      <path
        d="M98 150 A62 62 0 0 1 222 150"
        fill="none"
        stroke="#c4a35a"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M118 150 A42 42 0 0 1 202 150"
        fill="none"
        stroke="#d7e4dc"
        strokeWidth="6"
        strokeLinecap="round"
        opacity="0.18"
      />
      <path
        d="M118 150 A42 42 0 0 1 202 150"
        fill="none"
        stroke="#e8eee8"
        strokeWidth="2"
        strokeLinecap="round"
      />

      <text x="52" y="148" fill="#5a9e78" fontSize="9" fontFamily="Barlow Condensed, sans-serif" letterSpacing="1">
        ДАЛЬНИЙ
      </text>
      <text x="78" y="128" fill="#c4a35a" fontSize="9" fontFamily="Barlow Condensed, sans-serif" letterSpacing="1">
        СРЕДНИЙ
      </text>
      <text x="104" y="112" fill="#d7e4dc" fontSize="9" fontFamily="Barlow Condensed, sans-serif" letterSpacing="1">
        БЛИЖНИЙ
      </text>

      <g transform="translate(160 158)">
        <rect x="-18" y="-14" width="36" height="24" rx="2" fill="#1b2922" stroke="#c4a35a" strokeWidth="1.6" />
        <rect x="-10" y="-22" width="20" height="10" rx="1" fill="#24362e" stroke="#c4a35a" strokeWidth="1.2" />
        <circle cx="0" cy="-2" r="3" fill="#c4a35a" />
        <text
          y="28"
          textAnchor="middle"
          fill="#c4a35a"
          fontSize="8"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="1.2"
        >
          ОБЪЕКТ
        </text>
      </g>

      <g transform="translate(214 118)">
        <circle r="7" fill="#15201b" stroke="#5a9e78" strokeWidth="1.5" />
        <path d="M0 -11 L3 -4 L0 -6 L-3 -4 Z" fill="#5a9e78" />
        <path
          d="M10 -2 A14 14 0 0 0 4 -12"
          fill="none"
          stroke="#5a9e78"
          strokeWidth="1.2"
          opacity="0.8"
        />
        <path
          d="M14 2 A20 20 0 0 0 6 -16"
          fill="none"
          stroke="#5a9e78"
          strokeWidth="1"
          opacity="0.45"
        />
      </g>

      <g fill="#c45c4a" stroke="#c45c4a">
        <g transform="translate(36 72)">
          <ellipse cx="0" cy="0" rx="10" ry="3.5" fill="#c45c4a" opacity="0.9" />
          <line x1="-14" y1="-5" x2="14" y2="5" strokeWidth="1.3" />
          <line x1="-14" y1="5" x2="14" y2="-5" strokeWidth="1.3" />
          <circle cx="8" cy="0" r="1.6" fill="#f0d0c8" stroke="none" />
        </g>
        <g transform="translate(58 48) scale(0.85)">
          <ellipse cx="0" cy="0" rx="10" ry="3.5" fill="#c45c4a" opacity="0.75" />
          <line x1="-14" y1="-5" x2="14" y2="5" strokeWidth="1.3" />
          <line x1="-14" y1="5" x2="14" y2="-5" strokeWidth="1.3" />
        </g>
        <g transform="translate(44 108) scale(0.7)">
          <ellipse cx="0" cy="0" rx="10" ry="3.5" fill="#c45c4a" opacity="0.65" />
          <line x1="-14" y1="-5" x2="14" y2="5" strokeWidth="1.3" />
          <line x1="-14" y1="5" x2="14" y2="-5" strokeWidth="1.3" />
        </g>
      </g>

      <path
        d="M50 72 C78 86 100 112 124 138"
        fill="none"
        stroke="#c45c4a"
        strokeWidth="1"
        strokeDasharray="3 4"
        opacity="0.55"
      />
      <path
        d="M62 50 C92 70 118 108 136 140"
        fill="none"
        stroke="#c45c4a"
        strokeWidth="1"
        strokeDasharray="3 4"
        opacity="0.4"
      />

      <text
        x="28"
        y="36"
        fill="#c45c4a"
        fontSize="9"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="1.4"
      >
        УГРОЗА · БПЛА
      </text>
      <text
        x="24"
        y="248"
        fill="#7f9588"
        fontSize="8"
        fontFamily="Barlow Condensed, sans-serif"
        letterSpacing="1.2"
      >
        НЕОПРЕДЕЛЁННОСТЬ ПОДХОДОВ
      </text>
    </svg>
  )
}

function TitleMosaic() {
  return (
    <div className="setup-mosaic" aria-hidden>
      <figure className="setup-mosaic-cell setup-mosaic-schematic">
        <ContourMark className="setup-mosaic-schematic-svg" />
        <figcaption>Схема контура</figcaption>
      </figure>
      <figure className="setup-mosaic-cell setup-mosaic-wide">
        <img src={frameFacility} alt="" />
        <figcaption>Объект под угрозой</figcaption>
      </figure>
      <figure className="setup-mosaic-cell">
        <img src={frameDrones} alt="" />
        <figcaption>Подход роя</figcaption>
      </figure>
      <figure className="setup-mosaic-cell">
        <img src={frameOps} alt="" />
        <figcaption>Стол решений</figcaption>
      </figure>
    </div>
  )
}

export function MissionSetup({
  state,
  onSelectScenario,
  onSelectDoctrine,
  onSelectControlMode,
  onSelectTerrain,
  onSelectLayout,
  onSelectDensity,
  onStart,
}: Props) {
  const [view, setView] = useState<SetupView>('title')
  const terrain = TERRAIN_PACKS.find((t) => t.id === state.terrainId)
  const layout = LAYOUT_PACKS.find((l) => l.id === state.layoutId)
  const dens = DENSITY_PACKS.find((d) => d.id === state.densityId)
  const doctrine = DOCTRINE_PRESETS.find((d) => d.id === state.doctrineId)
  const scenarioIndex = ALL_SCENARIOS.findIndex((s) => s.id === state.scenario.id)

  return (
    <div className={`setup-screen setup-view-${view}`}>
      <div className="setup-atmosphere" aria-hidden />

      {view === 'title' ? (
        <section className="setup-poster" aria-label="Титул КОНТУР">
          <div className="setup-poster-mark">
            <TitleMosaic />
            <div className="setup-brand">КОНТУР</div>
            <p className="setup-subtitle">{SETUP_SUBTITLE}</p>
          </div>

          <div className="setup-poster-copy">
            <p className="setup-logline-format">
              Имитационная модель для командно-штабных учений: один командир ведёт контур ПВО против
              беспилотных угроз — не симулятор стрельбы, а полигон решений под давлением времени.
            </p>
            <ul className="setup-logline-hooks">
              <li>Рой дешевле ракеты — но каждая ракета решает, что останется без прикрытия.</li>
              <li>Ложная цель дороже настоящей: цена ошибки — не в кадрах, а в приоритетах.</li>
              <li>Эшелон, который «держит всё», не держит ничего: ресурс конечен, а угроза — нет.</li>
              <li>Победа — не «сбил всё», а удержал смысл контура, когда карта врёт и время тает.</li>
            </ul>
          </div>

          <div className="setup-poster-actions">
            <button
              type="button"
              className="btn primary btn-lg setup-poster-cta"
              onClick={() => setView('details')}
            >
              Параметры партии
            </button>
            <button type="button" className="btn ghost setup-poster-skip" onClick={onStart}>
              Начать с настройками по умолчанию
            </button>
          </div>
        </section>
      ) : (
        <>
          <header className="setup-details-head">
            <button type="button" className="setup-back-title" onClick={() => setView('title')}>
              ← К титулу
            </button>
            <div className="setup-details-brand">
              <ContourMark className="setup-details-art" />
              <div>
                <div className="setup-details-title">КОНТУР</div>
                <p className="setup-subtitle">{SETUP_SUBTITLE}</p>
              </div>
            </div>
          </header>

          <div className="setup-details-body">
            <div className="setup-competencies" aria-label="Тренируемые компетенции">
              <p className="setup-section-title">Когнитивный фокус</p>
              <ul>
                <li>
                  <b>Системная динамика</b>
                  <span>контур как целое: задержки, обратные связи, истощение эшелонов</span>
                </li>
                <li>
                  <b>Антиципация</b>
                  <span>видеть следующий ход угрозы до появления «очевидного» трека</span>
                </li>
                <li>
                  <b>Трансрациональное мышление</b>
                  <span>удерживать противоречия: прикрыть нельзя / оставить нельзя</span>
                </li>
              </ul>
            </div>

            <div className="setup-arc-wrap">
              <p className="setup-section-title">Структура партии</p>
              <p className="setup-arc-lead">
                Три крупных этапа: сначала параметры на этом экране, затем расстановка сил, затем
                цикл хода. Ниже — что именно вы делаете на каждом.
              </p>
              <ol className="setup-arc" aria-label="Структура партии">
                <li>
                  <span className="setup-arc-n">01</span>
                  <span>
                    <b>Среда</b>
                    <em>этот экран</em>
                    Выбор урока, ландшафта, доктрины и режима управления — задаёте условия
                    предстоящей игры до старта.
                  </span>
                </li>
                <li>
                  <span className="setup-arc-n">02</span>
                  <span>
                    <b>Развёртывание</b>
                    <em>после «Начать»</em>
                    Расстановка сенсоров и зон эшелонов на карте. Слотов мало: закрыть всё нельзя —
                    это уже первое решение о приоритетах.
                  </span>
                </li>
                <li>
                  <span className="setup-arc-n">03</span>
                  <span>
                    <b>Ход</b>
                    <em>повторяется до конца урока</em>
                    Обстановка и треки → до двух приказов → исполнение. Цикл идёт, пока не сработает
                    критерий урока или контур не рухнет.
                  </span>
                </li>
              </ol>
            </div>

            <div className="setup-timing" aria-label="Тайминг занятия">
              <p className="setup-section-title">Тайминг занятия</p>
              <p className="setup-timing-lead">
                Заложите время на одну партию целиком — от настройки до короткого разбора. Ниже —
                ориентир «на часах», а не модельное время хода (15 с на карте).
              </p>
              <ul className="setup-timing-grid">
                <li>
                  <b>2–4 мин</b>
                  <span>Настройка среды на этом экране</span>
                </li>
                <li>
                  <b>3–7 мин</b>
                  <span>Развёртывание: сенсоры и зоны эшелонов</span>
                </li>
                <li>
                  <b>20–35 мин</b>
                  <span>~12–16 ходов × 1–3 мин на решение и приказы</span>
                </li>
                <li>
                  <b>3–5 мин</b>
                  <span>Разбор: что сломалось в логике контура</span>
                </li>
              </ul>
              <p className="setup-timing-total">
                Итого на урок: <strong>≈ 30–45 мин</strong>. Урок 0 и режим «Правила» обычно ближе к
                нижней границе; ручные назначения и «ловушечные» сценарии — к верхней. Для пары
                сравнительных партий закладывайте ~1,5 часа.
              </p>
            </div>

            <header className="setup-params-head">
              <h2 className="setup-section-title">Параметры партии</h2>
              <p className="setup-shell-lead">
                Задайте условия предстоящей игры по блокам ниже — затем стартуете в развёртывание и
                ход.
              </p>
            </header>

            <div className="setup-params">
              <section className="setup-block" aria-labelledby="setup-lesson">
                <header className="setup-block-head">
                  <h2 id="setup-lesson">
                    <span className="setup-n">1</span> Учебный сценарий
                  </h2>
                  <p>
                    Задайте урок предстоящей партии: какой конфликт и какой учебный эффект вы хотите
                    прожить. Новичкам — Урок 0; дальше — сценарии с «ловушками» мышления.
                  </p>
                </header>
                <div className="setup-lesson-grid">
                  {ALL_SCENARIOS.map((s, i) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`setup-tile setup-tile-lesson ${state.scenario.id === s.id ? 'active' : ''}`}
                      onClick={() => onSelectScenario(s.id)}
                    >
                      <span className="setup-tile-index">Урок {i}</span>
                      <strong>{s.name}</strong>
                      <span className="setup-tile-meta">{s.lessonTitle}</span>
                      <span className="setup-tile-body">{s.learningGoal}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="setup-block" aria-labelledby="setup-env">
                <header className="setup-block-head">
                  <h2 id="setup-env">
                    <span className="setup-n">2</span> Параметры среды
                  </h2>
                  <p>
                    Настройте «театр» миссии до старта: ландшафт карты, как разнесены объекты защиты
                    и насколько среда шумит для сенсоров. От этого зависит, где будет тесно и где —
                    слепо.
                  </p>
                </header>

                <div className="setup-env-group">
                  <h3>Ландшафт</h3>
                  <div className="setup-tile-row setup-tile-row-3">
                    {TERRAIN_PACKS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`setup-tile setup-tile-terrain terrain-${t.id} ${state.terrainId === t.id ? 'active' : ''}`}
                        onClick={() => onSelectTerrain(t.id)}
                      >
                        <div className={`terrain-swatch terrain-swatch-${t.id}`} aria-hidden />
                        <strong>{t.name}</strong>
                        <span className="setup-tile-body">{t.blurb}</span>
                        <span className="setup-tile-meta">{t.teachingHint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setup-env-group">
                  <h3>Раскладка объектов</h3>
                  <div className="setup-tile-row setup-tile-row-2">
                    {LAYOUT_PACKS.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        className={`setup-tile ${state.layoutId === l.id ? 'active' : ''}`}
                        onClick={() => onSelectLayout(l.id)}
                      >
                        <strong>{l.name}</strong>
                        <span className="setup-tile-body">{l.blurb}</span>
                        <span className="setup-tile-meta">{l.teachingHint}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="setup-env-group">
                  <h3>Плотность среды</h3>
                  <div className="setup-chip-row" role="group" aria-label="Плотность">
                    {DENSITY_PACKS.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        className={`setup-chip ${state.densityId === d.id ? 'active' : ''}`}
                        onClick={() => onSelectDensity(d.id)}
                      >
                        <strong>{d.name}</strong>
                        <span>{d.blurb}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="setup-block" aria-labelledby="setup-doc">
                <header className="setup-block-head">
                  <h2 id="setup-doc">
                    <span className="setup-n">3</span> Доктрина штаба
                  </h2>
                  <p>
                    Выберите постоянный порядок действий на эту партию — как контур по умолчанию
                    распределяет внимание и огонь. В штабной практике такие правила называют SOP
                    (Standard Operating Procedures — стандартные операционные процедуры).
                    {state.doctrineLocked
                      ? ' В выбранном уроке доктрина зафиксирована.'
                      : ' Можно сменить под задачу партии.'}
                  </p>
                </header>
                <div className="setup-tile-row setup-tile-row-2">
                  {DOCTRINE_PRESETS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      className={`setup-tile ${state.doctrineId === d.id ? 'active' : ''}`}
                      disabled={state.doctrineLocked && state.doctrineId !== d.id}
                      onClick={() => onSelectDoctrine(d.id)}
                    >
                      <span className="setup-tile-index">{d.shortLabel}</span>
                      <strong>{d.name}</strong>
                      <span className="setup-tile-body">{d.description}</span>
                      <span className="setup-tile-meta">{d.whenToUse}</span>
                    </button>
                  ))}
                </div>
              </section>

              <section className="setup-block" aria-labelledby="setup-ctrl">
                <header className="setup-block-head">
                  <h2 id="setup-ctrl">
                    <span className="setup-n">4</span> Режим управления
                  </h2>
                  <p>
                    Укажите, как вы будете отдавать приказы в ходе: быстрее через правила штаба или
                    вручную по каждому треку — для отработки назначений.
                  </p>
                </header>
                <div className="setup-tile-row setup-tile-row-2">
                  <button
                    type="button"
                    className={`setup-tile ${state.controlMode === 'rules' ? 'active' : ''}`}
                    onClick={() => onSelectControlMode('rules')}
                  >
                    <strong>Правила + приказы</strong>
                    <span className="setup-tile-body">
                      Штаб назначает эшелоны по доктрине и карточкам приказов. Вы вмешиваетесь
                      исключениями по отдельным трекам.
                    </span>
                  </button>
                  <button
                    type="button"
                    className={`setup-tile ${state.controlMode === 'manual' ? 'active' : ''}`}
                    onClick={() => onSelectControlMode('manual')}
                  >
                    <strong>Ручные назначения</strong>
                    <span className="setup-tile-body">
                      Вы указываете эшелон на треке. Приказ «Остальное — по доктрине» закрывает
                      нетронутые треки.
                    </span>
                  </button>
                </div>
              </section>

              <section className="setup-brief" aria-label="Брифинг миссии">
                <p className="setup-section-title">Брифинг</p>
                <div className="setup-brief-top">
                  <div>
                    <h2>{state.scenario.name}</h2>
                    <p className="setup-brief-lesson">
                      {scenarioIndex >= 0 ? `Урок ${scenarioIndex}` : 'Урок'} · {state.lessonTitle}
                    </p>
                  </div>
                </div>

                <dl className="setup-brief-facts">
                  <div>
                    <dt>Среда</dt>
                    <dd>
                      {terrain?.name ?? state.terrainId}
                      <span>
                        {layout?.name} · {dens?.name}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Карта</dt>
                    <dd>{state.map.name}</dd>
                  </div>
                  <div>
                    <dt>Доктрина</dt>
                    <dd>
                      {doctrine ? `${doctrine.shortLabel}: ${doctrine.name}` : state.doctrineId}
                      {state.doctrineLocked ? <span>зафиксирована уроком</span> : null}
                    </dd>
                  </div>
                  <div>
                    <dt>Управление</dt>
                    <dd>
                      {state.controlMode === 'rules' ? 'Правила + приказы' : 'Ручные назначения'}
                    </dd>
                  </div>
                  <div>
                    <dt>Задача</dt>
                    <dd>{state.learningGoal}</dd>
                  </div>
                  <div>
                    <dt>Критерий</dt>
                    <dd>{state.winHint}</dd>
                  </div>
                </dl>

                <div className="setup-brief-foot">
                  <div className="setup-brief-flow">
                    <p className="setup-label">После старта</p>
                    <ol>
                      <li>Развёртывание на карте «Чем прикрыто»</li>
                      <li>Обстановка и треки (туман войны)</li>
                      <li>До 2 приказов → «Исполнить ход»</li>
                    </ol>
                  </div>
                  <ul className="setup-brief-tips">
                    {state.howToPlay.slice(0, 3).map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>

                <div className="setup-brief-cta">
                  <button
                    type="button"
                    className="btn primary btn-lg setup-start-btn"
                    onClick={onStart}
                  >
                    Начать миссию
                  </button>
                  <p className="setup-start-note">
                    Сначала — развёртывание сил, затем первый ход.
                  </p>
                </div>
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
