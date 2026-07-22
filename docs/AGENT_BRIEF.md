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
ПУБЛИКАЦИЯ / РЕПОЗИТОРИЙ
═══════════════════════════════════════
- GitHub: https://github.com/fantast-17/kontur (публичный; аккаунт fantast-17).
- Игра для тестеров: https://fantast-17.github.io/kontur/
- Деплой: ветка gh-pages (legacy Pages). После UI-правок: build с GITHUB_PAGES=true и force-push dist в gh-pages; main тоже пушить.
- Vite base: process.env.GITHUB_PAGES === 'true' ? '/kontur/' : '/' (vite.config.ts).
- Workflow .github/workflows/deploy-pages.yml есть, но job deploy иногда зависает в очереди — надёжный путь сейчас gh-pages branch.
- Локально: git init уже есть; gh CLI портативно в %LOCALAPPDATA%\Programs\gh\bin (scopes: repo, workflow, …).
- Аккаунт GitHub с trade-controls: приватные репо ограничены; публичные + Pages доступны. Не затирать репо tsekh-fantastiki — это другой проект.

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
- Skilled deploy (скрипты): long N+W, medium NW+NE, acoustic@NE; AFK default оставляет SE-дыру.
- L0 t11: count 5 / densityHint 74; intercept floor 0.43 (chances.ts); adaptive recover в battery с maxDmg≥45.
- Manual skilled: force_layer + auto_fill_rest/priority_long/recover; AFK manual без intents проигрывает.
- Проверка: npx tsx scripts/balance-battery.mts (≈22 checks: 21 hard + soft env; seeds rules ≥7/8, manual ≥4/5), также lesson-balance / skilled-play / smoke.
- Хелпер автопрогонов: scripts/lib/playtest.ts.

### Антиципация / траектории (UI, без смены боевой математики)
- src/ui/map/trajectoryView.ts — displayPath (туман по confidence), routeHint, inboundToObject, canShowTargetHypothesis.
- OperationsMap («Обстановка»): пунктир по узлам графа; focus на выбранном/срочном; кольцо «риск·N·ETA» у объектов.
- Прямой луч к цели — только при уверенной гипотезе (не unknown/decoy, confidence≥55); иначе опора на узловой маршрут.
- TrackDesk / MapInspector: ETA + «далее: …»; у объекта — входящие треки и ближайший ETA.
- Не кормить усечённый displayPath в priority/C2 без battery.

### Дебриф и карта (полировка)
- Debrief: исход+причина, воронка с −% на звеньях, метры контура + когнитивные теги, вывод по scenario.id.
- Карта: decoy-треки приглушены, «Посл. шанс», vignette, легенда (в т.ч. траектории).

### Легенда ресурсов развёртывания
- src/data/deployment/forcePackage.ts — событийный/исторический подтекст «сменного пакета»; medium why упоминает СВ-коридор.
- DeployGuide: блок «Пакет сил на эту смену».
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
src/ui/map/trajectoryView.ts
src/ui/components/DeployGuide.tsx
src/ui/components/OperationsMap.tsx
src/ui/components/TerrainUnderlay.tsx
src/ui/components/Debrief.tsx
src/ui/components/MapInspector.tsx
src/ui/components/TrackDesk.tsx
src/ui/components/ForcesRoster.tsx
scripts/lib/playtest.ts
scripts/balance-battery.mts
scripts/lesson-balance.mts
scripts/skilled-play.mts
scripts/smoke-gameplay.mts
vite.config.ts
.github/workflows/deploy-pages.yml
docs/GAMEDESIGN.md

═══════════════════════════════════════
ЕЩЁ НЕ ДОРАБОТАНО / ОТКРЫТЫЕ НАПРАВЛЕНИЯ
═══════════════════════════════════════
(приоритет выбирает заказчик; не браться за всё сразу)

1. Сжатие/оптимизация PNG титульной мозаики (src/assets/title/).
2. Более глубокое визуальное согласование ортофото-карты с титульной эстетикой.
3. UX развёртывания: инструкция сверху занимает много вертикали — сжать шаги, «Пакет сил» оставить читаемым; узкие экраны.
4. Manual: battery есть; дальше UX/обучение и уроки 1–3 в manual.
5. Seed-хвост L0 skilled (~1/8, напр. seed#7 critical) — допустим; не чинить ценой AFK-побед.
6. Дебриф↔лог приказов/апгрейдов игрока (сейчас воронка + сценарий + компетенция).
7. Копирайт/онбординг: короткая «шпаргалка командира» между setup и деплоем (опционально).
8. Траектории: при желании — развилки/ложная гипотеза маршрута, не только truncate по %; не ломать battery.
9. Деплой: стабилизировать Actions Pages или оставить gh-pages; после заметных UI-правок обновлять https://fantast-17.github.io/kontur/
10. Регрессии баланса: сначала balance-battery + lesson-balance; AFK на Уроке 0 не должен побеждать.

Копирайт и тон:
- «командир», не «ЛПР»; «от дронов», не «от БПЛА» в подзаголовке титула.
- Контур > железо; туман войны; приказы, не слайдеры.

После существенных геймдизайн-решений обновляй docs/GAMEDESIGN.md.
После публикации UI — пушь main и обновляй gh-pages (GITHUB_PAGES=true).

Дальше в этом чате делаем: [СЮДА ЗАДАЧУ]
```

---

### Как пользоваться
1. Новый Agent-чат в том же workspace (`zone-shield-sim`).  
2. Вставьте блок выше целиком.  
3. Замените `[СЮДА ЗАДАЧУ]` одной конкретной целью.  
4. При смене договорённостей сначала правьте `GAMEDESIGN.md`, потом этот бриф.  
5. Если нужен свежий билд для друзей — явно попросите агента обновить GitHub Pages.
