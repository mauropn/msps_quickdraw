// @vitest-environment jsdom
// msps: texto formatado (richtext.js / richedit.js)
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  richOf, richProps, applyStyle, styleAt, setList, wordAt, insertText, deleteRange, plainOf,
  readEditor, renderEditor, readSelection, writeSelection, stepSize, fontFamily, registerFont, fontList,
} from '../src/richtext.js'
import { textLayout, drawShape } from '../src/shapes.js'
import { Editor } from '../src/editor.js'
import { THEMES, FONT_SIZES } from '../src/palette.js'

const plain = (text) => richOf({ text })

describe('modelo', () => {
  it('texto simples vira um parágrafo por linha e volta igual, sem rich', () => {
    const paras = plain('um\ndois')
    expect(paras).toEqual([{ runs: [{ t: 'um' }] }, { runs: [{ t: 'dois' }] }])
    expect(richProps(paras)).toEqual({ rich: undefined, text: 'um\ndois' })
  })

  it('aplica estilo só ao trecho e junta trechos iguais', () => {
    let paras = applyStyle(plain('olá mundo'), 4, 9, { c: 'red', b: true })
    expect(paras[0].runs).toEqual([{ t: 'olá ' }, { t: 'mundo', c: 'red', b: true }])
    paras = applyStyle(paras, 0, 4, { c: 'red', b: true })
    expect(paras[0].runs).toEqual([{ t: 'olá mundo', c: 'red', b: true }])
    // null tira o atributo
    paras = applyStyle(paras, 0, 3, { b: null })
    expect(paras[0].runs).toEqual([{ t: 'olá', c: 'red' }, { t: ' mundo', c: 'red', b: true }])
  })

  it('o trecho atravessa parágrafos (a quebra conta um caractere)', () => {
    const paras = applyStyle(plain('ab\ncd'), 1, 4, { u: true })
    expect(paras[0].runs).toEqual([{ t: 'a' }, { t: 'b', u: true }])
    expect(paras[1].runs).toEqual([{ t: 'c', u: true }, { t: 'd' }])
  })

  it('styleAt: comum ou misturado; com o cursor, o caractere anterior', () => {
    const paras = applyStyle(plain('abcd'), 0, 2, { b: true, c: 'blue' })
    expect(styleAt(paras, 0, 2)).toMatchObject({ b: true, c: 'blue' })
    expect(styleAt(paras, 0, 4)).toMatchObject({ b: false, c: null })
    expect(styleAt(paras, 2, 2)).toMatchObject({ b: true, c: 'blue' })
    expect(styleAt(paras, 3, 3)).toMatchObject({ b: false })
  })

  it('marcadores por parágrafo', () => {
    let paras = setList(plain('a\nb\nc'), 2, 2, 'bullet')
    expect(paras.map((p) => p.list)).toEqual([undefined, 'bullet', undefined])
    expect(styleAt(paras, 2, 3).list).toBe(true)
    paras = setList(paras, 0, 4, 'bullet')
    expect(paras.every((p) => p.list === 'bullet')).toBe(true)
    expect(richProps(paras).rich).toBeTruthy()
  })

  it('wordAt acha a palavra (com acento) em volta do cursor', () => {
    expect(wordAt(plain('um avião voa'), 5)).toEqual([3, 8])
    expect(wordAt(plain('a  b'), 2)).toBe(null)
  })

  it('colar e apagar mantêm os estilos', () => {
    let paras = applyStyle(plain('ab'), 0, 1, { b: true })
    paras = insertText(paras, 1, 'X\nY')
    expect(plainOf(paras)).toBe('aX\nYb')
    expect(paras[0].runs).toEqual([{ t: 'aX', b: true }])
    expect(paras[1].runs).toEqual([{ t: 'Y', b: true }, { t: 'b' }])
    paras = deleteRange(paras, 1, 4)
    expect(plainOf(paras)).toBe('ab')
    expect(paras.length).toBe(1)
  })

  it('A+ / A− andam pelos tamanhos', () => {
    expect(stepSize(26, 1)).toBe(28)
    expect(stepSize(26, -1)).toBe(22)
    expect(stepSize(160, 1)).toBe(160)
  })
})

