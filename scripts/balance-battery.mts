/**
 * Game-design balance battery.
 * Checks: AFK pressure, no single-move dominance, skilled series wins,
 * pedagogy traps, seed robustness, manual skilled path.
 *
 * Run: npx tsx scripts/balance-battery.mts
 */
import {
  playProfile,
  type PlayProfile,
  type PlayRow,
} from './lib/playtest.ts'

type Profile = PlayProfile

const profiles: Profile[] = [
  // --- Lesson 0: AFK must not auto-win; skilled series must win ---
  {
    label: 'L0 AFK default',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'default',
    orders: 'none',
    upgrades: 'none',
  },
  {
    label: 'L0 open upgrades only + AFK orders',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'default',
    orders: 'none',
    upgrades: 'open_only',
  },
  {
    label: 'L0 static surge+long (no adapt)',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'skilled',
    orders: 'static',
    staticOrders: ['surge_intercept', 'priority_long'],
    upgrades: 'always',
  },
  {
    label: 'L0 wrong panic orders',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'skilled',
    orders: 'wrong',
    upgrades: 'always',
  },
  {
    label: 'L0 bad deploy + skilled orders',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'bad',
    orders: 'adaptive',
    upgrades: 'always',
  },
  {
    label: 'L0 skilled adaptive series',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'skilled',
    orders: 'adaptive',
    upgrades: 'always',
  },
  {
    label: 'L0 fortress doctrine + surge',
    scenarioId: 'tutorial_01',
    doctrineId: 'object_fortress',
    deploy: 'default',
    orders: 'static',
    staticOrders: ['surge_intercept', 'recover_critical'],
    upgrades: 'iron',
  },

  // --- Lesson 0 manual ---
  {
    label: 'L0 manual AFK (no intents)',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    controlMode: 'manual',
    deploy: 'skilled',
    orders: 'none',
    upgrades: 'always',
  },
  {
    label: 'L0 manual skilled series',
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    controlMode: 'manual',
    deploy: 'skilled',
    orders: 'manual_adaptive',
    upgrades: 'always',
  },

  // --- Lesson 1 trap ---
  {
    label: 'L1 fortress AFK',
    scenarioId: 'lesson_object_only',
    doctrineId: 'object_fortress',
    deploy: 'default',
    orders: 'none',
    upgrades: 'none',
  },
  {
    label: 'L1 fortress skilled try',
    scenarioId: 'lesson_object_only',
    doctrineId: 'object_fortress',
    deploy: 'skilled',
    orders: 'adaptive',
    upgrades: 'always',
  },

  // --- Lesson 2 train vs iron + one-shot check ---
  {
    label: 'L2 iron open + AFK orders',
    scenarioId: 'lesson_no_training',
    doctrineId: 'balanced_sop',
    deploy: 'default',
    orders: 'none',
    upgrades: 'iron',
  },
  {
    label: 'L2 train open + AFK orders',
    scenarioId: 'lesson_no_training',
    doctrineId: 'balanced_sop',
    deploy: 'default',
    orders: 'none',
    upgrades: 'train',
  },
  {
    label: 'L2 train open + wrong orders',
    scenarioId: 'lesson_no_training',
    doctrineId: 'balanced_sop',
    deploy: 'skilled',
    orders: 'wrong',
    upgrades: 'train',
  },
  {
    label: 'L2 train + adaptive series',
    scenarioId: 'lesson_no_training',
    doctrineId: 'balanced_sop',
    deploy: 'skilled',
    orders: 'adaptive',
    upgrades: 'train',
  },
  {
    label: 'L2 iron + adaptive series',
    scenarioId: 'lesson_no_training',
    doctrineId: 'balanced_sop',
    deploy: 'skilled',
    orders: 'adaptive',
    upgrades: 'iron',
  },

  // --- Lesson 3 decoy discipline ---
  {
    label: 'L3 spray fortress',
    scenarioId: 'lesson_blind_c2',
    doctrineId: 'object_fortress',
    deploy: 'default',
    orders: 'static',
    staticOrders: ['surge_intercept', 'priority_long'],
    upgrades: 'iron',
  },
  {
    label: 'L3 skeptic no-ID surge',
    scenarioId: 'lesson_blind_c2',
    doctrineId: 'decoy_skeptic',
    deploy: 'skilled',
    orders: 'static',
    staticOrders: ['surge_intercept', 'priority_long'],
    upgrades: 'train',
  },
  {
    label: 'L3 skeptic identify series',
    scenarioId: 'lesson_blind_c2',
    doctrineId: 'decoy_skeptic',
    deploy: 'skilled',
    orders: 'static',
    staticOrders: ['priority_identify', 'surge_intercept'],
    upgrades: 'train',
  },
  {
    label: 'L3 skeptic adaptive series',
    scenarioId: 'lesson_blind_c2',
    doctrineId: 'decoy_skeptic',
    deploy: 'skilled',
    orders: 'adaptive',
    upgrades: 'train',
  },
  {
    label: 'L3 skeptic wrong panic',
    scenarioId: 'lesson_blind_c2',
    doctrineId: 'decoy_skeptic',
    deploy: 'skilled',
    orders: 'wrong',
    upgrades: 'train',
  },
]

