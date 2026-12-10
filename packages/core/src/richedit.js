// msps: edição do texto formatado. A caixa de texto vira um contenteditable sobre o canvas (em vez do textarea
// original), para selecionar uma palavra e mudar só ela: negrito, itálico, sublinhado, cor, fonte, tamanho,
// marcadores. Notas adesivas e rótulos de formas continuam com o textarea (texto simples).
// O modelo e o desenho estão em richtext.js; aqui fica a ligação com o Editor.

import { FONT_SIZES } from './palette.js'
import {
  richOf, richProps, richLength, readEditor, readSelection, writeSelection, renderEditor,
  applyStyle, setList, styleAt, wordAt, insertText, deleteRange, stepSize, registerFont,
  fontAssetId, importedFontKey, DEFAULT_TEXT_SIZE, LINE_HEIGHT,
} from './richtext.js'

export const TEXT_FORMATS = ['bold', 'italic', 'underline', 'bullet', 'color', 'font', 'size', 'fontSize', 'grow', 'shrink']

const ctxOf = (editor, shape) => ({ theme: editor.theme, k: editor.camera.z * (shape?.props.scale || 1) })

function selectAll(el) {
  const doc = el.ownerDocument
  const r = doc.createRange()
  r.selectNodeContents(el)
  const sel = doc.getSelection()
  sel.removeAllRanges()
  sel.addRange(r)
}

/** Começa a editar a caixa `id` (texto). Chamado por Editor._startTextEdit. */
export function startRichEdit(editor, id, fresh) {
  const shape = editor.store.get(id)
  const doc = editor.container.ownerDocument
  const div = doc.createElement('div')
  div.className = 'qd-text-edit qd-rich-edit'
  div.contentEditable = 'true'
  div.spellcheck = false
  div.setAttribute('role', 'textbox')
  div.setAttribute('aria-multiline', 'true')
  div.select = () => selectAll(div) // o resto do editor trata como o textarea
  editor.container.appendChild(div)
  // caixa nova: negrito/itálico/sublinhado/marcador escolhidos antes de criar valem para o que for digitado
  const preset = fresh ? editor._textPreset || null : null
  const ed = { id, field: 'text', textarea: div, fresh, rich: true, sel: null, pending: preset?.style || null, pendingAt: preset?.style ? 0 : null, composing: false }
  editor.editing = ed
  renderEditor(div, richOf(shape.props), ctxOf(editor, shape))

  const current = () => editor.store.get(id)
  const read = () => readEditor(div, ctxOf(editor, current()))
  const save = (paras) => {
    editor.store.update(id, { props: richProps(paras) })
    editor._layoutTextEditor()
  }
  const redraw = (paras, start, end = start) => {
    renderEditor(div, paras, ctxOf(editor, current()))
    writeSelection(div, read(), start, end)
    ed.sel = [start, end]
  }
  // estilo escolhido com o cursor parado: vale para o que for digitado em seguida
  const applyPending = () => {
    if (!ed.pending || ed.pendingAt === null) return
    const r = read()
    const sel = readSelection(div, r)
    if (!sel || sel[0] <= ed.pendingAt) return
    const paras = applyStyle(r.paras, ed.pendingAt, sel[0], ed.pending)
    ed.pending = null
    ed.pendingAt = null
    save(paras)
    redraw(paras, sel[0])
    editor.emit('textformat')
  }

  div.addEventListener('input', () => {
    save(read().paras)
    if (!ed.composing) applyPending()
  })
  div.addEventListener('compositionstart', () => { ed.composing = true })
  div.addEventListener('compositionend', () => {
    ed.composing = false
    save(read().paras)
    applyPending()
  })
  div.addEventListener('keydown', (e) => {
    e.stopPropagation()
    if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
      e.preventDefault()
      editor._commitText()
      editor.container.focus({ preventScroll: true })
      return
    }
    const mod = e.metaKey || e.ctrlKey
    const short = mod && !e.altKey && { b: 'bold', i: 'italic', u: 'underline' }[e.key.toLowerCase()]
    if (short) {
      e.preventDefault()
      formatText(editor, short)
      return
    }
    // Enter num marcador vazio encerra a lista (como nos editores de texto)
    if (e.key === 'Enter' && !e.shiftKey && !ed.composing) {
      const r = read()
      const sel = readSelection(div, r)
      if (sel && sel[0] === sel[1]) {
        let pos = 0
        for (const pa of r.paras) {
          const len = pa.runs.reduce((n, x) => n + x.t.length, 0)
          if (sel[0] >= pos && sel[0] <= pos + len) {
            if (pa.list && len === 0) {
              e.preventDefault()
              const paras = setList(r.paras, sel[0], sel[0], undefined)
              save(paras)
              redraw(paras, sel[0])
              editor.emit('textformat')
            }
            break
          }
          pos += len + 1
        }
      }
    }
  })
  // colar = texto puro, com o estilo de onde entra
  div.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text/plain')
    e.preventDefault()
    if (!text) return
    const r = read()
    const [s, end] = readSelection(div, r) || [richLength(r.paras), richLength(r.paras)]
    const paras = insertText(deleteRange(r.paras, s, end), s, text)
    save(paras)
    redraw(paras, s + text.replace(/\r\n?/g, '\n').length)
  })
  div.addEventListener('drop', (e) => e.preventDefault())
  div.addEventListener('pointerdown', (e) => e.stopPropagation())
  // A barra de formatação do hospedeiro marca seus controles com data-qd-keep-edit: ir para ela (escolher a
  // fonte, a cor) não termina a edição; a seleção fica guardada em `ed.sel`.
  div.addEventListener('blur', (e) => {
    if (e.relatedTarget?.closest?.('[data-qd-keep-edit]')) return
    editor._commitText()
  })
  const onSelection = () => {
    if (doc.activeElement !== div || ed.composing) return
    const sel = readSelection(div, read())
    if (!sel) return
    if (ed.pending && sel[0] !== ed.pendingAt) { ed.pending = null; ed.pendingAt = null }
    ed.sel = sel
    editor.emit('textformat')
  }
  doc.addEventListener('selectionchange', onSelection)
  ed.cleanup = () => doc.removeEventListener('selectionchange', onSelection)

  editor._layoutTextEditor()
  div.focus({ preventScroll: true })
  if (!fresh) div.select()
  else writeSelection(div, read(), 0)
  ed.sel = fresh ? [0, 0] : [0, richLength(richOf(shape.props))]
  editor.emit('edit')
  if (preset?.bullet) {
    const paras = setList(richOf(current().props), 0, 0, 'bullet')
    save(paras)
    redraw(paras, 0)
  }
  editor.emit('textformat')
  editor.requestRender()
}

