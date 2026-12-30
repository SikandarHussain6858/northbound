/**
 * Centralized Hero media playlist for Northbound by HBR.
 *
 * Supports both drone video clips (`type: 'video'`) and high-resolution aerial
 * photographs (`type: 'image'`). To add a new drone shot or picture:
 * 1. Drop your compressed file into `public/videos/` or `public/photos/`
 *    (see `public/videos/README.md` for recommended ffmpeg compression flags).
 * 2. Add an entry to `HERO_MEDIA_SLIDES` below.
 */
export interface HeroMediaSlide {
  id: string;
  type: 'video' | 'image';
  label: string;
  region: string;
  /** Path in `/videos/...` or `/photos/...`, or external CDN URL */
  src: string;
  /** Optional WebM VP9 source for smaller payloads on supported browsers */
  webmSrc?: string;
  /** Optional 720p mobile MP4 variant for viewports under 768px */
  mobileSrc?: string;
  /**
   * Required for `video` slides (used for instant first paint, reduced-motion,
   * Data Saver, and error fallback); for `image` slides, matches `src`.
   */
  poster: string;
  /** Auto-advance duration in ms for image slides (default 5500), or fallback duration if video fails */
  durationMs?: number;
}

export const HERO_MEDIA_SLIDES: HeroMediaSlide[] = [
  {
    id: 'karakoram-drone',
    type: 'video',
    label: 'Hunza & Passu Cones',
    region: 'Karakoram Highway',
    src: '/videos/hero-karakoram.mp4',
    mobileSrc: '/videos/hero-karakoram-720p.mp4',
    poster: '/photos/hero-karakoram-poster.jpg',
    durationMs: 7000
  },
  {
    id: 'nanga-parbat-alpenglow',
    type: 'image',
    label: 'Nanga Parbat Alpenglow',
    region: 'Fairy Meadows',
    src: '/photos/pexels-maaz-kalia-104744186-29401243.jpg',
    poster: '/photos/pexels-maaz-kalia-104744186-29401243.jpg',
    durationMs: 5500
  },
  {
    id: 'glacial-alpine-lake',
    type: 'image',
    label: 'Glacial Alpine Lake',
    region: 'Northern Pakistan',
    src: '/photos/pexels-panther0911-10102609.jpg',
    poster: '/photos/pexels-panther0911-10102609.jpg',
    durationMs: 5500
  },
  {
    id: 'shangrila-kachura',
    type: 'image',
    label: 'Shangrila & Kachura Lake',
    region: 'Skardu, Baltistan',
    src: '/photos/pexels-yaseen-malik-1643204222-27644907.jpg',
    poster: '/photos/pexels-yaseen-malik-1643204222-27644907.jpg',
    durationMs: 5500
  },
  {
    id: 'autumn-river-valley',
    type: 'image',
    label: 'Autumn River Valley',
    region: 'Kumrat & Upper Dir',
    src: '/photos/pexels-rohan-sudan-163887113-11026689.jpg',
    poster: '/photos/pexels-rohan-sudan-163887113-11026689.jpg',
    durationMs: 5500
  },
  {
    id: 'winter-snow-valley',
    type: 'image',
    label: 'Winter Snow Valley',
    region: 'Hindu Kush & Swat',
    src: '/photos/pexels-pixelsbyhrk-41474235.jpg',
    poster: '/photos/pexels-pixelsbyhrk-41474235.jpg',
    durationMs: 5500
  },
  {
    id: 'hero-expedition',
    type: 'image',
    label: 'Karakoram Expedition',
    region: 'Northern Pakistan',
    src: '/photos/hero-expedition.jpg',
    poster: '/photos/hero-expedition.jpg',
    durationMs: 5500
  }
];