describe('layout e desenho', () => {
  const shape = (props) => ({ id: 't', typeName: 'shape', type: 'text', x: 0, y: 0, rot: 0, z: 1, props: { size: 'm', scale: 1, ...props } })

  it('a linha cresce com o maior tamanho; marcador recua o parágrafo', () => {
    const rich = [{ runs: [{ t: 'pequeno ' }, { t: 'GRANDE', s: 52 }] }, { list: 'bullet', runs: [{ t: 'item' }] }]
    const l = textLayout(shape({ text: 'pequeno GRANDE\nitem', rich }))
    expect(l.rich).toBe(true)
    expect(l.lines[0].lh).toBeCloseTo(52 * 1.32)
    expect(l.lines[1].lh).toBeCloseTo(FONT_SIZES.m * 1.32)
    expect(l.lines[1].indent).toBeGreaterThan(0)
    expect(l.lines[1].bullet).toBeTruthy()
    expect(l.h).toBeCloseTo((52 + FONT_SIZES.m) * 1.32)
  })

  it('quebra por palavra na caixa desenhada, sem partir palavra com dois estilos', () => {
    const rich = [{ runs: [{ t: 'aaaa ' }, { t: 'bb', b: true }, { t: 'bb cccc' }] }]
    const l = textLayout(shape({ text: 'aaaa bbbb cccc', rich, autosize: false, w: 120 }))
    const lines = l.lines.map((ln) => ln.items.map((it) => it.t).join(''))
    expect(lines.some((t) => t.includes('bbbb'))).toBe(true)
    expect(lines.every((t) => !t.endsWith('bb') || t.endsWith('bbbb'))).toBe(true)
  })

  it('desenha cada trecho com a sua cor e sublinha', () => {
    const calls = []
    const ctx = document.createElement('canvas').getContext('2d')
    const fill = ctx.fillText.bind(ctx)
    ctx.fillText = (t, x, y) => { calls.push({ t, color: ctx.fillStyle }); fill(t, x, y) }
    let rects = 0
    ctx.fillRect = () => { rects++ }
    const rich = [{ runs: [{ t: 'a ' }, { t: 'b', c: 'red', u: true }] }]
    drawShape(ctx, shape({ text: 'a b', rich, color: 'blue' }), { theme: THEMES.light })
    expect(calls.find((c) => c.t === 'a').color).toBe(THEMES.light.colors.blue.stroke)
    expect(calls.find((c) => c.t === 'b').color).toBe(THEMES.light.colors.red.stroke)
    expect(rects).toBe(1)
  })
})

describe('fontes', () => {
  it('chave conhecida, da lib e importada', () => {
    expect(fontFamily('roboto')).toContain('QD Roboto')
    expect(fontFamily(undefined)).toContain('Quickdraw Hand')
    const key = registerFont({ id: 'abc', name: 'Minha', src: 'data:font/woff2;base64,AA==' })
    expect(key).toBe('u:abc')
    expect(fontFamily(key)).toContain('QDU abc')
    expect(fontList().find((f) => f.id === key)?.label).toBe('Minha')
  })
})