/** Ajustes do contenteditable no posicionamento (Editor._layoutTextEditor). */
export function layoutRichEditor(editor, div, shape) {
  const p = shape.props
  div.style.lineHeight = String(LINE_HEIGHT)
  div.style.setProperty('--qd-k', String(editor.camera.z * (p.scale || 1)))
  div.style.whiteSpace = p.autosize === false && p.w ? 'pre-wrap' : 'pre'
}

// ---- formatação ------------------------------------------------------------------

function transform(paras, props, cmd, value, start, end) {
  const st = styleAt(paras, start, end)
  switch (cmd) {
    case 'bold': return applyStyle(paras, start, end, { b: !st.b })
    case 'italic': return applyStyle(paras, start, end, { i: !st.i })
    case 'underline': return applyStyle(paras, start, end, { u: !st.u })
    case 'bullet': return setList(paras, start, end, st.list ? undefined : 'bullet')
    case 'color': return applyStyle(paras, start, end, { c: value })
    case 'font': return applyStyle(paras, start, end, { f: value })
    case 'size': return applyStyle(paras, start, end, { s: FONT_SIZES[value] })
    case 'fontSize': return applyStyle(paras, start, end, { s: Number(value) || undefined })
    case 'grow':
    case 'shrink':
      return applyStyle(paras, start, end, (r) => ({ s: stepSize(r.s || DEFAULT_TEXT_SIZE(props), cmd === 'grow' ? 1 : -1) }))
    default: return paras
  }
}

// o estilo para o que ainda vai ser digitado (cursor parado fora de uma palavra)
function pendingPatch(paras, props, cmd, value, at, pending) {
  const st = { ...styleAt(paras, at, at), ...pending }
  switch (cmd) {
    case 'bold': return { b: !st.b }
    case 'italic': return { i: !st.i }
    case 'underline': return { u: !st.u }
    case 'color': return { c: value }
    case 'font': return { f: value }
    case 'size': return { s: FONT_SIZES[value] }
    case 'fontSize': return { s: Number(value) || undefined }
    case 'grow':
    case 'shrink': return { s: stepSize(st.s || DEFAULT_TEXT_SIZE(props), cmd === 'grow' ? 1 : -1) }
    default: return {}
  }
}

/**
 * Formata: editando, o trecho selecionado (cursor dentro de uma palavra = a palavra; parado fora dela = o que
 * for digitado); sem editar, as caixas de texto selecionadas inteiras.
 */
export function formatText(editor, cmd, value) {
  const ed = editor.editing
  if (ed?.rich) return formatRange(editor, ed, cmd, value)
  if (cmd === 'color' || cmd === 'font' || cmd === 'size') {
    editor.setStyle(cmd, value)
    editor.emit('textformat')
    return
  }
  const ids = [...editor.selection].filter((id) => editor.store.get(id)?.type === 'text')
  if (!ids.length) {
    // nada selecionado: vale para a próxima caixa de texto
    const preset = editor._textPreset || { style: {}, bullet: false }
    if (cmd === 'bullet') preset.bullet = !preset.bullet
    else if (cmd === 'bold' || cmd === 'italic' || cmd === 'underline') {
      const k = cmd[0]
      preset.style = { ...preset.style, [k]: !preset.style[k] || undefined }
    }
    editor._textPreset = preset
    editor.emit('textformat')
    return
  }
  editor.store.transact(() => {
    for (const id of ids) {
      const s = editor.store.get(id)
      const paras = richOf(s.props)
      editor.store.update(id, { props: richProps(transform(paras, s.props, cmd, value, 0, richLength(paras))) })
    }
  })
  editor.emit('textformat')
}

