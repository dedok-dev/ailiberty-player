import { useCallback, useEffect, useRef, useState } from 'react'
import { useHlsPlayer } from '../player/useHlsPlayer'
import type { Episode } from '../player/episodes'
import { Controls } from './Controls'

interface PlayerProps {
  episode: Episode
  hasNext: boolean
  hasPrev: boolean
  onNext: () => void
  onPrev: () => void
}

const AUTO_NEXT_SECONDS = 5

function loadPref(key: string, fallback: boolean): boolean {
  try {
    const value = localStorage.getItem(`alp:${key}`)
    return value == null ? fallback : value === '1'
  } catch {
    return fallback
  }
}

function savePref(key: string, value: boolean) {
  try {
    localStorage.setItem(`alp:${key}`, value ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export function Player({ episode, hasNext, hasPrev, onNext, onPrev }: PlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const { player, state } = useHlsPlayer(videoRef)

  const [autoSkipIntro, setAutoSkipIntro] = useState(() => loadPref('autoSkipIntro', false))
  const [autoNext, setAutoNext] = useState(() => loadPref('autoNext', true))
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [countdown, setCountdown] = useState<number | null>(null)

  const introSkippedRef = useRef<number | null>(null)
  const hideTimer = useRef<number | null>(null)
  const lastTap = useRef<number>(0)
  const isPlayingRef = useRef(false)

  isPlayingRef.current = state?.status === 'playing'

  // Load the selected episode. HlsPlayer tears down cleanly, so this never
  // needs a page reload - the core fix for the broken episode transitions.
  useEffect(() => {
    if (!player) return
    player.load(episode.source)
    introSkippedRef.current = null
    setCountdown(null)
  }, [player, episode])

  // Auto-skip intro
  useEffect(() => {
    if (!player || !state || !episode.intro) return
    const inIntro =
      state.currentTime >= episode.intro.start && state.currentTime < episode.intro.end
    if (autoSkipIntro && inIntro && introSkippedRef.current !== episode.id) {
      introSkippedRef.current = episode.id
      player.seekTo(episode.intro.end)
    }
  }, [player, state, episode, autoSkipIntro])

  // Auto-next countdown once an episode ends
  useEffect(() => {
    if (state?.status === 'ended' && hasNext && autoNext) {
      setCountdown(AUTO_NEXT_SECONDS)
    } else if (state?.status !== 'ended') {
      setCountdown(null)
    }
  }, [state?.status, hasNext, autoNext])

  useEffect(() => {
    if (countdown == null) return
    if (countdown <= 0) {
      setCountdown(null)
      onNext()
      return
    }
    const timer = window.setTimeout(() => setCountdown(countdown - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [countdown, onNext])

  // Fullscreen tracking
  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current
    if (!el) return
    if (document.fullscreenElement) void document.exitFullscreen()
    else void el.requestFullscreen?.()
  }, [])

  const revealControls = useCallback(() => {
    setShowControls(true)
    if (hideTimer.current) window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => {
      if (isPlayingRef.current) setShowControls(false)
    }, 3000)
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!player) return
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return
      switch (e.key) {
        case ' ':
        case 'k':
          e.preventDefault()
          player.togglePlay()
          revealControls()
          break
        case 'ArrowRight':
          player.seekBy(10)
          revealControls()
          break
        case 'ArrowLeft':
          player.seekBy(-10)
          revealControls()
          break
        case 'ArrowUp':
          e.preventDefault()
          player.setVolume(Math.min(1, (state?.volume ?? 1) + 0.1))
          break
        case 'ArrowDown':
          e.preventDefault()
          player.setVolume(Math.max(0, (state?.volume ?? 0) - 0.1))
          break
        case 'f':
          toggleFullscreen()
          break
        case 'm':
          player.toggleMute()
          break
        case 'n':
          if (hasNext) onNext()
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [player, state, hasNext, onNext, toggleFullscreen, revealControls])

  const handleSurface = useCallback(
    (e: React.PointerEvent) => {
      if (!player || !containerRef.current) return
      if (e.pointerType === 'mouse') {
        player.togglePlay()
        revealControls()
        return
      }
      // touch: double-tap sides to seek, double-tap centre to toggle play,
      // single tap to reveal/hide the controls
      const now = Date.now()
      const rect = containerRef.current.getBoundingClientRect()
      const x = e.clientX - rect.left
      if (now - lastTap.current < 300) {
        if (x < rect.width / 3) player.seekBy(-10)
        else if (x > (rect.width * 2) / 3) player.seekBy(10)
        else player.togglePlay()
        lastTap.current = 0
      } else {
        lastTap.current = now
        setShowControls((visible) => !visible)
      }
    },
    [player, revealControls],
  )

  const intro = episode.intro
  const outroStart =
    state && episode.outroFromEnd && state.duration
      ? state.duration - episode.outroFromEnd
      : null

  const showSkipIntro =
    !!intro && !!state && state.currentTime >= intro.start && state.currentTime < intro.end
  const showSkipOutro =
    outroStart != null && !!state && state.currentTime >= outroStart && state.status !== 'ended'

  const status = state?.status ?? 'idle'
  const isPaused = status === 'paused' || status === 'ready' || status === 'idle'

  return (
    <div
      ref={containerRef}
      className={`player ${showControls ? 'player--active' : ''}`}
      onMouseMove={revealControls}
    >
      <video
        ref={videoRef}
        className="player__video"
        playsInline
        autoPlay
        preload="auto"
      />

      <div className="player__surface" onPointerUp={handleSurface} />

      <div className="player__topbar">
        <div className="player__title">{episode.title}</div>
        <div className="player__subtitle">{episode.subtitle}</div>
      </div>

      {status === 'loading' && (
        <div className="player__spinner" aria-label="Загрузка">
          <span />
        </div>
      )}

      {isPaused && (
        <button
          className="player__bigplay"
          onClick={() => {
            player?.play()
            revealControls()
          }}
          aria-label="Смотреть"
        >
          <svg viewBox="0 0 24 24" width={40} height={40} fill="currentColor" aria-hidden>
            <path d="M8 5v14l11-7z" />
          </svg>
        </button>
      )}

      {status === 'error' && (
        <div className="player__error">
          {state?.error ?? 'Ошибка воспроизведения'}
          <button onClick={() => player?.load(episode.source)}>Повторить</button>
        </div>
      )}

      <div className="player__markers">
        {showSkipIntro && (
          <button
            className="marker-btn"
            onClick={() => intro && player?.seekTo(intro.end)}
          >
            Пропустить опенинг
          </button>
        )}
        {showSkipOutro && (
          <button
            className="marker-btn"
            onClick={() => (hasNext ? onNext() : player?.seekTo(state!.duration))}
          >
            {hasNext ? 'Следующая серия' : 'Пропустить эндинг'}
          </button>
        )}
      </div>

      {countdown != null && (
        <div className="player__autonext">
          <div className="autonext__label">Следующая серия через {countdown}…</div>
          <div className="autonext__actions">
            <button className="autonext__go" onClick={() => (setCountdown(null), onNext())}>
              Смотреть сейчас
            </button>
            <button className="autonext__cancel" onClick={() => setCountdown(null)}>
              Отмена
            </button>
          </div>
        </div>
      )}

      {state && (
        <div className={`player__controls ${showControls ? '' : 'player__controls--hidden'}`}>
          <Controls
            state={state}
            isFullscreen={isFullscreen}
            autoSkipIntro={autoSkipIntro}
            autoNext={autoNext}
            hasNext={hasNext}
            hasPrev={hasPrev}
            onPlayPause={() => player?.togglePlay()}
            onSeekBy={(delta) => player?.seekBy(delta)}
            onScrub={(time) => player?.seekTo(time)}
            onToggleMute={() => player?.toggleMute()}
            onSetVolume={(v) => player?.setVolume(v)}
            onSetRate={(r) => player?.setPlaybackRate(r)}
            onToggleFullscreen={toggleFullscreen}
            onToggleAutoSkip={() =>
              setAutoSkipIntro((v) => {
                savePref('autoSkipIntro', !v)
                return !v
              })
            }
            onToggleAutoNext={() =>
              setAutoNext((v) => {
                savePref('autoNext', !v)
                return !v
              })
            }
            onNext={onNext}
            onPrev={onPrev}
          />
        </div>
      )}
    </div>
  )
}
