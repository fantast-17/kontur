import type { ReactNode } from 'react'
import type { GameState } from '../../domain/types'
import { getDoctrine } from '../../data/doctrines/presets'

type Props = { state: GameState }

export function BriefingStrip({ state }: Props) {
  const doctrine = getDoctrine(state.doctrineId)
  return (
    <aside className="briefing-strip">
      <div>
        <span className="muted">Урок</span>
        <strong>{state.lessonTitle}</strong>
      </div>
      <div className="briefing-goal">
        <span className="muted">Учебная задача</span>
        <p>{state.learningGoal}</p>
      </div>
      <div>
        <span className="muted">Доктрина</span>
        <strong>
          {doctrine.shortLabel}: {doctrine.name}
        </strong>
        <p className="tiny">{doctrine.description}</p>
      </div>
      <div>
        <span className="muted">Режим</span>
        <strong>{state.controlMode === 'rules' ? 'Правила' : 'Ручной'}</strong>
      </div>
      <div>
        <span className="muted">Критерий победы</span>
        <p className="tiny criteria-inline">{state.winHint}</p>
      </div>
    </aside>
  )
}

export function PanelHint({ children }: { children: ReactNode }) {
  return <p className="hint">{children}</p>
}
