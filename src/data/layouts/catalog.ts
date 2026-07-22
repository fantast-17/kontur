import type { DensityId, LayoutId, MapGraph } from '../../domain/types'

export type LayoutPack = {
  id: LayoutId
  name: string
  blurb: string
  teachingHint: string
}

export type DensityPack = {
  id: DensityId
  name: string
  blurb: string
  clutterDelta: number
  coverDelta: number
  visualFill: number
}

export const LAYOUT_PACKS: LayoutPack[] = [
  {
    id: 'compact',
    name: 'Компактный узел',
    blurb: 'Три объекта рядом — урок «крепости у объекта».',
    teachingHint: 'Близко друг к другу: один прорыв бьёт сразу по нескольким целям.',
  },
  {
    id: 'spread',
    name: 'Разнесённый периметр',
    blurb: 'Цели в разных секторах — нельзя прикрыть одним пятном.',
    teachingHint: 'Эшелоны и внимание C2 приходится делить по направлениям.',
  },
  {
    id: 'axis',
    name: 'Ось / магистраль',
    blurb: 'Объекты вдоль главной оси — давление вдоль коридора.',
    teachingHint: 'Угроза идёт «лентой»; дальние рубежи важнее точечной защиты.',
  },
  {
    id: 'coastal',
    name: 'Прибрежный',
    blurb: 'Цели смещены к суше, вода давит с фланга.',
    teachingHint: 'Водный сектор и «дыры» покрытия становятся учебным акцентом.',
  },
]

export const DENSITY_PACKS: DensityPack[] = [
  {
    id: 'sparse',
    name: 'Редкий',
    blurb: 'Меньше clutter, проще сенсорам.',
    clutterDelta: -18,
    coverDelta: -5,
    visualFill: 0.55,
  },
  {
    id: 'normal',
    name: 'Обычный',
    blurb: 'Базовая плотность среды.',
    clutterDelta: 0,
    coverDelta: 0,
    visualFill: 1,
  },
  {
    id: 'dense',
    name: 'Плотный',
    blurb: 'Сильный clutter, выше цена ошибки ID.',
    clutterDelta: 22,
    coverDelta: 8,
    visualFill: 1.45,
  },
]

export function getLayout(id: LayoutId): LayoutPack {
  return LAYOUT_PACKS.find((l) => l.id === id) ?? LAYOUT_PACKS[0]
}

export function getDensity(id: DensityId): DensityPack {
  return DENSITY_PACKS.find((d) => d.id === id) ?? DENSITY_PACKS[1]
}

/** Full node XY tables — same ids, different geometry */
const LAYOUT_COORDS: Record<LayoutId, Record<string, { x: number; y: number }>> = {
  compact: {
    n_outer_n: { x: 200, y: 40 },
    n_outer_w: { x: 40, y: 200 },
    n_outer_e: { x: 360, y: 200 },
    n_transit_nw: { x: 120, y: 120 },
    n_transit_ne: { x: 280, y: 120 },
    n_transit_sw: { x: 120, y: 280 },
    n_transit_se: { x: 280, y: 280 },
    n_inner: { x: 200, y: 200 },
    n_obj_power: { x: 160, y: 220 },
    n_obj_plant: { x: 240, y: 220 },
    n_obj_hq: { x: 200, y: 260 },
    n_water: { x: 320, y: 320 },
  },
  spread: {
    n_outer_n: { x: 200, y: 28 },
    n_outer_w: { x: 28, y: 200 },
    n_outer_e: { x: 380, y: 190 },
    n_transit_nw: { x: 100, y: 100 },
    n_transit_ne: { x: 300, y: 95 },
    n_transit_sw: { x: 95, y: 295 },
    n_transit_se: { x: 305, y: 290 },
    n_inner: { x: 200, y: 195 },
    n_obj_power: { x: 70, y: 85 },
    n_obj_plant: { x: 345, y: 95 },
    n_obj_hq: { x: 75, y: 310 },
    n_water: { x: 355, y: 330 },
  },
  axis: {
    n_outer_n: { x: 200, y: 35 },
    n_outer_w: { x: 30, y: 200 },
    n_outer_e: { x: 380, y: 200 },
    n_transit_nw: { x: 110, y: 140 },
    n_transit_ne: { x: 290, y: 140 },
    n_transit_sw: { x: 110, y: 260 },
    n_transit_se: { x: 290, y: 260 },
    n_inner: { x: 200, y: 200 },
    n_obj_power: { x: 65, y: 200 },
    n_obj_plant: { x: 200, y: 175 },
    n_obj_hq: { x: 340, y: 205 },
    n_water: { x: 350, y: 330 },
  },
  coastal: {
    n_outer_n: { x: 160, y: 35 },
    n_outer_w: { x: 35, y: 170 },
    n_outer_e: { x: 300, y: 120 },
    n_transit_nw: { x: 110, y: 110 },
    n_transit_ne: { x: 240, y: 100 },
    n_transit_sw: { x: 100, y: 250 },
    n_transit_se: { x: 230, y: 240 },
    n_inner: { x: 160, y: 180 },
    n_obj_power: { x: 85, y: 130 },
    n_obj_plant: { x: 210, y: 270 },
    n_obj_hq: { x: 130, y: 230 },
    n_water: { x: 370, y: 280 },
  },
}

/** Edge distance / flow tweaks so spread layouts feel longer */
const LAYOUT_EDGE_SCALE: Record<LayoutId, number> = {
  compact: 1,
  spread: 1.25,
  axis: 1.1,
  coastal: 1.15,
}

export function applyLayout(map: MapGraph, layoutId: LayoutId): void {
  const coords = LAYOUT_COORDS[layoutId]
  const scale = LAYOUT_EDGE_SCALE[layoutId]
  for (const n of map.nodes) {
    const c = coords[n.id]
    if (c) {
      n.x = c.x
      n.y = c.y
    }
  }
  for (const e of map.edges) {
    e.distanceKm = Math.round(e.distanceKm * scale * 10) / 10
  }
  if (layoutId === 'coastal') {
    for (const e of map.edges) {
      if (e.to === 'n_water' || e.from === 'n_water' || e.id === 'e10' || e.id === 'e6') {
        e.threatFlowWeight *= 1.2
        e.acousticMod *= 0.85
      }
    }
  }
  if (layoutId === 'spread') {
    for (const e of map.edges) {
      if (e.id === 'e11' || e.id === 'e12' || e.id === 'e13') {
        e.distanceKm = Math.max(e.distanceKm, 8)
        e.threatFlowWeight *= 0.95
      }
    }
  }
}

export function applyDensity(map: MapGraph, densityId: DensityId): void {
  const d = getDensity(densityId)
  for (const n of map.nodes) {
    n.clutterScore = Math.max(0, Math.min(95, n.clutterScore + d.clutterDelta))
    n.coverScore = Math.max(10, Math.min(90, n.coverScore + d.coverDelta))
  }
}
