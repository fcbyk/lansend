#!/usr/bin/env node
// 从桌面端的图标源派生主页要用的图标。
//
// 图标只有一个源文件：server/desktop/assets/icon.png（尺寸 209×200，非正方形，
// 且四周是透明留边）。主页不能直接 <img> 这张图 —— 浏览器会把它拉成正方形，
// iOS 的 apple-touch-icon 更是把透明区域渲染成黑块。
//
// 所以这里生成三份派生品，全部落在 website/assets/ 且不进仓库（见 .gitignore）：
//
//   icon-512.png  512×512  透明底，<link rel="icon"> 与页头 logo
//   icon-180.png  180×180  深色实底，apple-touch-icon（iOS 不认透明，会填黑）
//   og.png       1200×630  社交分享卡片
//
// 用法：
//
//   pnpm sync:website          增量（产物比源新就跳过）
//   pnpm sync:website --force  强制重新生成
//
// 源图更新后不需要手动跑，GitHub Pages 的部署流程会自动执行这一步。

import { mkdir, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const SOURCE = join(root, 'server/desktop/assets/icon.png')
const OUT_DIR = join(root, 'website/assets')

// 与 website/index.html 的 --site-bg / --site-accent 保持一致
const BG = '#080b11'
const ACCENT = '#ffc23c'

const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 }
const force = process.argv.includes('--force')

/**
 * 等比缩放到正方形画布：fit=contain 会自动补透明留边，
 * 不会把 209×200 的图硬拉成方图。
 */
function square(size, { opaque }) {
  const img = sharp(SOURCE)
    .resize(size, size, { fit: 'contain', background: TRANSPARENT })
    .png({ compressionLevel: 9 })
  // apple-touch-icon 必须是不透明的，否则 iOS 会给透明区域填黑
  return opaque
    ? img.flatten({ background: BG }).removeAlpha()
    : img
}

/** 社交卡片的柔光背景，纯 SVG 描边渐变，不依赖任何字体 */
function glowBuffer(size, radius) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs>
      <radialGradient id="g" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${ACCENT}" stop-opacity="0.22"/>
        <stop offset="55%" stop-color="${ACCENT}" stop-opacity="0.07"/>
        <stop offset="100%" stop-color="${ACCENT}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="${size / 2}" cy="${size / 2}" r="${radius}" fill="url(#g)"/>
  </svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}

async function ogCard() {
  const width = 1200
  const height = 630
  const iconSize = 300
  // 柔光层不能超过画布高度，否则 sharp 拒绝合成
  const glowSize = 600

  const icon = await sharp(SOURCE)
    .resize(iconSize, iconSize, { fit: 'contain', background: TRANSPARENT })
    .png()
    .toBuffer()
  const glow = await glowBuffer(glowSize, glowSize / 2 - 20)

  return sharp({
    create: { width, height, channels: 4, background: BG },
  })
    .composite([
      {
        input: glow,
        left: Math.round((width - glowSize) / 2),
        top: Math.round((height - glowSize) / 2),
        blend: 'over',
      },
      {
        input: icon,
        left: Math.round((width - iconSize) / 2),
        top: Math.round((height - iconSize) / 2),
        blend: 'over',
      },
    ])
    .png({ compressionLevel: 9 })
}

/** 产物比源图新就跳过，避免每次改 HTML 都重算一遍 */
async function isFresh(file, sourceMtime) {
  if (force) return false
  try {
    const { mtimeMs } = await stat(file)
    return mtimeMs > sourceMtime
  } catch {
    return false
  }
}

async function main() {
  const sourceStat = await stat(SOURCE).catch(() => null)
  if (!sourceStat) {
    console.error(`找不到图标源文件：${SOURCE}`)
    process.exit(1)
  }
  const sourceMtime = sourceStat.mtimeMs

  await mkdir(OUT_DIR, { recursive: true })

  const tasks = [
    { file: 'icon-512.png', build: () => square(512, { opaque: false }) },
    { file: 'icon-180.png', build: () => square(180, { opaque: true }) },
    { file: 'og.png', build: ogCard },
  ]

  let written = 0
  for (const { file, build } of tasks) {
    const target = join(OUT_DIR, file)
    if (await isFresh(target, sourceMtime)) continue

    await (await build()).toFile(target)
    const { size } = await stat(target)
    console.log(`  ${file.padEnd(13)} ${(size / 1024).toFixed(1)} KB`)
    written += 1
  }

  if (written === 0) {
    console.log('website/assets 已是最新，跳过（用 --force 强制重建）')
  } else {
    console.log(`已生成 ${written} 个文件到 website/assets`)
  }
}

await main()