describe('editor DOM', () => {
  let root
  beforeEach(() => { root = document.createElement('div'); document.body.appendChild(root) })
  afterEach(() => root.remove())

  it('renderiza e lê de volta os mesmos parágrafos', () => {
    const paras = [{ list: 'bullet', runs: [{ t: 'a', b: true }, { t: 'b', c: 'red', f: 'lora', s: 40 }] }, { runs: [] }, { runs: [{ t: 'c', i: true, u: true }] }]
    renderEditor(root, paras, { theme: THEMES.light, k: 1 })
    expect(readEditor(root).paras).toEqual(paras)
  })

  it('lê o que o navegador escreve (texto solto, <br>, <b>)', () => {
    root.innerHTML = 'um<div><b>dois</b></div><div><br></div><div>três<br>quatro</div>'
    expect(readEditor(root).paras).toEqual([
      { runs: [{ t: 'um' }] }, { runs: [{ t: 'dois', b: true }] }, { runs: [] }, { runs: [{ t: 'três' }] }, { runs: [{ t: 'quatro' }] },
    ])
  })

  it('seleção vai e volta pelas posições do texto', () => {
    renderEditor(root, [{ runs: [{ t: 'ab' }, { t: 'cd', b: true }] }, { runs: [{ t: 'ef' }] }], { theme: THEMES.light, k: 1 })
    const read = readEditor(root)
    writeSelection(root, read, 1, 6)
    expect(readSelection(root, read)).toEqual([1, 6])
    writeSelection(root, read, 3, 3)
    expect(readSelection(root, read)).toEqual([3, 3])
  })
})

describe('Editor.formatText', () => {
  let container, editor
  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    editor = new Editor({ container })
  })
  afterEach(() => { editor.destroy(); container.remove() })

  const putText = (text) => {
    editor.store.put({ id: 't1', typeName: 'shape', type: 'text', x: 0, y: 0, rot: 0, z: 1, props: { text, color: 'black', size: 'm', font: 'sans', scale: 1 } })
    return 't1'
  }

  it('sem editar: a caixa selecionada inteira', () => {
    const id = putText('olá')
    editor.setSelection([id])
    editor.formatText('bold')
    expect(editor.store.get(id).props.rich[0].runs).toEqual([{ t: 'olá', b: true }])
    expect(editor.textFormatState()).toMatchObject({ active: true, bold: true })
    editor.formatText('bold')
    expect(editor.store.get(id).props.rich).toBeUndefined()
  })

  it('editando: só a palavra selecionada muda de cor; a caixa inteira tira as cores próprias', () => {
    const id = putText('uma palavra')
    editor.setSelection([id])
    editor._startTextEdit(id, 'text')
    const div = container.querySelector('.qd-rich-edit')
    writeSelection(div, readEditor(div), 4, 11)
    editor.setStyle('color', 'red')
    let p = editor.store.get(id).props
    expect(p.color).toBe('black')
    expect(p.rich[0].runs).toEqual([{ t: 'uma ' }, { t: 'palavra', c: 'red' }])
    expect(p.text).toBe('uma palavra')
    editor._commitText()
    editor.setSelection([id])
    editor.setStyle('color', 'blue')
    p = editor.store.get(id).props
    expect(p.color).toBe('blue')
    expect(p.rich).toBeUndefined()
  })

  it('cursor parado: o estilo vale para o que for digitado', () => {
    const id = putText('ab ')
    editor.setSelection([id])
    editor._startTextEdit(id, 'text')
    const div = container.querySelector('.qd-rich-edit')
    writeSelection(div, readEditor(div), 3, 3)
    editor.formatText('italic')
    expect(editor.textFormatState().italic).toBe(true)
    // o navegador digita no fim
    div.lastChild.lastChild.textContent = 'ab cd'
    writeSelection(div, readEditor(div), 5, 5)
    div.dispatchEvent(new window.Event('input'))
    expect(editor.store.get(id).props.rich[0].runs).toEqual([{ t: 'ab ' }, { t: 'cd', i: true }])
  })

  it('fonte importada fica guardada na nota', () => {
    const key = editor.addFontAsset({ id: 'f1', name: 'Fonte X', src: 'data:font/ttf;base64,AA==' })
    expect(key).toBe('u:f1')
    expect(editor.store.asset('font:f1')).toMatchObject({ kind: 'font', name: 'Fonte X' })
  })
})
