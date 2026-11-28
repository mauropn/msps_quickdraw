// msps: folhas com tamanho (A4, A3, Carta… ou personalizado), como no Word.
// `paper.page = { width, height, flow }` com largura/altura em MILÍMETROS.
//  - flow 'pages': folhas separadas, uma abaixo da outra, com a mesa (cinza) entre elas;
//    as pautas e a margem recomeçam em cada folha.
//  - flow 'continuous': uma folha só, da largura da página e sem fim para baixo; a quebra
//    de página da impressão aparece como uma linha tracejada.
// Fora das folhas fica a mesa. Na impressão cada folha vira uma página do tamanho escolhido.
// Dependency-free ESM (see palette.js).

import { drawShape, pageBounds } from './shapes.js'
import { boundsUnion } from './geometry.js'

/** px do papel (zoom 1) por milímetro — 96 dpi, o mesmo do CSS. */
export const PX_PER_MM = 96 / 25.4

/** Espaço entre folhas (modo 'pages'), em px do papel. */
export const PAGE_GAP = 28

/** Limites do tamanho de folha aceito, em mm. */
export const PAGE_MIN_MM = 50
export const PAGE_MAX_MM = 2000

export const PAGE_FLOWS = ['pages', 'continuous']

const DESK_COLORS = { light: '#e4e6ea', dark: '#15171b' }
const SHEET_EDGE = { light: 'rgba(15, 23, 42, 0.16)', dark: 'rgba(255, 255, 255, 0.14)' }
const PAGE_BREAK = { light: 'rgba(15, 23, 42, 0.32)', dark: 'rgba(255, 255, 255, 0.3)' }
// abaixo disso (px de tela) as pautas viram ruído: desenha uma a cada 2, 4, ...
const MIN_SCREEN_GAP = 7

/** { width, height (mm), flow } válido, ou null (sem folha = papel sem fim, como antes). */
export function normalizePage(page) {
  if (!page || typeof page !== 'object') return null
  const width = Number(page.width)
  const height = Number(page.height)
  const ok = (v) => Number.isFinite(v) && v >= PAGE_MIN_MM && v <= PAGE_MAX_MM
  if (!ok(width) || !ok(height)) return null
  return { width, height, flow: page.flow === 'continuous' ? 'continuous' : 'pages' }
}

/** Tamanho da folha em px do papel. */
export function pageSizePx(page) {
  return { w: page.width * PX_PER_MM, h: page.height * PX_PER_MM }
}

/** Distância entre o topo de uma folha e o da seguinte, em px do papel. */
export function pageStride(page) {
  const { h } = pageSizePx(page)
  return page.flow === 'pages' ? h + PAGE_GAP : h
}

/** Retângulo da folha `i` (0 = primeira), em px do papel. */
export function pageRect(page, i) {
  const { w, h } = pageSizePx(page)
  return { x: 0, y: i * pageStride(page), w, h }
}

/** Quantas folhas a escrita ocupa (no mínimo 1). `bounds` = limites da escrita ou null. */
export function pageCountFor(bounds, page) {
  if (!bounds) return 1
  const bottom = bounds.y + bounds.h
  if (!(bottom > 0)) return 1
  return Math.max(1, Math.floor((bottom - 0.001) / pageStride(page)) + 1)
}

/** Câmera para abrir a nota: a folha centralizada na largura, o topo da primeira à vista. */
export function pagesFitCamera(w, h, page, { maxZoom = 1, minZoom = 0.05 } = {}) {
  const size = pageSizePx(page)
  const inset = Math.min(32, w * 0.04)
  const z = Math.max(minZoom, Math.min(maxZoom, (w - inset * 2) / size.w))
  return { x: (w / z - size.w) / 2, y: Math.min(24, h * 0.04) / z, z }
}

function ruleStep(spacing, z) {
  let every = 1
  while (spacing * every * z < MIN_SCREEN_GAP) every *= 2
  return spacing * every
}

/**
 * Desenha a mesa, as folhas, as pautas e a margem. ctx SEM transformação (px de dispositivo);
 * W/H em px de dispositivo. `p` = papel normalizado (com `page`); `spacing` = px entre pautas
 * (0 = sem pautas).
 */
