import Hls from 'hls.js'

export type PlayerStatus =
  | 'idle'
  | 'loading'
  | 'ready'
  | 'playing'
  | 'paused'
  | 'ended'
  | 'error'

export interface PlayerState {
  status: PlayerStatus
  currentTime: number
  duration: number
  buffered: number
  volume: number
  muted: boolean
  playbackRate: number
  error: string | null
}

const INITIAL_STATE: PlayerState = {
  status: 'idle',
  currentTime: 0,
  duration: 0,
  buffered: 0,
  volume: 1,
  muted: false,
  playbackRate: 1,
  error: null,
}

type Listener = (state: PlayerState) => void

/**
 * Framework-agnostic HLS player built on hls.js.
 *
 * Owns the full hls.js lifecycle so that switching episodes and recovering
 * from device sleep never require a page reload - the two bugs that plague
 * the current Playerjs integration on the live site.
 */
export class HlsPlayer {
  private video: HTMLVideoElement
  private hls: Hls | null = null
  private listeners = new Set<Listener>()
  private state: PlayerState = { ...INITIAL_STATE }
  private wasPlayingWhenHidden = false
  private currentSource: string | null = null

  constructor(video: HTMLVideoElement) {
    this.video = video
    this.bindMediaEvents()
    document.addEventListener('visibilitychange', this.handleVisibilityChange)
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener)
    listener(this.state)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getState(): PlayerState {
    return this.state
  }

  private setState(patch: Partial<PlayerState>) {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener(this.state)
  }

  /**
   * Load an HLS source. Tears down any existing hls.js instance first, so the
   * player never gets wedged when moving between episodes (bug #1).
   */
  load(source: string) {
    this.currentSource = source
    this.teardownHls()
    this.setState({
      ...INITIAL_STATE,
      status: 'loading',
      // preserve user preferences across episodes
      volume: this.state.volume,
      muted: this.state.muted,
      playbackRate: this.state.playbackRate,
    })

    // Native HLS (Safari / iOS) - let the browser handle it directly.
    if (this.video.canPlayType('application/vnd.apple.mpegurl')) {
      this.video.src = source
      return
    }

    if (!Hls.isSupported()) {
      this.setState({ status: 'error', error: 'HLS не поддерживается этим браузером' })
      return
    }

    const hls = new Hls({ enableWorker: true, lowLatencyMode: false })
    this.hls = hls
    hls.loadSource(source)
    hls.attachMedia(this.video)
    hls.on(Hls.Events.ERROR, this.handleHlsError)
    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      this.video.playbackRate = this.state.playbackRate
    })
  }

  private teardownHls() {
    if (this.hls) {
      this.hls.off(Hls.Events.ERROR, this.handleHlsError)
      this.hls.destroy()
      this.hls = null
    }
    this.video.removeAttribute('src')
    this.video.load()
  }

  private handleHlsError = (_event: unknown, data: { fatal?: boolean; type?: string }) => {
    if (!data?.fatal || !this.hls) return
    switch (data.type) {
      case Hls.ErrorTypes.NETWORK_ERROR:
        // transient network blips - retry loading rather than dying
        this.hls.startLoad()
        break
      case Hls.ErrorTypes.MEDIA_ERROR:
        // stale/broken buffer (also the usual post-sleep symptom)
        this.hls.recoverMediaError()
        break
      default:
        // unrecoverable - rebuild from scratch on the same source
        if (this.currentSource) this.load(this.currentSource)
        else this.setState({ status: 'error', error: 'Не удалось воспроизвести видео' })
    }
  }

  // --- device sleep / wake recovery (bug #2) ----------------------------

  private handleVisibilityChange = () => {
    if (document.hidden) {
      this.wasPlayingWhenHidden = !this.video.paused
      return
    }
    // Returning from background / device sleep. The MSE buffer is often stale
    // here, which is exactly what freezes the live site until a reload.
    this.recoverAfterWake()
  }

  private recoverAfterWake() {
    if (!this.hls) {
      if (this.wasPlayingWhenHidden) this.safePlay()
      return
    }
    // Nudge hls.js to rebuild any broken buffer, then resume if we were playing.
    try {
      this.hls.recoverMediaError()
    } catch {
      if (this.currentSource) this.load(this.currentSource)
    }
    if (this.wasPlayingWhenHidden) {
      // give the buffer a beat to recover before resuming
      window.setTimeout(() => this.safePlay(), 150)
    }
  }

  // --- media element wiring ---------------------------------------------

  private bindMediaEvents() {
    const v = this.video
    v.addEventListener('loadedmetadata', () =>
      this.setState({ duration: v.duration || 0, status: 'ready' }),
    )
    v.addEventListener('play', () => this.setState({ status: 'playing' }))
    v.addEventListener('pause', () => {
      if (this.state.status !== 'ended') this.setState({ status: 'paused' })
    })
    v.addEventListener('ended', () => this.setState({ status: 'ended' }))
    v.addEventListener('timeupdate', () =>
      this.setState({ currentTime: v.currentTime, buffered: this.bufferedEnd() }),
    )
    v.addEventListener('progress', () => this.setState({ buffered: this.bufferedEnd() }))
    v.addEventListener('volumechange', () =>
      this.setState({ volume: v.volume, muted: v.muted }),
    )
    v.addEventListener('ratechange', () => this.setState({ playbackRate: v.playbackRate }))
    v.addEventListener('waiting', () => {
      if (this.state.status === 'playing') this.setState({ status: 'loading' })
    })
    v.addEventListener('playing', () => this.setState({ status: 'playing' }))
  }

  private bufferedEnd(): number {
    const b = this.video.buffered
    for (let i = b.length - 1; i >= 0; i--) {
      if (this.video.currentTime >= b.start(i) && this.video.currentTime <= b.end(i)) {
        return b.end(i)
      }
    }
    return b.length ? b.end(b.length - 1) : 0
  }

  // --- public controls ---------------------------------------------------

  /**
   * play() returns a promise that rejects when interrupted. The live site
   * never catches it, which is why playback stays dead after a wake.
   */
  private safePlay() {
    const promise = this.video.play()
    if (promise && typeof promise.catch === 'function') promise.catch(() => {})
  }

  play() {
    this.safePlay()
  }

  pause() {
    this.video.pause()
  }

  togglePlay() {
    if (this.video.paused) this.safePlay()
    else this.video.pause()
  }

  seekTo(time: number) {
    const max = this.video.duration || time
    this.video.currentTime = Math.max(0, Math.min(time, max))
  }

  seekBy(delta: number) {
    this.seekTo(this.video.currentTime + delta)
  }

  setVolume(value: number) {
    const clamped = Math.max(0, Math.min(1, value))
    this.video.volume = clamped
    this.video.muted = clamped === 0
  }

  toggleMute() {
    this.video.muted = !this.video.muted
  }

  setPlaybackRate(rate: number) {
    this.video.playbackRate = rate
  }

  destroy() {
    document.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.teardownHls()
    this.listeners.clear()
  }
}