// Seed robustness on L0 skilled (rules) — 8 offsets
for (let i = 0; i < 8; i++) {
  profiles.push({
    label: `L0 skilled seed#${i}`,
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'skilled',
    orders: 'adaptive',
    upgrades: 'always',
    seedOffset: i + 1,
  })
}

// Manual skilled seeds (subset)
for (let i = 0; i < 5; i++) {
  profiles.push({
    label: `L0 manual skilled seed#${i}`,
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    controlMode: 'manual',
    deploy: 'skilled',
    orders: 'manual_adaptive',
    upgrades: 'always',
    seedOffset: i + 1,
  })
}

// Environment slices — skilled L0 should still clear (soft if flaky)
for (const env of [
  { terrainId: 'industrial' as const, layoutId: 'compact' as const, densityId: 'normal' as const },
  { terrainId: 'port' as const, layoutId: 'coastal' as const, densityId: 'normal' as const },
  { terrainId: 'urban' as const, layoutId: 'spread' as const, densityId: 'dense' as const },
]) {
  profiles.push({
    label: `L0 skilled env ${env.terrainId}/${env.layoutId}/${env.densityId}`,
    scenarioId: 'tutorial_01',
    doctrineId: 'echelon_first',
    deploy: 'skilled',
    orders: 'adaptive',
    upgrades: 'always',
    ...env,
  })
}

const rows = profiles.map(playProfile)

function show(title: string, list: PlayRow[]) {
  console.log(`\n=== ${title} ===`)
  for (const r of list) {
    console.log(
      `${r.status.padEnd(8)} integ=${String(r.integ).padStart(5)} maxD=${String(r.maxDmg).padStart(3)} ` +
        `i/L=${r.intercepted}/${r.leaked} res=${r.reserve}  ${r.label}  (${r.reason} t${r.turn})`,
    )
  }
}

show(
  'Lesson 0 — one-shot / AFK / series',
  rows.filter(
    (r) =>
      r.scenarioId === 'tutorial_01' &&
      !r.label.includes('seed#') &&
      !r.label.includes('manual') &&
      !r.label.includes('env '),
  ),
)
show(
  'Lesson 0 — manual',
  rows.filter((r) => r.label.includes('manual') && !r.label.includes('seed#')),
)
show(
  'Lesson 0 — seed robustness (skilled rules)',
  rows.filter((r) => r.label.startsWith('L0 skilled seed#')),
)
show(
  'Lesson 0 — seed robustness (skilled manual)',
  rows.filter((r) => r.label.startsWith('L0 manual skilled seed#')),
)
show(
  'Lesson 1 — trap',
  rows.filter((r) => r.scenarioId === 'lesson_object_only'),
)
show(
  'Lesson 2 — train vs iron + orders matter',
  rows.filter((r) => r.scenarioId === 'lesson_no_training'),
)
show(
  'Lesson 3 — decoy discipline',
  rows.filter((r) => r.scenarioId === 'lesson_blind_c2'),
)
show(
  'Lesson 0 — environment slices (skilled)',
  rows.filter((r) => r.label.startsWith('L0 skilled env')),
)

const by = (label: string) => rows.find((r) => r.label === label)!

