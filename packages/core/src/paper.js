// msps: papel de caderno. Diferente das grades da lib (que se adaptam ao zoom e
// fazem as linhas surgirem/sumirem), aqui as pautas ficam presas ao PAPEL: a
// escrita e as linhas ampliam juntas, como numa folha de verdade. Opcionalmente
// uma margem vertical (vermelha) à esquerda, do topo ao rodapé.
// Dependency-free ESM (see palette.js).

import { themeOf } from './palette.js'
import { normalizePage, pagesFitCamera, drawPages } from './pages.js' // msps: folhas com tamanho

/** Espaçamentos das pautas, em px do papel (zoom 1). 'wide' = o 'ruled' original. */
export const PAPER_SPACINGS = { narrow: 24, medium: 30, wide: 40 }

export const PAPER_SPACING_IDS = ['narrow', 'medium', 'wide']

/** Posição padrão da margem, em px do papel. */
export const PAPER_MARGIN_X = 64

export const PAPER_MARGIN_COLORS = { light: 'rgba(229, 72, 77, 0.75)', dark: 'rgba(255, 110, 110, 0.6)' }

// abaixo disso (px de tela) as pautas viram ruído: desenha uma a cada 2, 4, ...
const MIN_SCREEN_GAP = 7

/**
 * Normaliza a configuração do papel (null = sem papel de caderno, vale a grade da lib).
 * paper: { lines?: 'none'|'narrow'|'medium'|'wide', margin?: boolean, marginX?: number, color?: '#rrggbb' }
 */
