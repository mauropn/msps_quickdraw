// msps: folhas com tamanho (pages.js)
import { describe, it, expect } from 'vitest'
import { normalizePage, pageCountFor, pageRect, pageStride, pagesFitCamera, PX_PER_MM, PAGE_GAP } from '../src/pages.js'
import { normalizePaper, paperFitCamera, paperExportBounds } from '../src/paper.js'

describe('pages', () => {
  it('normalizePage: valida tamanho e fluxo', () => {
    expect(normalizePage(null)).toBeNull()
    expect(normalizePage({ width: 10, height: 297 })).toBeNull()
    expect(normalizePage({ width: 210, height: 'x' })).toBeNull()
    expect(normalizePage({ width: 210, height: 297 })).toEqual({ width: 210, height: 297, flow: 'pages' })
    expect(normalizePage({ width: 210, height: 297, flow: 'continuous' }).flow).toBe('continuous')
  })

  it('normalizePaper leva a folha junto só quando é válida', () => {
    expect(normalizePaper({}).page).toBeUndefined()
    expect(normalizePaper({ page: { width: 1, height: 1 } }).page).toBeUndefined()
    expect(normalizePaper({ page: { width: 148, height: 210 } }).page).toEqual({ width: 148, height: 210, flow: 'pages' })
  })

  it('folhas separadas têm a mesa entre elas; contínuo não', () => {
    const a4 = normalizePage({ width: 210, height: 297 })
    expect(pageStride(a4)).toBeCloseTo(297 * PX_PER_MM + PAGE_GAP)
    expect(pageRect(a4, 1).y).toBeCloseTo(297 * PX_PER_MM + PAGE_GAP)
    const cont = normalizePage({ width: 210, height: 297, flow: 'continuous' })
    expect(pageRect(cont, 2).y).toBeCloseTo(2 * 297 * PX_PER_MM)
  })

  it('pageCountFor conta até a última folha com escrita', () => {
    const a4 = normalizePage({ width: 210, height: 297 })
    const h = 297 * PX_PER_MM
    expect(pageCountFor(null, a4)).toBe(1)
    expect(pageCountFor({ x: 0, y: 10, w: 10, h: 10 }, a4)).toBe(1)
    expect(pageCountFor({ x: 0, y: h + PAGE_GAP + 5, w: 10, h: 10 }, a4)).toBe(2)
    expect(pageCountFor({ x: 0, y: 0, w: 10, h: 3 * h }, normalizePage({ width: 210, height: 297, flow: 'continuous' }))).toBe(3)
  })

  it('enquadra a folha centralizada na largura', () => {
    const a4 = normalizePage({ width: 210, height: 297 })
    const cam = pagesFitCamera(2000, 900, a4, { maxZoom: 1 })
    expect(cam.z).toBe(1)
    expect(cam.x).toBeCloseTo((2000 - 210 * PX_PER_MM) / 2)
    const narrow = pagesFitCamera(400, 800, a4, { maxZoom: 1 })
    expect(narrow.z).toBeLessThan(1)
    const paper = { page: { width: 210, height: 297 } }
    expect(paperFitCamera({ x: 0, y: 0, w: 10, h: 10 }, 2000, 900, paper)).toEqual(cam)
    // miniatura/PNG começam na borda da folha, como no papel sem fim
    expect(paperExportBounds({ x: 5, y: 5, w: 10, h: 10 }, paper)).toEqual({ x: 0, y: 0, w: 15, h: 15 })
  })
})

describe('drawPages', () => {
  const recorder = () => {
    const calls = []
    const ctx = new Proxy({}, {
      get: (t, k) => (k in t ? t[k] : (...args) => calls.push([k, ...args])),
      set: (t, k, v) => { t[k] = v; return true },
    })
    return { ctx, calls }
  }
  const theme = { id: 'light', background: '#ffffff', grid: { line: { minor: '#ccc' } } }

  it('pinta a mesa e as folhas à vista; a impressão não leva a quebra tracejada', async () => {
    const { drawPaper } = await import('../src/paper.js')
    const cam = { x: 0, y: 0, z: 1 }
    const a = recorder()
    drawPaper(a.ctx, cam, 900, 2000, 1, { page: { width: 210, height: 297 } }, theme)
    // mesa + 2 folhas à vista (a 2ª começa em ~1150 px)
    expect(a.calls.filter((c) => c[0] === 'fillRect').length).toBe(3)

    const cont = { page: { width: 210, height: 297, flow: 'continuous' } }
    const b = recorder()
    drawPaper(b.ctx, cam, 900, 2400, 1, cont, theme)
    expect(b.calls.some((c) => c[0] === 'setLineDash')).toBe(true)
    const c = recorder()
    drawPaper(c.ctx, cam, 900, 2400, 1, cont, theme, { print: true })
    expect(c.calls.some((x) => x[0] === 'setLineDash')).toBe(false)
  })
})
