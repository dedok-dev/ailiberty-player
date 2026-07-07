import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { HlsPlayer, type PlayerState } from './HlsPlayer'

/**
 * Bridges the framework-agnostic HlsPlayer to React: creates one instance for
 * the given <video> element and mirrors its state into React state.
 */
export function useHlsPlayer(videoRef: RefObject<HTMLVideoElement | null>) {
  const [player, setPlayer] = useState<HlsPlayer | null>(null)
  const [state, setState] = useState<PlayerState | null>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const instance = new HlsPlayer(video)
    setPlayer(instance)
    const unsubscribe = instance.subscribe(setState)
    return () => {
      unsubscribe()
      instance.destroy()
      setPlayer(null)
    }
  }, [videoRef])

  return { player, state }
}