export function drawPages(ctx, cam, W, H, dpr, p, spacing, theme, marginColor, { print = false } = {}) {
  const page = p.page
  const k = cam.z * dpr
  const toX = (x) => (x + cam.x) * k
  const toY = (y) => (y + cam.y) * k
  const dark = theme.id === 'dark'
  const size = pageSizePx(page)
  const stride = pageStride(page)
  const top = -cam.y
  const bottom = -cam.y + H / k

  ctx.save()
  ctx.fillStyle = DESK_COLORS[dark ? 'dark' : 'light']
  ctx.fillRect(0, 0, W, H)

  // folhas à vista (continuous: uma folha só, do topo até onde a tela alcança)
  const sheets = []
  if (page.flow === 'continuous') {
    if (bottom > 0) sheets.push({ y: 0, h: Math.max(size.h, bottom + stride) })
  } else {
    const first = Math.max(0, Math.floor(top / stride))
    for (let i = first; i * stride <= bottom; i++) sheets.push({ y: i * stride, h: size.h })
  }

  const x0 = Math.round(toX(0))
  const x1 = Math.round(toX(size.w))
  const step = spacing > 0 ? ruleStep(spacing, cam.z) : 0
  for (const sheet of sheets) {
    const y0 = Math.round(toY(sheet.y))
    const y1 = Math.round(toY(sheet.y + sheet.h))
    ctx.fillStyle = theme.background
    ctx.fillRect(x0, y0, x1 - x0, y1 - y0)
    ctx.strokeStyle = SHEET_EDGE[dark ? 'dark' : 'light']
    ctx.lineWidth = Math.max(1, Math.round(dpr))
    ctx.strokeRect(x0 - 0.5, y0 - 0.5, x1 - x0 + 1, y1 - y0 + 1)

    ctx.save()
    ctx.beginPath()
    ctx.rect(x0, y0, x1 - x0, y1 - y0)
    ctx.clip()
    // pautas: recomeçam no topo de cada folha (no contínuo, do topo da folha única)
    if (step > 0) {
      ctx.strokeStyle = theme.grid?.line?.minor ?? 'rgba(0,0,0,0.3)'
      ctx.lineWidth = Math.max(1, Math.round(dpr))
      ctx.beginPath()
      const from = Math.max(1, Math.ceil((top - sheet.y) / step))
      for (let n = from; ; n++) {
        const y = sheet.y + n * step
        if (y > Math.min(bottom, sheet.y + sheet.h - spacing / 2)) break
        const yy = Math.round(toY(y)) + 0.5
        ctx.moveTo(x0, yy)
        ctx.lineTo(x1, yy)
      }
      ctx.stroke()
    }
    if (p.margin) {
      const mx = Math.round(toX(p.marginX)) + 0.5
      ctx.strokeStyle = marginColor
      ctx.lineWidth = Math.max(1, Math.round(1.5 * dpr))
      ctx.beginPath()
      ctx.moveTo(mx, y0)
      ctx.lineTo(mx, y1)
      ctx.stroke()
    }
    // contínuo: onde a impressão vai quebrar a página
    if (page.flow === 'continuous' && !print) {
      ctx.strokeStyle = PAGE_BREAK[dark ? 'dark' : 'light']
      ctx.lineWidth = Math.max(1, Math.round(dpr))
      ctx.setLineDash([6 * dpr, 5 * dpr])
      ctx.beginPath()
      for (let n = Math.max(1, Math.ceil(top / size.h)); n * size.h <= bottom; n++) {
        const yy = Math.round(toY(n * size.h)) + 0.5
        ctx.moveTo(x0, yy)
        ctx.lineTo(x1, yy)
      }
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.restore()
  }
  ctx.restore()
}

/**
 * Uma imagem PNG por folha (do topo até a última folha com escrita), cada uma exatamente
 * do tamanho da folha — é o que a impressão usa. `scale` = px de imagem por px do papel
 * (limitado a ~24 MP por folha). Devolve [] sem folha configurada.
 */
export async function exportPageImages(editor, { scale = 2 } = {}) {
  const page = editor.paper?.page
  if (!page) return []
  const shapes = editor.shapesSorted()
  let b = null
  for (const s of shapes) b = boundsUnion(b, pageBounds(s))
  const count = pageCountFor(b, page)
  const size = pageSizePx(page)
  const k = Math.min(scale, Math.sqrt(24e6 / (size.w * size.h)))
  await editor._decodeAssets(shapes)
  const out = []
  for (let i = 0; i < count; i++) {
    const r = pageRect(page, i)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(r.w * k))
    canvas.height = Math.max(1, Math.round(r.h * k))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = editor.theme.background
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    // a folha preenche a imagem inteira (a mesa fica de fora)
    editor._drawGrid(ctx, { x: -r.x, y: -r.y, z: k }, canvas.width, canvas.height, 1, { print: true })
    ctx.setTransform(k, 0, 0, k, -r.x * k, -r.y * k)
    for (const s of shapes) {
      const pb = pageBounds(s)
      if (pb.x + pb.w < r.x || pb.x > r.x + r.w || pb.y + pb.h < r.y || pb.y > r.y + r.h) continue
      drawShape(ctx, s, { theme: editor.theme, store: editor.store, zoom: k })
    }
    out.push(await new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png')))
  }
  return out.filter(Boolean)
}
