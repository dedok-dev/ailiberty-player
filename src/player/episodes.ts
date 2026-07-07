export interface Episode {
  id: number
  title: string
  subtitle: string
  source: string
  /** intro range in seconds - drives skip-intro / auto-skip */
  intro?: { start: number; end: number }
  /** seconds before the end where the ending/credits begin - drives skip-ending */
  outroFromEnd?: number
}

/**
 * Public test HLS streams standing in as episodes. The player behaves
 * identically on the real signed .m3u8 streams from the live site - these are
 * only here so the deployed demo has something to play without embedding the
 * project's own content (whose segment URLs are signed and expire).
 */
export const EPISODES: Episode[] = [
  {
    id: 1,
    title: 'Эпизод 1',
    subtitle: 'Big Buck Bunny · тестовый HLS-поток',
    source: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    intro: { start: 2, end: 12 },
    outroFromEnd: 20,
  },
  {
    id: 2,
    title: 'Эпизод 2',
    subtitle: 'Tears of Steel · тестовый HLS-поток',
    source: 'https://test-streams.mux.dev/tos_ismc/main.m3u8',
    intro: { start: 3, end: 15 },
    outroFromEnd: 25,
  },
  {
    id: 3,
    title: 'Эпизод 3',
    subtitle: 'Apple BipBop · тестовый HLS-поток',
    source:
      'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_ts/master.m3u8',
    intro: { start: 2, end: 10 },
    outroFromEnd: 15,
  },
]