const checks: { ok: boolean; msg: string; severity: 'hard' | 'soft' }[] = [
  // L0 core
  { ok: by('L0 AFK default').status === 'defeat', msg: 'L0 AFK rules must LOSE (no free win)', severity: 'hard' },
  {
    ok: by('L0 open upgrades only + AFK orders').status === 'defeat',
    msg: 'L0 opening upgrades alone must not win',
    severity: 'hard',
  },
  {
    ok: by('L0 skilled adaptive series').status === 'victory',
    msg: 'L0 skilled adaptive series must WIN',
    severity: 'hard',
  },
  {
    ok: by('L0 static surge+long (no adapt)').status === 'victory',
    msg: 'L0 competent static series must WIN',
    severity: 'hard',
  },
  {
    ok: by('L0 skilled adaptive series').integ > by('L0 AFK default').integ + 10,
    msg: 'L0 skilled integ clearly above AFK (+10)',
    severity: 'hard',
  },
  {
    ok:
      by('L0 wrong panic orders').status === 'defeat' ||
      by('L0 wrong panic orders').integ < by('L0 skilled adaptive series').integ - 8,
    msg: 'L0 wrong orders clearly worse than adaptive',
    severity: 'hard',
  },
  {
    ok:
      by('L0 bad deploy + skilled orders').status === 'defeat' ||
      by('L0 bad deploy + skilled orders').integ < by('L0 skilled adaptive series').integ - 8,
    msg: 'L0 bad deploy hurts even with good orders',
    severity: 'soft',
  },

  // Manual
  {
    ok: by('L0 manual AFK (no intents)').status === 'defeat',
    msg: 'L0 manual AFK must LOSE',
    severity: 'hard',
  },
  {
    ok: by('L0 manual skilled series').status === 'victory',
    msg: 'L0 manual skilled series must WIN',
    severity: 'hard',
  },

  // Seeds: majority skilled wins; tighten after NE corridor + softer peak
  {
    ok: rows.filter((r) => r.label.startsWith('L0 skilled seed#') && r.status === 'victory').length >= 7,
    msg: 'L0 skilled rules wins ≥7/8 seeds',
    severity: 'hard',
  },
  {
    ok:
      rows.filter((r) => r.label.startsWith('L0 manual skilled seed#') && r.status === 'victory')
        .length >= 4,
    msg: 'L0 skilled manual wins ≥4/5 seeds',
    severity: 'hard',
  },

  // L1
  { ok: by('L1 fortress AFK').status === 'defeat', msg: 'L1 AFK loses', severity: 'hard' },
  {
    ok: by('L1 fortress skilled try').status === 'defeat',
    msg: 'L1 even skilled usually loses (trap)',
    severity: 'hard',
  },

  // L2
  {
    ok: by('L2 iron + adaptive series').status === 'defeat',
    msg: 'L2 iron+adaptive still loses (train matters)',
    severity: 'hard',
  },
  {
    ok: by('L2 train + adaptive series').status === 'victory',
    msg: 'L2 train+adaptive wins',
    severity: 'hard',
  },
  {
    ok:
      by('L2 train open + AFK orders').status === 'defeat' ||
      by('L2 train open + wrong orders').status === 'defeat',
    msg: 'L2 train opening alone / with wrong orders is not free win',
    severity: 'hard',
  },
  {
    ok: by('L2 train + adaptive series').integ > by('L2 iron + adaptive series').integ + 8,
    msg: 'L2 train integ clearly above iron',
    severity: 'hard',
  },

  // L3
  { ok: by('L3 spray fortress').status === 'defeat', msg: 'L3 spray loses', severity: 'hard' },
  {
    ok: by('L3 skeptic identify series').status === 'victory',
    msg: 'L3 skeptic+identify series wins',
    severity: 'hard',
  },
  {
    ok:
      by('L3 skeptic no-ID surge').status === 'defeat' ||
      by('L3 skeptic identify series').integ > by('L3 skeptic no-ID surge').integ + 5,
    msg: 'L3 identify series beats no-ID (orders matter, not doctrine alone)',
    severity: 'hard',
  },
  {
    ok:
      by('L3 skeptic wrong panic').status === 'defeat' ||
      by('L3 skeptic wrong panic').integ < by('L3 skeptic identify series').integ - 5,
    msg: 'L3 wrong orders hurt despite good doctrine',
    severity: 'hard',
  },

  // Env slices (soft): at least 2/3 skilled wins across terrains
  {
    ok:
      rows.filter((r) => r.label.startsWith('L0 skilled env') && r.status === 'victory').length >= 2,
    msg: 'L0 skilled wins ≥2/3 environment slices',
    severity: 'soft',
  },
]

console.log('\n=== Balance checks ===')
let hardFail = 0
let softFail = 0
for (const c of checks) {
  const mark = c.ok ? 'PASS' : c.severity === 'hard' ? 'FAIL' : 'WARN'
  console.log(`${mark}  [${c.severity}] ${c.msg}`)
  if (!c.ok && c.severity === 'hard') hardFail++
  if (!c.ok && c.severity === 'soft') softFail++
}

console.log(
  `\n${checks.filter((c) => c.ok).length}/${checks.length} passed · hardFail=${hardFail} softWarn=${softFail}`,
)
if (hardFail) process.exit(1)
