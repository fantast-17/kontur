import type { DensityId, LayoutId, MapGraph, TerrainId } from '../../domain/types'
import { applyDensity, applyLayout } from '../layouts/catalog'
import { tutorialMap } from '../maps/tutorialMap'

export type TerrainPack = {
  id: TerrainId
  name: string
  shortLabel: string
  teachingHint: string
  /** One-line for setup card */
  blurb: string
}

export const TERRAIN_PACKS: TerrainPack[] = [
  {
    id: 'industrial',
    name: 'Промзона',
    shortLabel: 'Пром',
    teachingHint: 'Классический контур: энергоузел, производство, штаб. Плотные коридоры.',
    blurb: 'Базовый учебный периметр — эшелоны и объекты критической инфраструктуры.',
  },
  {
    id: 'port',
    name: 'Порт / вода',
    shortLabel: 'Порт',
    teachingHint: 'Водный сектор слабее по акустике; подходы с воды создают «дыры» покрытия.',
    blurb: 'Причалы и склады: урок сенсорных дыр и давления с акватории.',
  },
  {
    id: 'urban',
    name: 'Городской район',
    shortLabel: 'Город',
    teachingHint: 'Сильный clutter, жилые объекты, цена ошибки идентификации выше.',
    blurb: 'Плотная застройка — ложные цели и риск последствий «на земле».',
  },
]

export function getTerrain(id: TerrainId): TerrainPack {
  return TERRAIN_PACKS.find((t) => t.id === id) ?? TERRAIN_PACKS[0]
}

function cloneBase(): MapGraph {
  return structuredClone(tutorialMap)
}

export type BuildMapOptions = {
  terrainId: TerrainId
  layoutId?: LayoutId
  densityId?: DensityId
}

/** Same graph topology (node ids) so threat schedules stay valid; flavor + layout differ. */
export function buildMapForTerrain(
  terrainId: TerrainId,
  layoutId: LayoutId = 'compact',
  densityId: DensityId = 'normal',
): MapGraph {
  return buildMap({ terrainId, layoutId, densityId })
}

export function buildMap({
  terrainId,
  layoutId = 'compact',
  densityId = 'normal',
}: BuildMapOptions): MapGraph {
  const map = cloneBase()

  if (terrainId === 'industrial') {
    map.id = 'map_industrial'
    map.name = 'Промпериметр «Контур-А»'
  } else if (terrainId === 'port') {
    map.id = 'map_port'
    map.name = 'Портовый периметр «Причал-Б»'
    const rename: Record<string, string> = {
      n_outer_n: 'Северный фарватер',
      n_outer_w: 'Западный мол',
      n_outer_e: 'Восточный рейд',
      n_transit_nw: 'Коридор СЗ',
      n_transit_ne: 'Коридор СВ',
      n_transit_sw: 'Складской проезд',
      n_transit_se: 'Причальный ход',
      n_inner: 'Терминал',
      n_obj_power: 'Топливный узел',
      n_obj_plant: 'Контейнерный склад',
      n_obj_hq: 'Диспетчерская',
      n_water: 'Акватория',
    }
    for (const n of map.nodes) {
      if (rename[n.id]) n.label = rename[n.id]
      if (n.kind === 'water' || n.id === 'n_transit_se') {
        n.coverScore = Math.min(40, n.coverScore)
        n.clutterScore = Math.max(5, n.clutterScore - 10)
      }
    }
    for (const e of map.edges) {
      if (e.to === 'n_water' || e.from === 'n_water' || e.id === 'e10' || e.id === 'e6') {
        e.acousticMod *= 0.7
        e.radarMod *= 1.08
        e.visibilityMod *= 1.05
        e.threatFlowWeight *= 1.15
      }
    }
    map.objects = [
      {
        id: 'obj_power',
        name: 'Топливный узел',
        nodeId: 'n_obj_power',
        criticality: 92,
        resilience: 50,
        fireRisk: 40,
        damageState: 0,
        downtimeTurns: 0,
      },
      {
        id: 'obj_plant',
        name: 'Контейнерный склад',
        nodeId: 'n_obj_plant',
        criticality: 70,
        resilience: 55,
        fireRisk: 30,
        damageState: 0,
        downtimeTurns: 0,
      },
      {
        id: 'obj_hq',
        name: 'Диспетчерская',
        nodeId: 'n_obj_hq',
        criticality: 80,
        resilience: 65,
        fireRisk: 15,
        damageState: 0,
        downtimeTurns: 0,
      },
    ]
  } else {
    map.id = 'map_urban'
    map.name = 'Городской периметр «Квартал-В»'
    const rename: Record<string, string> = {
      n_outer_n: 'Северный въезд',
      n_outer_w: 'Западная улица',
      n_outer_e: 'Восточный проспект',
      n_transit_nw: 'Квартал СЗ',
      n_transit_ne: 'Квартал СВ',
      n_transit_sw: 'Двор ЮЗ',
      n_transit_se: 'Двор ЮВ',
      n_inner: 'Площадь',
      n_obj_power: 'Подстанция',
      n_obj_plant: 'Жилой блок',
      n_obj_hq: 'Штаб района',
      n_water: 'Парк / пруд',
    }
    for (const n of map.nodes) {
      if (rename[n.id]) n.label = rename[n.id]
      n.clutterScore = Math.min(90, n.clutterScore + 25)
      if (n.kind === 'object' || n.kind === 'inner') n.coverScore = Math.min(85, n.coverScore + 10)
    }
    for (const e of map.edges) {
      e.visibilityMod *= 0.85
      e.radarMod *= 0.9
      e.irMod *= 0.92
      e.threatFlowWeight *= 1.05
    }
    map.objects = [
      {
        id: 'obj_power',
        name: 'Подстанция',
        nodeId: 'n_obj_power',
        criticality: 88,
        resilience: 50,
        damageState: 0,
        fireRisk: 25,
        downtimeTurns: 0,
      },
      {
        id: 'obj_plant',
        name: 'Жилой блок',
        nodeId: 'n_obj_plant',
        criticality: 95,
        resilience: 45,
        damageState: 0,
        fireRisk: 45,
        downtimeTurns: 0,
      },
      {
        id: 'obj_hq',
        name: 'Штаб района',
        nodeId: 'n_obj_hq',
        criticality: 85,
        resilience: 60,
        damageState: 0,
        fireRisk: 12,
        downtimeTurns: 0,
      },
    ]
  }

  applyLayout(map, layoutId)
  applyDensity(map, densityId)

  const layoutTag =
    layoutId === 'compact'
      ? ''
      : layoutId === 'spread'
        ? ' · разнесён'
        : layoutId === 'axis'
          ? ' · ось'
          : ' · берег'
  const densTag = densityId === 'normal' ? '' : densityId === 'sparse' ? ' · редко' : ' · плотно'
  map.name = `${map.name}${layoutTag}${densTag}`

  return map
}
