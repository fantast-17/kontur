import { useMemo } from 'react'
import type { DensityId, LayoutId, MapGraph, TerrainId } from '../../domain/types'
import { getDensity } from '../../data/layouts/catalog'

type Props = {
  terrainId: TerrainId
  layoutId: LayoutId
  densityId: DensityId
  map: MapGraph
}

const W = 520
const H = 400

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0) / 4294967296
}

function rng(seed: string) {
  let x = hash(seed) || 0.5
  return () => {
    x = (x * 16807 + 0.37) % 1
    return x
  }
}

function noise2(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453
  return n - Math.floor(n)
}

function fbm(x: number, y: number, seed: number): number {
  let v = 0
  let a = 0.5
  let f = 1
  for (let i = 0; i < 4; i++) {
    v += a * noise2(x * f, y * f, seed + i * 19)
    a *= 0.5
    f *= 2.05
  }
  return v
}

function mix(a: number[], b: number[], t: number): number[] {
  const u = Math.max(0, Math.min(1, t))
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
}

function clamp(v: number) {
  return Math.max(0, Math.min(255, v | 0))
}

/** Stylized satellite / aerial photo base for the ops map. */
function buildOrthoDataUrl(
  terrainId: TerrainId,
  layoutId: LayoutId,
  densityId: DensityId,
  map: MapGraph,
): string {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const seed = hash(`${terrainId}-${layoutId}-${densityId}-v2`) * 1000
  const img = ctx.createImageData(W, H)
  const d = img.data

  // Higher-contrast satellite palettes
  const deep = terrainId === 'port' ? [32, 52, 34] : terrainId === 'urban' ? [36, 44, 30] : [30, 46, 28]
  const lush = terrainId === 'port' ? [58, 92, 52] : terrainId === 'urban' ? [72, 88, 48] : [64, 96, 46]
  const field = [88, 102, 52]
  const dirt = [118, 92, 58]
  const sand = [140, 122, 82]
  const canopy = [22, 36, 20]
  const asphaltPix = [42, 40, 36]

  const waterNode = map.nodes.find((n) => n.kind === 'water')
  const coastal = terrainId === 'port' || layoutId === 'coastal'

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const nx = x / 65
      const ny = y / 65
      const n1 = fbm(nx, ny, seed)
      const n2 = fbm(nx * 2.4, ny * 2.4, seed + 40)
      const n3 = fbm(nx * 6, ny * 6, seed + 80)

      // Base: mottled vegetation
      let col = mix(deep, lush, n1 * 0.85 + n2 * 0.15)

      // Agricultural blocks with striping
      const block = Math.floor(x / 48) + Math.floor(y / 40) * 3
      if ((block + (n1 > 0.5 ? 1 : 0)) % 3 === 0 && n2 > 0.35) {
        const stripe = Math.sin(y * 0.55 + x * 0.08) > 0
        col = mix(col, stripe ? field : mix(field, dirt, 0.25), 0.55)
      }

      // Bare earth / yards
      if (n2 > 0.68) col = mix(col, dirt, (n2 - 0.68) * 2.8)
      if (n2 > 0.82) col = mix(col, sand, 0.35)

      // Dense canopy
      if (n1 < 0.32 && n3 < 0.45) col = mix(col, canopy, 0.65)

      // Faint dirt tracks (not schematic white roads)
      if (Math.abs(n3 - 0.5) < 0.03 && n2 > 0.4) {
        col = mix(col, asphaltPix, 0.4)
      }

      if (coastal && waterNode) {
        const wx = waterNode.x
        const wy = waterNode.y
        const coast = (x - (wx - 100)) * 0.5 + (y - (wy - 50)) * 0.9
        const inWater = coast > 8 || (x > wx + 30 && y > wy - 80)
        if (inWater) {
          const depth = Math.min(1, Math.max(0.15, coast / 140))
          let waterCol = mix([20, 58, 78], [12, 40, 58], depth)
          if (n3 > 0.72) waterCol = mix(waterCol, [120, 170, 185], 0.18)
          col = waterCol
          const shore = 1 - Math.min(1, Math.abs(coast - 8) / 14)
          if (shore > 0 && coast < 30) col = mix(col, [100, 82, 52], shore * 0.7)
        }
      } else if (terrainId === 'urban' && waterNode) {
        const dx = x - waterNode.x
        const dy = y - waterNode.y
        const dist = Math.sqrt(dx * dx + dy * dy)
        if (dist < 26) col = mix([18, 48, 58], [30, 70, 82], dist / 26)
        else if (dist < 52) col = mix(col, canopy, 0.7)
      }

      // Stronger film grain — reads as photo
      const grain = (n3 - 0.5) * 42
      const i = (y * W + x) * 4
      d[i] = clamp(col[0] + grain)
      d[i + 1] = clamp(col[1] + grain * 0.85)
      d[i + 2] = clamp(col[2] + grain * 0.65)
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)

  const rand = rng(`${terrainId}-${layoutId}-paint2`)
  const fill = getDensity(densityId).visualFill
  const byId = Object.fromEntries(map.nodes.map((n) => [n.id, n]))
  const inner = map.nodes.find((n) => n.id === 'n_inner')
  const ox = inner?.x ?? 200
  const oy = inner?.y ?? 200

  // Only real corridors + one highway (no schematic street grid)
  const paintAsphalt = (path: () => void, w: number) => {
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = 'rgba(28,26,22,0.78)'
    ctx.lineWidth = w
    ctx.beginPath()
    path()
    ctx.stroke()
    ctx.strokeStyle = 'rgba(52,50,44,0.4)'
    ctx.lineWidth = w * 0.4
    ctx.beginPath()
    path()
    ctx.stroke()
  }

  for (const e of map.edges) {
    const a = byId[e.from]
    const b = byId[e.to]
    if (!a || !b) continue
    paintAsphalt(() => {
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
    }, 4)
  }

  paintAsphalt(() => {
    if (layoutId === 'axis') {
      ctx.moveTo(0, oy)
      ctx.lineTo(520, oy)
    } else if (layoutId === 'coastal') {
      ctx.moveTo(0, oy + 6)
      ctx.quadraticCurveTo(ox + 40, oy - 4, ox + 140, oy - 48)
    } else {
      ctx.moveTo(0, oy + 2)
      ctx.quadraticCurveTo(ox, oy - 16, 520, oy + 8)
    }
  }, 10)

  paintAsphalt(() => {
    if (layoutId === 'axis') {
      ctx.moveTo(ox, 0)
      ctx.lineTo(ox, 400)
    } else {
      ctx.moveTo(ox - 10, 0)
      ctx.quadraticCurveTo(ox + 4, oy, ox + 6, 400)
    }
  }, 6)

  // Soft tree crowns
  const treeN = Math.round((terrainId === 'urban' ? 80 : 130) * fill)
  for (let i = 0; i < treeN; i++) {
    const cx = 6 + rand() * 508
    const cy = 6 + rand() * 388
    if (coastal && waterNode && cx > waterNode.x - 30 && cy > waterNode.y - 40) continue
    const r = 4 + rand() * 8
    const g = ctx.createRadialGradient(cx - 1, cy - 1, 0, cx, cy, r)
    g.addColorStop(0, 'rgba(30,52,26,0.8)')
    g.addColorStop(0.55, 'rgba(20,36,18,0.5)')
    g.addColorStop(1, 'rgba(16,28,14,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fill()
  }

  for (let i = 0; i < 9; i++) {
    const cx = 30 + rand() * 460
    const cy = 25 + rand() * 350
    for (let j = 0; j < 9; j++) {
      const tx = cx + (rand() - 0.5) * 34
      const ty = cy + (rand() - 0.5) * 26
      const r = 7 + rand() * 10
      const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, r)
      g.addColorStop(0, 'rgba(24,40,22,0.75)')
      g.addColorStop(1, 'rgba(16,28,14,0)')
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(tx, ty, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // Roofs — dusty photo colors, slight shadow
  const palette =
    terrainId === 'urban'
      ? ['#7a6e5e', '#8a7a68', '#5e5648', '#9a8870', '#6a6050', '#4e4840', '#a09078']
      : terrainId === 'port'
        ? ['#4e4c44', '#5e584c', '#3e3c36', '#6a6050', '#504c44']
        : ['#5e5a4e', '#4e4a40', '#6a6254', '#3e3c34', '#7a7060', '#545048']

  const paintRoof = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = 'rgba(8,10,6,0.4)'
    ctx.fillRect(x + 1.6, y + 2, w, h)
    ctx.fillStyle = c
    ctx.globalAlpha = 0.88
    ctx.fillRect(x, y, w, h)
    ctx.globalAlpha = 1
    ctx.fillStyle = 'rgba(255,255,240,0.08)'
    ctx.fillRect(x, y, w * 0.42, h)
  }

  const target = Math.round((terrainId === 'urban' ? 170 : 120) * fill)
  let count = 0
  for (const n of map.nodes) {
    if (n.kind === 'water') continue
    const local = n.kind === 'object' ? 10 : n.kind === 'inner' ? 8 : 5
    for (let i = 0; i < Math.round(local * fill); i++) {
      const ang = rand() * Math.PI * 2
      const dist = 18 + rand() * 48
      const w = 6 + Math.floor(rand() * 13)
      const h = 5 + Math.floor(rand() * 11)
      const x = n.x + Math.cos(ang) * dist - w / 2
      const y = n.y + Math.sin(ang) * dist - h / 2
      if (x < 4 || y < 4 || x + w > 512 || y + h > 392) continue
      paintRoof(x, y, w, h, palette[Math.floor(rand() * palette.length)])
      count++
    }
  }
  const step = terrainId === 'urban' ? 22 : 28
  for (let bx = 10; bx < 500 && count < target; bx += step) {
    for (let by = 10; by < 380 && count < target; by += step) {
      if (rand() > 0.42 * fill) continue
      if (waterNode && (bx - waterNode.x) ** 2 + (by - waterNode.y) ** 2 < 72 * 72) continue
      if (map.nodes.some((n) => n.kind === 'object' && (n.x - bx) ** 2 + (n.y - by) ** 2 < 24 * 24))
        continue
      paintRoof(
        bx + rand() * 4,
        by + rand() * 4,
        7 + Math.floor(rand() * 11),
        6 + Math.floor(rand() * 9),
        palette[Math.floor(rand() * palette.length)],
      )
      count++
    }
  }

  // Subtle compound pads — not heavy boxes
  for (const n of map.nodes.filter((n) => n.kind === 'object')) {
    ctx.fillStyle = 'rgba(8,10,6,0.2)'
    ctx.beginPath()
    ctx.ellipse(n.x + 1, n.y + 4, 26, 16, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(62,56,44,0.35)'
    ctx.beginPath()
    ctx.ellipse(n.x, n.y, 22, 14, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  if (coastal && waterNode) {
    const colors = ['#7a3224', '#243e58', '#3e5a24', '#5a4e28', '#323232']
    for (let i = 0; i < 28; i++) {
      ctx.globalAlpha = 0.8
      ctx.fillStyle = colors[i % colors.length]
      ctx.fillRect(
        waterNode.x - 108 + rand() * 88,
        waterNode.y - 62 + rand() * 68,
        8 + rand() * 6,
        4 + rand() * 4,
      )
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = 'rgba(44,40,32,0.92)'
    ctx.fillRect(waterNode.x - 62, waterNode.y - 10, 54, 9)
    ctx.fillRect(waterNode.x - 50, waterNode.y + 12, 46, 8)
    ctx.fillRect(waterNode.x - 38, waterNode.y + 32, 40, 7)
  }

  // Photo atmosphere
  const haze = ctx.createLinearGradient(0, 0, 0, H)
  haze.addColorStop(0, 'rgba(160,165,140,0.14)')
  haze.addColorStop(0.4, 'rgba(0,0,0,0)')
  haze.addColorStop(1, 'rgba(16,22,14,0.22)')
  ctx.fillStyle = haze
  ctx.fillRect(0, 0, W, H)

  const sun = ctx.createRadialGradient(W * 0.25, H * 0.15, 0, W * 0.25, H * 0.15, W * 0.75)
  sun.addColorStop(0, 'rgba(210,190,140,0.14)')
  sun.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, W, H)

  // Slight overall blur = camera / atmospheric look
  ctx.filter = 'blur(0.45px)'
  ctx.drawImage(canvas, 0, 0)
  ctx.filter = 'none'

  return canvas.toDataURL('image/jpeg', 0.85)
}

export function TerrainUnderlay({ terrainId, layoutId, densityId, map }: Props) {
  const memoKey = `${terrainId}|${layoutId}|${densityId}|${map.id}|${map.nodes.map((n) => `${n.id}:${n.x},${n.y}`).join(';')}`

  const dataUrl = useMemo(
    () => buildOrthoDataUrl(terrainId, layoutId, densityId, map),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- memoKey captures map geometry
    [memoKey],
  )

  const title =
    terrainId === 'port'
      ? 'ПОРТ · АЭРОФОТО'
      : terrainId === 'urban'
        ? 'ГОРОД · АЭРОФОТО'
        : 'ПРОМЗОНА · АЭРОФОТО'

  return (
    <g className="map-terrain-underlay map-terrain-ortho" pointerEvents="none">
      {dataUrl ? (
        <image
          href={dataUrl}
          xlinkHref={dataUrl}
          x={0}
          y={0}
          width={W}
          height={H}
          preserveAspectRatio="none"
        />
      ) : (
        <rect width={W} height={H} fill="#2a3a28" />
      )}
      <text x="12" y="16" className="map-anno">
        {title}
      </text>
    </g>
  )
}
