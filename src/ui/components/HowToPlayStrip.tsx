import { useState } from 'react'

export function HowToPlayStrip() {
  const [open, setOpen] = useState(false)

  return (
    <div className={`how-to-strip ${open ? 'open' : ''}`}>
      <button type="button" className="how-to-toggle" onClick={() => setOpen((v) => !v)}>
        <span>Как играть</span>
        <span className="how-to-chevron">{open ? '▾' : '▸'}</span>
      </button>
      {open && (
        <ol className="how-to-body">
          <li>
            Смотрите <strong>карту и ленту событий</strong> — что происходит сейчас.
          </li>
          <li>
            В блоке <strong>Оценка</strong> разберите треки и потери объектов.
          </li>
          <li>
            В блоке <strong>Решение</strong> выберите до 2 приказов (и назначения, если режим ручной).
          </li>
          <li>
            Нажмите <strong>Исполнить ход</strong> — контур отработает волну.
          </li>
          <li>
            Сверху всегда видны критерии <strong>победы / поражения</strong>. Инсайты урока — только после
            финала.
          </li>
        </ol>
      )}
    </div>
  )
}
