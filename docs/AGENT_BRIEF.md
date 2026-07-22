# Бриф для нового чата (вставить агенту)

Скопируйте блок ниже целиком в новый Agent-чат в том же workspace.  
В конце замените `[СЮДА ЗАДАЧУ]` на конкретную цель.

Актуальная выжимка геймдизайна также в `docs/GAMEDESIGN.md` — агент обязан прочитать её первым делом.

---

```text
Проект: штабной тренажёр «КОНТУР» (эшелонированная оборона от дронов).
Корень приложения:
C:\Users\rusta\Documents\Документы\Интеллектуальный спецназ\02 Разработки\Штабные игры и имитационные приложения\Штабная игра про эшелоннированную оборону от дронов\zone-shield-sim

Сначала прочитай (обязательно, в этом порядке):
1) docs/GAMEDESIGN.md
2) docs/AGENT_BRIEF.md (этот бриф — контекст предыдущих чатов)

Полный путь геймдизайна:
C:\Users\rusta\Documents\Документы\Интеллектуальный спецназ\02 Разработки\Штабные игры и имитационные приложения\Штабная игра про эшелоннированную оборону от дронов\zone-shield-sim\docs\GAMEDESIGN.md

Стек: React + Vite; store — src/store/useGameStore.ts; симуляция — src/engine/.
Петля: Титул → Параметры партии → Развёртывание → Observe/Assess/Decide/Execute → Debrief.

═══════════════════════════════════════
УЖЕ СДЕЛАНО (не откатывать без причины)
═══════════════════════════════════════

### UI настройки (MissionSetup) — не ломать
- Титул → «Параметры партии»; из деталей «← К титулу» (без таба Титул/Детали).
- Мозаика: схема + кадры; «Подход роя» = самолётный тип БПЛА (не коптеры).
- Подзаголовок: «…обороны от дронов в условиях повышенной неопределённости».
- Логлайн: «один командир ведёт контур ПВО…»; в UI — «командир», не «ЛПР».
- Брифинг full-width; «Начать миссию» крупно по центру.
- Типографика setup: section / subhead / item / text / meta.

### Связка setup → геймплей
- После «Начать миссию» / старта по умолчанию карта открывается на «Чем прикрыто» (deploy).
- Ход не идёт, пока !deploymentDone (гейт в runTurn + store).

### Движок / играбельность контура
- Порядок хода: spawn → sense/ID/C2/intercept → move → consequences.
- Угрозы: 1 узел/ход; прорыв с объекта не в тот же тик (окно last chance).
- Dead-треки чистятся; decoy при доктринальном skip уничтожается без урона объекту; выстрел по decoy жжёт лишний резерв.
- Победа/поражение учитывают objectives сценария (min_integrity и т.д.).
- DEFEAT_CRITICAL_DAMAGE=90, DEFEAT_C2_OVERLOAD=100.

### Баланс: серия решений, не один клик
- Пассивный штаб (0 приказов): −2 назначения, реактивное внимание, штраф дальним рубежам.
- Паника recover+hold_last_chance без surge/long: сжатие стола, штраф дальности.
- Урок 3: priority_identify даёт +0.18 к classify и −16 к порогу skip decoy.
- Пороги целостности: L0=72%, L1=82%, L2=75%, L3=76%.
- Skilled deploy (скрипты): medium NW+NE; AFK default оставляет SE-дыру.
- L0 t11: count 5 / density 74; intercept floor 0.43; manual skilled в battery.
- Проверка: npx tsx scripts/balance-battery.mts (цель 21/21 hard + soft env), также lesson-balance / skilled-play / smoke. Хелпер: scripts/lib/playtest.ts.
- Открыто: seed# хвост ~1/8 на L0 skilled; UX деплоя; дебриф↔лог приказов.

### Дебриф и карта (полировка)
- Debrief: исход+причина, воронка с −% на звеньях, метры контура + когнитивные теги, вывод по scenario.id.
- Карта: decoy-треки приглушены, «Посл. шанс», vignette, обновлённая легенда.

### Легенда ресурсов развёртывания
- src/data/deployment/forcePackage.ts — событийный/исторический подтекст «сменного пакета».
- DeployGuide: блок «Пакет сил на эту смену» (почему 1–2 слота, 4 сенсора, резерв/C2; сноски урока).
- Подсказки в rules.ts, MapInspector, лог старта миссии.

═══════════════════════════════════════
КЛЮЧЕВЫЕ ФАЙЛЫ
═══════════════════════════════════════
src/ui/screens/MissionSetup.tsx
src/App.css
src/App.tsx
src/store/useGameStore.ts
src/domain/types.ts
src/domain/constants.ts
src/engine/simulation/runTurn.ts
src/engine/systems/{orders,c2,sensors,threats,consequences,upgrades}.ts
src/engine/scoring/chances.ts
src/data/scenarios/catalog.ts
src/data/doctrines/presets.ts
src/data/orders/catalog.ts
src/data/deployment/rules.ts
src/data/deployment/forcePackage.ts
src/ui/components/DeployGuide.tsx
src/ui/components/OperationsMap.tsx
src/ui/components/TerrainUnderlay.tsx
src/ui/components/Debrief.tsx
src/ui/components/MapInspector.tsx
src/ui/components/ForcesRoster.tsx
scripts/balance-battery.mts
scripts/lesson-balance.mts
scripts/skilled-play.mts
scripts/smoke-gameplay.mts
docs/GAMEDESIGN.md

═══════════════════════════════════════
ЕЩЁ НЕ ДОРАБОТАНО / ОТКРЫТЫЕ НАПРАВЛЕНИЯ
═══════════════════════════════════════
(приоритет выбирает заказчик; не браться за всё сразу)

1. Сжатие/оптимизация PNG титульной мозаики (src/assets/title/).
2. Более глубокое визуальное согласование ортофото-карты с титульной эстетикой.
3. UX развёртывания: инструкция сверху всё ещё занимает много вертикали — можно сжать шаги, оставив «Пакет сил» читаемым; проверить на узких экранах.
4. Ручной режим (manual): skilled manual есть в battery (≥4/5 seeds); дальше — обучение/UX и урок 1–3 manual.
5. Seed-устойчивость: L0 skilled rules ≥7/8; редкий хвост (~seed#7 critical) ещё допустим.
6. Дебриф: можно связать выводы с конкретными приказами/апгрейдами игрока по логу (сейчас — воронка + сценарий + компетенция).
7. Копирайт/онбординг: короткая «шпаргалка командира» между setup и деплоем (опционально).
8. Регрессии: любое изменение баланса — сначала balance-battery + lesson-balance; не чинить «сложность» ценой AFK-победы на Уроке 0.

Копирайт и тон:
- «командир», не «ЛПР»; «от дронов», не «от БПЛА» в подзаголовке титула.
- Контур > железо; туман войны; приказы, не слайдеры.

После существенных геймдизайн-решений обновляй docs/GAMEDESIGN.md.

Дальше в этом чате делаем: [СЮДА ЗАДАЧУ]
```

---

### Как пользоваться
1. Новый Agent-чат в том же workspace.  
2. Вставьте блок выше.  
3. Замените `[СЮДА ЗАДАЧУ]` одной конкретной целью.  
4. При смене договорённостей сначала правьте `GAMEDESIGN.md`, потом этот бриф.
