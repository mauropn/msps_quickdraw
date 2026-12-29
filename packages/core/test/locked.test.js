// @vitest-environment jsdom
// msps: formas travadas (fundo dos templates de nota)
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { Editor } from '../src/editor.js'

const image = (over = {}) => ({
  id: 'bg', typeName: 'shape', type: 'image', x: 0, y: 0, rot: 0, z: 0, locked: true,
  props: { w: 400, h: 400, assetId: 'asset:x' }, ...over,
})
const ink = () => ({
  id: 'ink', typeName: 'shape', type: 'draw', x: 50, y: 50, rot: 0, z: 1,
  props: { pts: [0, 0, 0.5, 50, 0, 0.5, 100, 0, 0.5], size: 'm', color: 'black', done: true },
})
const ev = (x, y) => ({
  pointerId: 9, pointerType: 'mouse', clientX: x, clientY: y, button: 0, buttons: 1, pressure: 0.5,
  shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, preventDefault() {}, stopPropagation() {},
})

let container, editor
beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  editor = new Editor({ container })
  editor.store.loadSnapshot({ document: { store: { bg: image(), ink: ink() } } })
})
afterEach(() => { editor.destroy(); container.remove() })

function drag(pts) {
  editor._pointerDown({ ...ev(...pts[0]), target: editor.canvas })
  for (const p of pts.slice(1)) editor._pointerMove({ ...ev(...p), target: editor.canvas })
  editor._pointerUp({ ...ev(...pts.at(-1)), target: editor.canvas })
}

describe('forma travada', () => {
  it('o toque passa por ela', () => {
    expect(editor.hitTest(300, 300)).toBeNull()
    expect(editor.hitTest(100, 50)?.id).toBe('ink')
  })

  it('selecionar tudo e o laço pegam só a escrita', () => {
    editor.selectAll()
    expect([...editor.selection]).toEqual(['ink'])
    editor.setSelection([])
    drag([[10, 10], [200, 200], [390, 390]])
    expect([...editor.selection]).toEqual(['ink'])
  })

  it.each(['stroke', 'partial'])('a borracha (%s) apaga a escrita e mantém o fundo', (mode) => {
    editor.setEraser({ mode, size: 'l' })
    editor.setTool('eraser')
    drag([[20, 50], [60, 50], [100, 50], [150, 50], [200, 50], [300, 300]])
    expect(editor.store.shapes().map((s) => s.id)).toEqual(['bg'])
  })
})
