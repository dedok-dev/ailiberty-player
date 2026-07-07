import type { PlayerState } from '../player/HlsPlayer'

const RATES = [0.5, 0.75, 1, 1.25, 1.5, 2]

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const total = Math.floor(seconds)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m)
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

interface ControlsProps {
  state: PlayerState
  isFullscreen: boolean
  autoSkipIntro: boolean
  autoNext: boolean
  hasNext: boolean
  hasPrev: boolean
  onPlayPause: () => void
  onSeekBy: (delta: number) => void
  onScrub: (time: number) => void
  onToggleMute: () => void
  onSetVolume: (value: number) => void
  onSetRate: (rate: number) => void
  onToggleFullscreen: () => void
  onToggleAutoSkip: () => void
  onToggleAutoNext: () => void
  onNext: () => void
  onPrev: () => void
}

export function Controls(props: ControlsProps) {
  const { state } = props
  const duration = state.duration || 0
  const played = duration > 0 ? (state.currentTime / duration) * 100 : 0
  const buffered = duration > 0 ? (state.buffered / duration) * 100 : 0
  const isPlaying = state.status === 'playing' || state.status === 'loading'

  return (
    <div className="controls" onClick={(e) => e.stopPropagation()}>
      <div className="progress">
        <div className="progress__track">
          <div className="progress__buffered" style={{ width: `${buffered}%` }} />
          <div className="progress__played" style={{ width: `${played}%` }}>
            <span className="progress__thumb" />
          </div>
        </div>
        <input
          className="progress__input"
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={state.currentTime}
          onChange={(e) => props.onScrub(Number(e.target.value))}
          aria-label="Перемотка"
        />
      </div>

      <div className="controls__row">
        <div className="controls__group">
          <button
            className="ctrl-btn ctrl-btn--nav"
            onClick={props.onPrev}
            disabled={!props.hasPrev}
            title="Предыдущая серия"
            aria-label="Предыдущая серия"
          >
            <PrevIcon />
          </button>

          <button
            className="ctrl-btn"
            onClick={() => props.onSeekBy(-10)}
            title="Назад 10 секунд"
            aria-label="Назад 10 секунд"
          >
            <Rewind10 />
          </button>

          <button
            className="ctrl-btn ctrl-btn--play"
            onClick={props.onPlayPause}
            title={isPlaying ? 'Пауза' : 'Смотреть'}
            aria-label={isPlaying ? 'Пауза' : 'Смотреть'}
          >
            {isPlaying ? <PauseIcon /> : <PlayIcon />}
          </button>

          <button
            className="ctrl-btn"
            onClick={() => props.onSeekBy(10)}
            title="Вперёд 10 секунд"
            aria-label="Вперёд 10 секунд"
          >
            <Forward10 />
          </button>

          <button
            className="ctrl-btn ctrl-btn--nav"
            onClick={props.onNext}
            disabled={!props.hasNext}
            title="Следующая серия"
            aria-label="Следующая серия"
          >
            <NextIcon />
          </button>

          <div className="volume">
            <button
              className="ctrl-btn"
              onClick={props.onToggleMute}
              title={state.muted ? 'Включить звук' : 'Выключить звук'}
              aria-label={state.muted ? 'Включить звук' : 'Выключить звук'}
            >
              {state.muted || state.volume === 0 ? <MuteIcon /> : <VolumeIcon />}
            </button>
            <input
              className="volume__slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.muted ? 0 : state.volume}
              onChange={(e) => props.onSetVolume(Number(e.target.value))}
              aria-label="Громкость"
            />
          </div>

          <span className="time">
            {formatTime(state.currentTime)} <span className="time__sep">/</span>{' '}
            {formatTime(duration)}
          </span>
        </div>

        <div className="controls__group">
          <button
            className={`chip ${props.autoSkipIntro ? 'chip--on' : ''}`}
            onClick={props.onToggleAutoSkip}
            title="Автоматически пропускать опенинг"
          >
            Авто-скип
          </button>
          <button
            className={`chip ${props.autoNext ? 'chip--on' : ''}`}
            onClick={props.onToggleAutoNext}
            title="Автоматически включать следующую серию"
          >
            Автоплей
          </button>

          <label className="rate">
            <select
              value={state.playbackRate}
              onChange={(e) => props.onSetRate(Number(e.target.value))}
              aria-label="Скорость воспроизведения"
            >
              {RATES.map((rate) => (
                <option key={rate} value={rate}>
                  {rate}x
                </option>
              ))}
            </select>
          </label>

          <button
            className="ctrl-btn"
            onClick={props.onToggleFullscreen}
            title="Полный экран"
            aria-label="Полный экран"
          >
            {props.isFullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
          </button>
        </div>
      </div>
    </div>
  )
}

/* --- icons ------------------------------------------------------------- */

const iconProps = {
  width: 22,
  height: 22,
  viewBox: '0 0 24 24',
  fill: 'currentColor',
  'aria-hidden': true,
}

const PlayIcon = () => (
  <svg {...iconProps}>
    <path d="M8 5v14l11-7z" />
  </svg>
)
const PauseIcon = () => (
  <svg {...iconProps}>
    <path d="M6 5h4v14H6zM14 5h4v14h-4z" />
  </svg>
)
const PrevIcon = () => (
  <svg {...iconProps}>
    <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
  </svg>
)
const NextIcon = () => (
  <svg {...iconProps}>
    <path d="M16 6h2v12h-2zM6 18l8.5-6L6 6z" />
  </svg>
)
const VolumeIcon = () => (
  <svg {...iconProps}>
    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1c2.9.9 5 3.5 5 6.7s-2.1 5.8-5 6.7v2.1c4-1 7-4.6 7-8.8s-3-7.8-7-8.8z" />
  </svg>
)
const MuteIcon = () => (
  <svg {...iconProps}>
    <path d="M3 9v6h4l5 5V4L7 9H3zm18.3-1.3-1.4-1.4L17 9.2 14.1 6.3l-1.4 1.4L15.6 10l-2.9 2.9 1.4 1.4L17 11.4l2.9 2.9 1.4-1.4L18.4 10z" />
  </svg>
)
const Rewind10 = () => (
  <svg {...iconProps}>
    <path d="M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z" />
    <text x="12" y="15.5" fontSize="7" fontWeight="700" textAnchor="middle" fill="currentColor">
      10
    </text>
  </svg>
)
const Forward10 = () => (
  <svg {...iconProps}>
    <path d="M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z" />
    <text x="12" y="15.5" fontSize="7" fontWeight="700" textAnchor="middle" fill="currentColor">
      10
    </text>
  </svg>
)
const FullscreenIcon = () => (
  <svg {...iconProps}>
    <path d="M7 14H5v5h5v-2H7zM5 10h2V7h3V5H5zm12 7h-3v2h5v-5h-2zM14 5v2h3v3h2V5z" />
  </svg>
)
const FullscreenExitIcon = () => (
  <svg {...iconProps}>
    <path d="M5 16h3v3h2v-5H5zm3-8H5v2h5V5H8zm6 11h2v-3h3v-2h-5zm2-11V5h-2v5h5V8z" />
  </svg>
)
