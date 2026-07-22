import { useEffect, useState } from 'react'
import { useGameStore } from './store/useGameStore'
import { StatusBar } from './ui/components/StatusBar'
import { HowToPlayStrip } from './ui/components/HowToPlayStrip'
import { OperationsMap, type MapSelection, type MapViewMode } from './ui/components/OperationsMap'
import { MapInspector } from './ui/components/MapInspector'
import { TrackDesk } from './ui/components/TrackDesk'
import { ControlPanel } from './ui/components/ControlPanel'
import { EventLog } from './ui/components/EventLog'
import { ObjectsPanel } from './ui/components/ObjectsPanel'
import { ForcesRoster } from './ui/components/ForcesRoster'
import { Debrief } from './ui/components/Debrief'
import { MissionStatusStrip } from './ui/components/MissionStatusStrip'
import { MissionSetup } from './ui/screens/MissionSetup'
import { DeployGuide } from './ui/components/DeployGuide'
import './App.css'

export type TurnStage = 'observe' | 'assess' | 'decide' | 'execute' | 'debrief'

const STAGES: { id: TurnStage; label: string; hint: string }[] = [
  { id: 'observe', label: 'Обстановка', hint: 'Карта' },
  { id: 'assess', label: 'Оценка', hint: 'Треки' },
  { id: 'decide', label: 'Решение', hint: 'Приказы' },
  { id: 'execute', label: 'Ход', hint: 'Исполнить' },
  { id: 'debrief', label: 'Разбор', hint: 'Итог' },
]

function StageNav({
  stage,
  missionEnded,
  onGo,
  compact,
}: {
  stage: TurnStage
  missionEnded: boolean
  onGo: (id: TurnStage) => void
  compact?: boolean
}) {
  return (
    <nav className={`stage-nav ${compact ? 'stage-nav-compact' : ''}`} aria-label="Фазы хода">
      {STAGES.map((s, i) => {
        const locked = s.id === 'debrief' && !missionEnded
        const active = stage === s.id
        return (
          <button
            key={s.id}
            type="button"
            className={`stage-tab ${active ? 'active' : ''} ${locked ? 'locked' : ''}`}
            disabled={locked}
            onClick={() => onGo(s.id)}
          >
            <span className="stage-num">{i + 1}</span>
            <span className="stage-label">{s.label}</span>
            {!compact && <span className="stage-hint">{s.hint}</span>}
          </button>
        )
      })}
    </nav>
  )
}

