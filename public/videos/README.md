# Local Drone Videos & Aerial Media Guide

Drop compressed, web-ready drone clips (`.mp4` / `.webm`) into `public/videos/` and aerial photos (`.jpg` / `.webp`) into `public/photos/`.

## Where to Register New Media

- **Hero Section (`src/data/heroMedia.ts`):**
  - Default primary hero video slot expects `/videos/hero-karakoram.mp4` (with `/photos/hunza-passu.jpg` as its instant poster and fallback).
  - Add more drone shots (`type: 'video'`) or aerial pictures (`type: 'image'`) to `HERO_MEDIA_SLIDES`.
- **Past Trips (`#/admin/past-trips`):**
  - Paste a local path like `/videos/hunza-drone.mp4` into the **Reel URL** field to play it inline in the Past Trips modal.

## Recommended Budgets

- **Duration:** 10–18 seconds per hero clip
- **File size:** 3–6 MB for 1080p desktop, ~2 MB for 720p mobile
- **Total Git-committed video size:** Keep under ~10–15 MB (for larger libraries, host on Cloudflare R2 or Vercel Blob and paste the CDN URL into `src/data/heroMedia.ts`)

## FFmpeg Compression Commands

```bash
# 1. 1080p muted H.264 MP4 (faststart enables instant streaming)
ffmpeg -i raw-drone.mov -vf "scale=1920:-2" -c:v libx264 -crf 24 -preset slow -pix_fmt yuv420p -movflags +faststart -an public/videos/hero-karakoram.mp4

# 2. Optional 720p mobile variant (set as mobileSrc in heroMedia.ts)
ffmpeg -i raw-drone.mov -vf "scale=1280:-2" -c:v libx264 -crf 26 -preset slow -pix_fmt yuv420p -movflags +faststart -an public/videos/hero-karakoram-720p.mp4

# 3. Optional WebM VP9 variant (set as webmSrc in heroMedia.ts)
ffmpeg -i raw-drone.mov -vf "scale=1920:-2" -c:v libvpx-vp9 -crf 32 -b:v 0 -an public/videos/hero-karakoram.webm

# 4. Extract a crisp poster frame
ffmpeg -i raw-drone.mov -ss 00:00:01 -vframes 1 -q:v 2 public/photos/hero-karakoram-poster.jpg
```
