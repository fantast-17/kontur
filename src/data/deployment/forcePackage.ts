import type { GameState, LayerCategory } from '../../domain/types'
import { LAYER_DEPLOY_RULES } from './rules'
import { getScenario, type ScenarioModifier } from '../scenarios/catalog'

/**
 * Narrative rationale for deployment budgets.
 * Numbers in rules.ts stay mechanical; copy here explains *why* the desk is thin.
 */

export type LayerForceNote = {
  category: LayerCategory
  title: string
  slots: string
  why: string
}

/** Shared «почему нельзя прикрыть всё» — штабной/исторический подтекст пакета */
export const FORCE_PACKAGE_PREAMBLE = {
  title: 'Пакет сил на эту смену',
  lead:
    'Вам выделен не «весь арсенал округа», а сменный пакет зональной обороны после серии налётов. Боезапас, расчёты и линии наведения уже разведены по другим объектам — поэтому слотов зоны мало: закрыть все подходы физически нельзя.',
  backdrop:
    'Прецедент: после плотных роевых налётов штабы перешли с «ковровой» объектовой обороны на эшелонирование с жёстким бюджетом секторов. Кто пытался держать всё — терял контур на втором часу.',
}

export const LAYER_FORCE_NOTES: Record<LayerCategory, LayerForceNote> = {
  long: {
    category: 'long',
    title: 'Дальний рубеж',
    slots: '1–2 подхода',
    why:
      'Дальние батареи и посты наведения — дефицит после переброски на соседний рубеж. Один расчёт устойчиво ведёт не больше двух внешних направлений: третье — уже без гарантированной связи и боезапаса.',
  },
  medium: {
    category: 'medium',
    title: 'Средний рубеж',
    slots: '1–2 коридора',
    why:
      'Мобильные группы среднего эшелона закрывают «горловины» между подходом и ядром. Исторически при трёх и более коридорах стол C2 захлёбывался: назначения опаздывали на ход. Восточный подход часто кормит коридор СВ — если средний рубеж смотрит только на ЮВ, восточный поток доходит до ядра без среднего пояса.',
  },
  close: {
    category: 'close',
    title: 'Ближний рубеж',
    slots: '1–2 объекта / ядро',
    why:
      'Ближние средства привязаны к охраняемым площадкам. Пакета хватает прикрыть ядро и один приоритетный объект — остальное остаётся под риском, если дальний/средний не сняли волну.',
  },
  last_chance: {
    category: 'last_chance',
    title: 'Последний шанс',
    slots: '1–2 критических объекта',
    why:
      'Дорогие «короткие» эффекторы и дежурные расчёты — штучный резерв. Их сознательно не размазывают: два объекта — потолок, иначе магазин пустеет до пика налёта.',
  },
}

export const SENSOR_FORCE_NOTE = {
  title: 'Сенсорные посты',
  countLabel: '4 расчёта в пакете',
  why:
    'На зону выделены четыре сертифицированных поста (РЛС / оптика / акустика / ИК). Больше постов в эту смену нет: операторов забрали на восстановление после предыдущей волны. Каждый пост — одна позиция на карте.',
}

export const RESERVE_FORCE_NOTE = {
  title: 'Резерв перехватов и внимание C2',
  why:
    'Боезапас и «окна» назначения на столе — не бесконечная лента, а выделенный на смену лимит. Лезть в каждую отметку = сжечь магазин на ложных и опоздать к реальной волне.',
}

function scenarioFootnotes(modifiers?: ScenarioModifier): string[] {
  if (!modifiers) return []
  const notes: string[] = []
  if (modifiers.disableOuterLayers) {
    notes.push(
      'Условие урока: дальний и средний эшелоны этой зоне не выделены (пакет ушёл на «крепость у объекта»). Остаётся ближний и последний шанс — так проверяют ловушку объектовой обороны.',
    )
  }
  if (modifiers.blindC2) {
    notes.push(
      'Условие урока: штаб «ослеплён» — урезаны внимание C2 и ёмкость стола (перегрузка после EW/ложных целей в прошлом налёте). Идентификация дороже стрельбы.',
    )
  }
  if (modifiers.trainingPenalty) {
    notes.push(
      'Условие урока: расчёты недоучены (кадры вывели/не успели подготовить). Железа в пакете достаточно — навыка нет; очки развития лучше класть в тренировки.',
    )
  }
  if (modifiers.lowUpgrades) {
    notes.push(
      'Условие урока: лимит очков развития сменный и жёсткий — между волнами выбирайте одно усиление, не «всё сразу».',
    )
  }
  return notes
}

export type ForcePackageBrief = {
  title: string
  lead: string
  backdrop: string
  layers: LayerForceNote[]
  sensors: typeof SENSOR_FORCE_NOTE
  reserve: typeof RESERVE_FORCE_NOTE
  footnotes: string[]
  /** Live numbers from current state */
  snapshot: {
    interceptReserve: number
    attention: number
    upgradePoints: number
    sensorCount: number
    activeLayers: { name: string; ready: number; max: number; slots: string }[]
  }
}

export function getForcePackageBrief(state: GameState): ForcePackageBrief {
  const scenario = getScenario(state.scenario.id)
  const footnotes = scenarioFootnotes(scenario.modifiers)

  return {
    title: FORCE_PACKAGE_PREAMBLE.title,
    lead: FORCE_PACKAGE_PREAMBLE.lead,
    backdrop: FORCE_PACKAGE_PREAMBLE.backdrop,
    layers: (Object.keys(LAYER_FORCE_NOTES) as LayerCategory[]).map((k) => LAYER_FORCE_NOTES[k]),
    sensors: SENSOR_FORCE_NOTE,
    reserve: RESERVE_FORCE_NOTE,
    footnotes,
    snapshot: {
      interceptReserve: state.resources.interceptReserve,
      attention: state.resources.attentionBudget,
      upgradePoints: state.resources.upgradePoints,
      sensorCount: state.sensors.length,
      activeLayers: state.layers.map((l) => {
        const rule = LAYER_DEPLOY_RULES[l.category]
        return {
          name: l.name,
          ready: l.readyUnits,
          max: l.maxUnits,
          slots: l.maxUnits <= 0 ? 'не выделен' : `${rule.minSlots}–${rule.maxSlots} ${rule.slotNoun}`,
        }
      }),
    },
  }
}
