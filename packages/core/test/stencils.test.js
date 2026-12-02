// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { Editor } from '../src/editor.js'
import { STENCILS, STENCIL_IDS, STENCIL_CATEGORIES, stencilOf, stencilDefaultSize, stencilSvg, stencilPaths, traceSvgPath } from '../src/stencils.js'
import { hitShape, drawShape, marqueeHits } from '../src/shapes.js'
import { themeOf } from '../src/palette.js'

const ev = (x, y, over = {}) => ({
  pointerId: 1, pointerType: 'mouse', clientX: x, clientY: y, button: 0, buttons: 1, pressure: 0.5,
  shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, preventDefault() {}, stopPropagation() {}, ...over,
})
let pid = 1
function drag(editor, pts, over = {}) {
  pid++
  const at = (x, y) => ({ ...ev(x, y, over), pointerId: pid, target: editor.canvas })
  editor._pointerDown(at(...pts[0]))
  for (const [x, y] of pts.slice(1)) editor._pointerMove(at(x, y))
  editor._pointerUp(at(...pts[pts.length - 1]))
}

function makeEditor() {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const editor = new Editor({ container })
  return editor
}

function recorder() {
  const ops = []
  const rec = {}
  for (const fn of ['moveTo', 'lineTo', 'bezierCurveTo', 'quadraticCurveTo', 'closePath', 'ellipse']) rec[fn] = (...a) => ops.push([fn, a])
  return { rec, ops }
}

describe('catálogo de formas prontas', () => {
  it('toda forma tem categoria conhecida, rótulo e quadro válido', () => {
    const cats = new Set(STENCIL_CATEGORIES.map((c) => c.id))
    expect(STENCIL_IDS.length).toBeGreaterThan(60)
    expect(new Set(STENCIL_IDS).size).toBe(STENCIL_IDS.length)
    for (const s of Object.values(STENCILS)) {
      expect(cats.has(s.cat), s.id).toBe(true)
      expect(s.label, s.id).toBeTruthy()
      expect(s.vw > 0 && s.vh > 0, s.id).toBe(true)
      expect(s.parts.length, s.id).toBeGreaterThan(0)
    }
  })

  it('todo caminho é lido sem sobrar coordenada e sem NaN', () => {
    for (const s of Object.values(STENCILS)) {
      for (const part of s.parts) {
        const d = typeof part === 'string' ? part : part.d
        if (!d) continue
        const { rec, ops } = recorder()
        traceSvgPath(rec, d)
        expect(ops.length, s.id).toBeGreaterThan(0)
        for (const [, args] of ops) for (const v of args) expect(Number.isFinite(v), `${s.id}: ${d}`).toBe(true)
      }
    }
  })

  it('cada categoria tem formas', () => {
    for (const c of STENCIL_CATEGORIES) {
      expect(Object.values(STENCILS).some((s) => s.cat === c.id), c.id).toBe(true)
    }
  })

  it('id desconhecido não é forma', () => {
    expect(stencilOf('nao-existe')).toBeNull()
    expect(stencilOf('__proto__')).toBeNull()
    expect(stencilPaths({ stencil: 'nao-existe', w: 10, h: 10 })).toBeNull()
    expect(stencilSvg('nao-existe')).toBe('')
  })

  it('caminhos relativos e H/V seguem o ponto atual; pares depois do M viram L', () => {
    const { rec, ops } = recorder()
    traceSvgPath(rec, 'M10 10 20 20 h5 v5 l1 1 Z', 2, 3)
    expect(ops).toEqual([
      ['moveTo', [20, 30]], ['lineTo', [40, 60]], ['lineTo', [50, 60]], ['lineTo', [50, 75]], ['lineTo', [52, 78]], ['closePath', []],
    ])
  })

  it('tamanho padrão segue a proporção do desenho', () => {
    expect(stencilDefaultSize('resistor')).toEqual({ w: 140, h: 42 })
    expect(stencilDefaultSize('square')).toEqual({ w: 140, h: 140 })
  })

  it('prévia SVG tem viewBox do desenho', () => {
    const svg = stencilSvg('database', { size: 24 })
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).toContain('viewBox=')
    expect(svg).toContain('width="24"')
  })
})

describe('forma pronta no quadro', () => {
  it('clique solta a forma no tamanho dela, como geo com props.stencil', () => {
    const editor = makeEditor()
    editor.setTool('geo')
    editor.setStencilKind('database')
    drag(editor, [[300, 300]])
    const shapes = editor.store.shapes()
    expect(shapes).toHaveLength(1)
    const s = shapes[0]
    expect(s.type).toBe('geo')
    expect(s.props.stencil).toBe('database')
    expect({ w: s.props.w, h: s.props.h }).toEqual(stencilDefaultSize('database'))
    expect(editor.tool).toBe('geo')
  })

  it('arrastar mantém a proporção; com Shift estica livre', () => {
    const editor = makeEditor()
    editor.setTool('geo')
    editor.setStencilKind('resistor') // 100 × 30
    drag(editor, [[100, 100], [200, 110], [300, 120]])
    let s = editor.store.shapes()[0]
    expect(s.props.w / s.props.h).toBeCloseTo(100 / 30, 3)

    editor.store.remove([s.id])
    drag(editor, [[100, 100], [200, 200], [300, 300]], { shiftKey: true })
    s = editor.store.shapes()[0]
    expect(s.props.w).toBeCloseTo(s.props.h, 3)
  })

  it('escolher uma geo comum desliga a forma pronta', () => {
    const editor = makeEditor()
    editor.setStencilKind('server')
    editor.setGeoKind('ellipse')
    expect(editor.stencilKind).toBeNull()
    editor.setStencilKind('nao-existe')
    expect(editor.stencilKind).toBeNull()
  })

  it('desenha, responde ao clique na caixa e à seleção por área', () => {
    const shape = { id: 's1', typeName: 'shape', type: 'geo', x: 0, y: 0, rot: 0, z: 1, props: { geo: 'rectangle', stencil: 'stick', w: 60, h: 100, color: 'black', size: 'm', dash: 'draw', fill: 'none', font: 'sans' } }
    const ctx = document.createElement('canvas').getContext('2d')
    expect(() => drawShape(ctx, shape, { theme: themeOf('light') })).not.toThrow()
    expect(hitShape(shape, 30, 50, 2)).toBe(true)
    expect(hitShape(shape, 200, 200, 2)).toBe(false)
    expect(marqueeHits(shape, { x: 20, y: 20, w: 10, h: 10 })).toBe(true)
  })
})
