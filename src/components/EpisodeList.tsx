import type { Episode } from '../player/episodes'

interface EpisodeListProps {
  episodes: Episode[]
  currentId: number
  onSelect: (episode: Episode) => void
}

export function EpisodeList({ episodes, currentId, onSelect }: EpisodeListProps) {
  return (
    <aside className="episodes">
      <h2 className="episodes__heading">Серии</h2>
      <ul className="episodes__list">
        {episodes.map((episode) => (
          <li key={episode.id}>
            <button
              className={`episode ${episode.id === currentId ? 'episode--active' : ''}`}
              onClick={() => onSelect(episode)}
            >
              <span className="episode__num">{episode.id}</span>
              <span className="episode__meta">
                <span className="episode__title">{episode.title}</span>
                <span className="episode__subtitle">{episode.subtitle}</span>
              </span>
              {episode.id === currentId && <span className="episode__playing" />}
            </button>
          </li>
        ))}
      </ul>
    </aside>
  )
}
