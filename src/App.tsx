import { useCallback, useState } from 'react'
import { EPISODES, type Episode } from './player/episodes'
import { Player } from './components/Player'
import { EpisodeList } from './components/EpisodeList'
import './styles.css'

export default function App() {
  const [current, setCurrent] = useState<Episode>(EPISODES[0])

  const index = EPISODES.findIndex((e) => e.id === current.id)
  const hasNext = index < EPISODES.length - 1
  const hasPrev = index > 0

  const goNext = useCallback(() => {
    setCurrent((c) => {
      const i = EPISODES.findIndex((e) => e.id === c.id)
      return i < EPISODES.length - 1 ? EPISODES[i + 1] : c
    })
  }, [])

  const goPrev = useCallback(() => {
    setCurrent((c) => {
      const i = EPISODES.findIndex((e) => e.id === c.id)
      return i > 0 ? EPISODES[i - 1] : c
    })
  }, [])

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__brand">
          Ai<span>Liberty</span>
          <span className="app__tag">player prototype</span>
        </div>
        <div className="app__note">демо · by dedok</div>
      </header>

      <main className="app__main">
        <section className="app__stage">
          <Player
            episode={current}
            hasNext={hasNext}
            hasPrev={hasPrev}
            onNext={goNext}
            onPrev={goPrev}
          />
          <div className="app__meta">
            <h1 className="app__epname">{current.title}</h1>
            <p className="app__epsub">{current.subtitle}</p>
            <p className="app__hint">
              Горячие клавиши: пробел — пауза · ← / → — ±10 сек · F — полный экран · N — следующая
              серия. На телефоне: двойной тап по краям — перемотка.
            </p>
          </div>
        </section>

        <EpisodeList episodes={EPISODES} currentId={current.id} onSelect={setCurrent} />
      </main>
    </div>
  )
}
