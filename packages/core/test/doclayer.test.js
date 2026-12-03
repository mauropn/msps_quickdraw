// @vitest-environment jsdom
// msps: camada sobre documento (doclayer.js)
import { describe, it, expect, afterEach } from 'vitest'
import { Editor } from '../src/editor.js'
import { isDocLayer } from '../src/doclayer.js'

const ev = (x, y, over = {}) => ({
  pointerId: 7, pointerType: 'mouse', clientX: x, clientY: y, button: 0, pressure: 0.5,
  shiftKey: false, altKey: false, metaKey: false, ctrlKey: false,
  preventDefault() {}, stopPropagation() {}, ...over,
})

let container, editor
function mount(opts = {}) {
  container = document.createElement('div')
  document.body.appendChild(container)
  editor = new Editor({ container, ...opts })
  return editor
}
afterEach(() => { editor?.destroy(); container?.remove(); editor = null })

function drag(target, from, to, over) {
  editor._pointerDown({ ...ev(...from, over), target })
  editor._pointerMove({ ...ev(...to, over), target })
  editor._pointerUp({ ...ev(...to, over), target })
}

describe('doclayer', () => {
  it('desligada por padrão: o quadro continua como a lib', () => {
    mount()
    expect(isDocLayer(editor)).toBe(false)
    expect(container.classList.contains('qd-doclayer')).toBe(false)
  })

  it('marca o container para o fundo transparente', () => {
    mount({ docLayer: true })
    expect(isDocLayer(editor)).toBe(true)
    expect(container.classList.contains('qd-doclayer')).toBe(true)
  })

  it('não pinta fundo nem grade', () => {
    mount({ docLayer: true })
    const calls = []
    const ctx = new Proxy({}, {
      get: (_, key) => (key === 'canvas' ? { width: 10, height: 10 } : (...args) => { calls.push(key); return args }),
      set: () => true,
    })
    editor.renderScene(ctx, { x: 0, y: 0, z: 1 }, 10, 10, { background: true })
    expect(calls).toContain('clearRect')
    expect(calls).not.toContain('fillRect')
  })

  it('a câmera é do hospedeiro: roda e zoom não mexem nela', () => {
    mount({ docLayer: true, camera: { x: 0, y: 0, z: 1.5 } })
    let prevented = false
    editor._wheel({ ...ev(5, 5), deltaX: 0, deltaY: 40, ctrlKey: true, preventDefault() { prevented = true } })
    editor.zoomAt(5, 5, 2)
    expect(editor.camera).toEqual({ x: 0, y: 0, z: 1.5 })
    // a roda segue para a página rolar
    expect(prevented).toBe(false)
  })

  it('a mão rola o documento pelo hospedeiro, sem mover a câmera', () => {
    mount({ docLayer: true, camera: { x: 0, y: 0, z: 2 } })
    const moves = []
    editor.onDocPan = (dx, dy) => moves.push([dx, dy])
    editor.setTool('hand')
    drag(editor.canvas, [10, 10], [25, 4])
    expect(moves).toEqual([[15, -6]])
    expect(editor.camera).toEqual({ x: 0, y: 0, z: 2 })
  })

  it('no modo caneta o dedo rola o documento e não risca', () => {
    mount({ docLayer: true })
    const moves = []
    editor.onDocPan = (dx, dy) => moves.push([dx, dy])
    editor.setPenMode(true)
    editor.setTool('draw')
    drag(editor.canvas, [10, 10], [10, 40], { pointerType: 'touch', pointerId: 3 })
    expect(moves).toEqual([[0, 30]])
    expect(editor.store.all().filter((r) => r.typeName === 'shape')).toHaveLength(0)
  })

  it('a caneta escreve na unidade do documento (câmera com zoom)', () => {
    mount({ docLayer: true, camera: { x: 0, y: 0, z: 2 } })
    editor.setTool('draw')
    drag(editor.canvas, [20, 20], [60, 40], { pointerType: 'pen', pointerId: 9 })
    const shape = editor.store.all().find((r) => r.typeName === 'shape')
    expect(shape).toBeTruthy()
    // 20px de tela com zoom 2 = 10 unidades do documento
    expect(shape.x).toBeCloseTo(10, 0)
    expect(shape.y).toBeCloseTo(10, 0)
  })
})