export function normalizePaper(paper) {
  if (!paper || typeof paper !== 'object') return null
  const lines = paper.lines === 'none' || PAPER_SPACING_IDS.includes(paper.lines) ? paper.lines : 'medium'
  const margin = paper.margin !== false
  const marginX = Number.isFinite(paper.marginX) ? paper.marginX : PAPER_MARGIN_X
  const out = { lines, margin, marginX }
  // sem cor = a do tema
  if (typeof paper.color === 'string' && /^#[0-9a-f]{6}$/i.test(paper.color)) out.color = paper.color.toLowerCase()
  // folha com tamanho (mm); ausente = papel sem fim
  const page = normalizePage(paper.page)
  if (page) out.page = page
  return out
}

/** Luminância relativa (WCAG) de '#rrggbb'. */
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/**
 * Tema com que a folha é desenhada. Com cor própria, o fundo é ela (igual no tema claro e no
 * escuro) e as tintas vêm da paleta que contrasta: papel escuro usa as tintas do tema escuro.
 */
export function paperTheme(theme, paper) {
  const color = normalizePaper(paper)?.color
  if (!color) return theme
  return { ...themeOf(luminance(color) < 0.18 ? 'dark' : 'light'), background: color }
}

/**
 * Câmera para enquadrar a escrita como num caderno: o começo do papel (x = 0, antes da
 * margem) fica na borda esquerda da tela — nunca centralizado, senão numa tela larga a
 * margem iria parar no meio. Só reduz o zoom se a escrita não couber na largura;
 * na altura o papel rola, como uma folha. `bounds` = limites da escrita (ou null).
 */
export function paperFitCamera(bounds, w, h, paper, { maxZoom = 1, minZoom = 0.05 } = {}) {
  const p = normalizePaper(paper) || normalizePaper({})
  if (p.page) return pagesFitCamera(w, h, p.page, { maxZoom, minZoom })
  const spacing = PAPER_SPACINGS[p.lines] || PAPER_SPACINGS.medium
  if (!bounds) return { x: 0, y: 0, z: Math.min(1, maxZoom) }
  const left = Math.min(0, bounds.x)
  const right = Math.max(bounds.x + bounds.w, p.marginX)
  const z = Math.max(minZoom, Math.min(maxZoom, (w - 16) / (right - left)))
  // do topo do papel, se a escrita começa no começo da folha; senão, um pouco acima dela
  const t = bounds.y - spacing
  const top = bounds.y >= 0 && t < h / z / 2 ? 0 : t
  return { x: -left || 0, y: -top || 0, z }
}

/**
 * Área exportada (PNG/impressão) com papel: começa no começo da folha (margem visível) e,
 * se a escrita começa perto do topo, no topo da folha. `b` = limites da escrita já com folga.
 */
export function paperExportBounds(b, paper) {
  const p = normalizePaper(paper)
  if (!p || !b) return b
  const spacing = PAPER_SPACINGS[p.lines] || PAPER_SPACINGS.medium
  const x = Math.min(0, b.x)
  const y = b.y > 0 && b.y < spacing * 6 ? 0 : b.y
  return { x, y, w: b.x + b.w - x, h: b.y + b.h - y }
}

/** Pautas visíveis em px de dispositivo: [{ y, alpha }], já com o desbaste de zoom aplicado. */
export function paperRuleRows(paper, cam, H, dpr) {
  const p = normalizePaper(paper)
  if (!p || p.lines === 'none' || !(cam.z > 0)) return []
  const spacing = PAPER_SPACINGS[p.lines]
  const z = cam.z * dpr
  // longe demais: pula pautas em potências de 2, com a do meio esmaecendo (sem "pulos")
  let every = 1
  while (spacing * every * cam.z < MIN_SCREEN_GAP) every *= 2
  const gap = spacing * every * cam.z
  const fade = every > 1 ? Math.min(1, Math.max(0, gap / MIN_SCREEN_GAP - 1)) : 1
  const step = spacing * every
  const rows = []
  const k0 = Math.ceil(-cam.y / step)
  for (let k = k0, y = (k0 * step + cam.y) * z; y <= H; k++, y += step * z) {
    rows.push({ y, alpha: 1 })
    // a pauta intermediária do nível anterior, sumindo aos poucos
    if (every > 1 && fade > 0) rows.push({ y: y + (step / 2) * z, alpha: fade })
  }
  return rows
}

/**
 * Desenha o papel no ctx SEM transformação (px de dispositivo), como o _drawGrid.
 * W/H em px de dispositivo.
 */
export function drawPaper(ctx, cam, W, H, dpr, paper, theme, opts = {}) {
  const p = normalizePaper(paper)
  if (!p) return
  if (p.page) {
    const spacing = p.lines === 'none' ? 0 : PAPER_SPACINGS[p.lines]
    const marginColor = PAPER_MARGIN_COLORS[theme.id === 'dark' ? 'dark' : 'light']
    return drawPages(ctx, cam, W, H, dpr, p, spacing, theme, marginColor, opts)
  }
  ctx.save()
  const rows = paperRuleRows(p, cam, H, dpr)
  if (rows.length) {
    ctx.strokeStyle = theme.grid?.line?.minor ?? 'rgba(0,0,0,0.3)'
    ctx.lineWidth = Math.max(1, Math.round(dpr))
    // dois traçados: pautas cheias e as intermediárias esmaecendo (todas com o mesmo alpha)
    const fadeAlpha = rows.find((r) => r.alpha !== 1)?.alpha
    for (const alpha of fadeAlpha ? [1, fadeAlpha] : [1]) {
      ctx.globalAlpha = alpha
      ctx.beginPath()
      for (const r of rows) {
        if (r.alpha !== alpha) continue
        // meio pixel: a pauta de 1px fica num pixel só, nítida
        const y = Math.round(r.y) + 0.5
        ctx.moveTo(0, y)
        ctx.lineTo(W, y)
      }
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  if (p.margin) {
    const x = Math.round((p.marginX + cam.x) * cam.z * dpr) + 0.5
    if (x >= 0 && x <= W) {
      ctx.strokeStyle = PAPER_MARGIN_COLORS[theme.id === 'dark' ? 'dark' : 'light']
      ctx.lineWidth = Math.max(1, Math.round(1.5 * dpr))
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, H)
      ctx.stroke()
    }
  }
  ctx.restore()
}