function App() {
  const {
    state,
    nextTurn,
    resetToSetup,
    selectScenario,
    selectDoctrine,
    selectControlMode,
    selectTerrain,
    selectLayout,
    selectDensity,
    startMission,
    toggleOrder,
    setTrackIntent,
    upgrade,
    resumeOps,
    toggleDebug,
    moveSensor,
    toggleLayerCoverage,
    confirmDeployment,
  } = useGameStore()

  const [mapMode, setMapMode] = useState<MapViewMode>('situation')
  const [stage, setStage] = useState<TurnStage>('observe')
  const [selection, setSelection] = useState<MapSelection>(null)
  const [feedOpen, setFeedOpen] = useState(false)

  const missionEnded = state.status === 'victory' || state.status === 'defeat'
  const deployMode =
    state.phase === 'ops' && state.turn === 0 && !state.deploymentDone && state.status === 'running'
  const canExecute =
    state.status === 'running' && state.phase !== 'upgrade' && state.deploymentDone
  const mapImmersive =
    state.phase !== 'setup' && (stage === 'observe' || stage === 'execute')

  const enterDeploymentView = () => {
    setMapMode('forces')
    setStage('observe')
    setFeedOpen(true)
    setSelection(null)
  }

  const handleStartMission = () => {
    // Set forces view in the same event as start — before first ops paint.
    enterDeploymentView()
    startMission()
  }

  useEffect(() => {
    if (missionEnded) {
      setStage('debrief')
      setSelection(null)
    } else if (state.phase === 'ops' || state.phase === 'upgrade') {
      setStage((prev) => (prev === 'debrief' ? 'observe' : prev))
    }
  }, [missionEnded, state.phase])

  // Backup sync if deploy mode is entered any other way
  useEffect(() => {
    if (deployMode) {
      setMapMode('forces')
      setStage('observe')
      setFeedOpen(true)
    }
  }, [deployMode])

  useEffect(() => {
    if (state.phase === 'upgrade' && !missionEnded) {
      setStage('decide')
    }
  }, [state.phase, missionEnded])

  useEffect(() => {
    document.body.classList.toggle('map-body-lock', mapImmersive)
    if (!mapImmersive) {
      document.body.classList.remove('map-body-lock')
    }
    return () => document.body.classList.remove('map-body-lock')
  }, [mapImmersive])

  if (state.phase === 'setup') {
    return (
      <div className="app-shell">
        <MissionSetup
          state={state}
          onSelectScenario={selectScenario}
          onSelectDoctrine={selectDoctrine}
          onSelectControlMode={selectControlMode}
          onSelectTerrain={selectTerrain}
          onSelectLayout={selectLayout}
          onSelectDensity={selectDensity}
          onStart={handleStartMission}
        />
      </div>
    )
  }

  const handleDeployNode = (nodeId: string) => {
    if (!deployMode) return
    if (selection?.kind === 'sensor') {
      moveSensor(selection.id, nodeId)
      return
    }
    if (selection?.kind === 'layer') {
      toggleLayerCoverage(selection.id, nodeId)
    }
  }

  const handleConfirmDeploy = () => {
    confirmDeployment()
    setSelection(null)
    setMapMode('situation')
    setFeedOpen(false)
  }

  const handleExecute = () => {
    if (!state.deploymentDone) return
    nextTurn()
    setSelection(null)
    setFeedOpen(true)
    setStage('observe')
  }

  const goStage = (id: TurnStage) => {
    if (id === 'debrief' && !missionEnded) return
    if (deployMode && (id === 'decide' || id === 'execute' || id === 'assess')) return
    setStage(id)
  }

  const mapBlock = (
    <>
      <OperationsMap
        state={state}
        mode={mapMode}
        onModeChange={(m) => {
          setMapMode(m)
          if (deployMode && m === 'forces') setFeedOpen(true)
        }}
        selection={selection}
        onSelect={setSelection}
        deployMode={deployMode && mapMode === 'forces'}
        onDeployNode={handleDeployNode}
      />
      <MapInspector
        state={state}
        selection={selection}
        onClose={() => setSelection(null)}
        onSetIntent={setTrackIntent}
        deployMode={deployMode}
      />
    </>
  )

  if (mapImmersive) {
    return (
      <div className="map-immersive" role="application" aria-label="Оперативная карта на весь экран">
        <header className="map-immersive-hud">
          <div className="map-immersive-brand">
            <span className="brand">КОНТУР</span>
            <span className="map-immersive-fs-badge">
              {deployMode ? 'РАЗВЁРТЫВАНИЕ' : 'КАРТА · ВЕСЬ ЭКРАН'}
            </span>
          </div>
          <MissionStatusStrip state={state} compact />
          <div className="map-immersive-actions">
            {deployMode ? (
              <button type="button" className="btn primary" onClick={handleConfirmDeploy}>
                Завершить развёртывание
              </button>
            ) : (
              <>
                <button type="button" className="btn" onClick={() => setStage('assess')}>
                  К оценке →
                </button>
                {canExecute && stage === 'observe' && (
                  <button type="button" className="btn ghost" onClick={() => setStage('execute')}>
                    К ходу
                  </button>
                )}
              </>
            )}
            <button type="button" className="linkish" onClick={resetToSetup}>
              К урокам
            </button>
            <button type="button" className="linkish" onClick={toggleDebug}>
              {state.revealThreatsForDebug ? 'Скрыть истину' : 'Истина'}
            </button>
          </div>
        </header>

        {!deployMode && <StageNav stage={stage} missionEnded={missionEnded} onGo={goStage} compact />}

        {deployMode && (
          <DeployGuide
            state={state}
            selection={selection}
            mapIsForces={mapMode === 'forces'}
            onSwitchForces={() => {
              setMapMode('forces')
              setFeedOpen(true)
            }}
            onConfirm={handleConfirmDeploy}
          />
        )}

        <div className="map-immersive-body">{mapBlock}</div>

        <div className={`feed-drawer feed-drawer-overlay ${feedOpen ? 'open' : ''}`}>
          <button
            type="button"
            className="feed-drawer-toggle"
            onClick={() => setFeedOpen((v) => !v)}
          >
            {feedOpen ? 'Скрыть ленту' : mapMode === 'forces' ? 'Табель сил' : 'Лента событий'}
          </button>
          {feedOpen && (
            <div className="feed-drawer-body">
              {mapMode === 'forces' ? (
                <ForcesRoster state={state} deployMode={deployMode} />
              ) : (
                <EventLog state={state} compact />
              )}
            </div>
          )}
        </div>

        {stage === 'execute' && !deployMode && (
          <div className="execute-overlay">
            <button
              type="button"
              className="btn execute-btn"
              disabled={!canExecute}
              onClick={handleExecute}
            >
              Исполнить ход
            </button>
            <p className="execute-hint">
              {state.phase === 'upgrade'
                ? 'Сначала закройте блок развития в фазе «Решение»'
                : 'После приказов — исполните ход. Вернётесь к карте на весь экран.'}
            </p>
            <div className="stage-nav-mini">
              <button type="button" className="btn ghost" onClick={() => setStage('decide')}>
                ← К приказам
              </button>
              <button type="button" className="btn ghost" onClick={() => setStage('observe')}>
                К карте
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="app-shell app-shell-ops">
      <StatusBar state={state} onResetToSetup={resetToSetup} onToggleDebug={toggleDebug} />
      <HowToPlayStrip />
      <MissionStatusStrip state={state} />
      <StageNav stage={stage} missionEnded={missionEnded} onGo={goStage} />

      <main className={`ops-stage ops-stage-${stage}`}>
        {stage === 'assess' && (
          <section className="stage-panel stage-assess">
            <header className="stage-panel-head">
              <h2>Оценка</h2>
              <p>Что видит штаб по трекам и состоянию объектов</p>
            </header>
            <div className="cycle-split">
              <TrackDesk state={state} onSetIntent={setTrackIntent} />
              <ObjectsPanel state={state} />
            </div>
            <div className="stage-footer">
              <button type="button" className="btn" onClick={() => setStage('observe')}>
                ← Карта на весь экран
              </button>
              <button type="button" className="btn" onClick={() => setStage('decide')}>
                К решению →
              </button>
            </div>
          </section>
        )}

        {stage === 'decide' && (
          <section className="stage-panel stage-decide">
            <header className="stage-panel-head">
              <h2>Решение</h2>
              <p>Приказы штаба на этот ход</p>
            </header>
            <ControlPanel
              state={state}
              onToggleOrder={toggleOrder}
              onUpgrade={upgrade}
              onResume={resumeOps}
            />
            <div className="stage-footer">
              <button type="button" className="btn ghost" onClick={() => setStage('assess')}>
                ← К оценке
              </button>
              <button
                type="button"
                className="btn"
                disabled={!canExecute && state.phase !== 'upgrade'}
                onClick={() => setStage(canExecute ? 'execute' : 'observe')}
              >
                {canExecute ? 'К исполнению →' : 'Карта на весь экран'}
              </button>
            </div>
          </section>
        )}

        {stage === 'debrief' && (
          <section className="stage-panel stage-debrief">
            <header className="stage-panel-head">
              <h2>Разбор</h2>
              <p>
                {missionEnded
                  ? 'Выводы после завершения миссии'
                  : 'Откроется после победы или поражения'}
              </p>
            </header>
            <Debrief state={state} onReset={resetToSetup} />
            <div className="stage-footer">
              <button type="button" className="btn ghost" onClick={() => setStage('observe')}>
                Карта на весь экран
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  )
}

export default App