function formatRange(editor, ed, cmd, value) {
  const div = ed.textarea
  const shape = editor.store.get(ed.id)
  if (!shape) return
  const ctx = ctxOf(editor, shape)
  const read = readEditor(div, ctx)
  const len = richLength(read.paras)
  // a seleção do documento continua dentro da caixa mesmo com o foco num controle da barra
  const live = readSelection(div, read)
  const [s, e] = live || ed.sel || [len, len]
  let paras = read.paras
  if (cmd === 'bullet' || s !== e) {
    paras = transform(paras, shape.props, cmd, value, s, e)
  } else {
    const word = wordAt(paras, s)
    if (word && s > word[0] && s < word[1]) {
      paras = transform(paras, shape.props, cmd, value, word[0], word[1])
    } else {
      ed.pending = { ...(ed.pending || {}), ...pendingPatch(paras, shape.props, cmd, value, s, ed.pending) }
      ed.pendingAt = s
      div.focus({ preventScroll: true })
      writeSelection(div, read, s)
      ed.sel = [s, s]
      editor.emit('textformat')
      return
    }
  }
  editor.store.update(ed.id, { props: richProps(paras) })
  renderEditor(div, paras, ctx)
  div.focus({ preventScroll: true })
  writeSelection(div, readEditor(div, ctx), s, e)
  ed.sel = [s, e]
  editor._layoutTextEditor()
  editor.emit('textformat')
}

/**
 * Estado para a barra: `active` = há texto para formatar (editando, caixa selecionada ou ferramenta Texto);
 * b/i/u/bullet ligados; color/font/fontSize comuns (null = misturado). fontSize em px do papel.
 */
export function textFormatState(editor) {
  const ed = editor.editing
  const store = editor.store
  let shape = null, s = 0, e = 0
  if (ed?.rich) {
    shape = store.get(ed.id)
    const len = shape ? richLength(richOf(shape.props)) : 0
    ;[s, e] = ed.sel || [len, len]
  } else {
    const id = [...editor.selection].find((x) => store.get(x)?.type === 'text')
    shape = id ? store.get(id) : null
    if (shape) e = richLength(richOf(shape.props))
  }
  if (!shape) {
    const st = editor.styles
    const preset = editor._textPreset || { style: {}, bullet: false }
    return {
      active: editor.tool === 'text', editing: false,
      bold: !!preset.style.b, italic: !!preset.style.i, underline: !!preset.style.u, bullet: !!preset.bullet,
      color: st.color, font: st.font, fontSize: FONT_SIZES[st.size],
    }
  }
  const p = shape.props
  const st = styleAt(richOf(p), s, e)
  const pend = ed?.rich ? ed.pending || {} : {}
  const pick = (k, fallback) => (k in pend ? pend[k] : st[k] === null ? null : st[k] ?? fallback)
  return {
    active: true,
    editing: !!ed?.rich,
    bold: 'b' in pend ? !!pend.b : st.b,
    italic: 'i' in pend ? !!pend.i : st.i,
    underline: 'u' in pend ? !!pend.u : st.u,
    bullet: st.list,
    color: pick('c', p.color || 'black'),
    font: pick('f', p.font || 'draw'),
    fontSize: pick('s', DEFAULT_TEXT_SIZE(p)),
  }
}

/** Ao mudar a cor/fonte/tamanho da caixa inteira, os trechos com valor próprio passam a seguir a caixa. */
export function stripRich(props, key) {
  const attr = { color: 'c', font: 'f', size: 's' }[key]
  if (!attr || !Array.isArray(props.rich)) return null
  return richProps(props.rich.map((pa) => ({ ...pa, runs: pa.runs.map((r) => { const { [attr]: _, ...rest } = r; return rest }) })))
}

// ---- fontes importadas na nota --------------------------------------------------------

/** Registra as fontes guardadas na nota (registros asset com kind 'font'). */
export function registerFontAssets(records) {
  for (const r of records) {
    if (r && r.typeName === 'asset' && r.kind === 'font' && r.fontId && r.src) registerFont({ id: r.fontId, name: r.name, src: r.src })
  }
}

/**
 * Guarda uma fonte importada dentro da nota (para quem abrir a nota ver a mesma letra) e a registra.
 * `src` = data URL do arquivo. Devolve a chave para `formatText('font', chave)`.
 */
export function addFontAsset(editor, { id, name, src }) {
  const assetId = fontAssetId(id)
  if (!editor.store.asset(assetId)) {
    editor.store.put({ id: assetId, typeName: 'asset', kind: 'font', fontId: String(id), name: String(name || 'Fonte'), src })
  }
  registerFont({ id, name, src })
  return importedFontKey(id)
}
