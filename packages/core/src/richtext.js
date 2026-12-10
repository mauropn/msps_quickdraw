// msps: texto formatado na caixa de texto — negrito, itálico, sublinhado, cor/fonte/tamanho por trecho,
// marcadores — e as fontes (as que vêm com a lib e as importadas pelo usuário).
//
// Dados (compatíveis com o que já existe): a caixa `text` ganha `props.rich`, uma lista de parágrafos
// `{ list?: 'bullet', runs: [{ t, b?, i?, u?, c?, f?, s? }] }`:
//   b/i/u = negrito/itálico/sublinhado; c = ColorId; f = chave da fonte; s = tamanho em px do papel (antes do
//   `scale` da caixa). Atributo ausente = o da caixa (`color`, `font`, `size`), como sempre foi.
// `props.text` continua com o texto puro (busca, miniatura, leitores antigos). Sem `rich` = texto simples.
// Dependency-free ESM (see palette.js).

import { FONTS, FONT_SIZES } from './palette.js'

// ---- fontes -------------------------------------------------------------------

/** Fontes que vêm com a lib (arquivos em fonts/rich, @font-face em richfonts.css). */
export const RICH_FONTS = [
  { id: 'draw', label: 'Baskerville', family: FONTS.draw },
  { id: 'sans', label: 'Sistema', family: FONTS.sans },
  { id: 'serif', label: 'Serifada', family: FONTS.serif },
  { id: 'mono', label: 'Monoespaçada', family: FONTS.mono },
  { id: 'roboto', label: 'Roboto', family: "'QD Roboto', sans-serif" },
  { id: 'open-sans', label: 'Open Sans', family: "'QD Open Sans', sans-serif" },
  { id: 'lato', label: 'Lato', family: "'QD Lato', sans-serif" },
  { id: 'montserrat', label: 'Montserrat', family: "'QD Montserrat', sans-serif" },
  { id: 'oswald', label: 'Oswald', family: "'QD Oswald', sans-serif" },
  { id: 'merriweather', label: 'Merriweather', family: "'QD Merriweather', serif" },
  { id: 'lora', label: 'Lora', family: "'QD Lora', serif" },
  { id: 'playfair-display', label: 'Playfair Display', family: "'QD Playfair Display', serif" },
  { id: 'roboto-mono', label: 'Roboto Mono', family: "'QD Roboto Mono', monospace" },
  { id: 'caveat', label: 'Caveat', family: "'QD Caveat', cursive" },
  { id: 'dancing-script', label: 'Dancing Script', family: "'QD Dancing Script', cursive" },
  { id: 'patrick-hand', label: 'Patrick Hand', family: "'QD Patrick Hand', cursive" },
]
const BUNDLED = new Map(RICH_FONTS.map((f) => [f.id, f]))

// fontes importadas: chave 'u:<id>' -> { id, label, family, ready }
const imported = new Map()
const fontListeners = new Set()

/** Chave de uma fonte importada (o id é o da biblioteca do usuário). */
export const importedFontKey = (id) => `u:${id}`
/** Id do registro (asset) da fonte importada dentro da nota. */
export const fontAssetId = (id) => `font:${id}`

/** A família CSS de uma chave de fonte; desconhecida (fonte importada ainda não carregada) = a do sistema. */
export function fontFamily(key) {
  if (!key) return FONTS.draw
  return FONTS[key] || BUNDLED.get(key)?.family || imported.get(key)?.family || FONTS.sans
}

/** As fontes para o seletor: as da lib e depois as importadas já registradas. */
export function fontList() {
  return [...RICH_FONTS, ...[...imported.values()].map(({ id, label, family }) => ({ id, label, family, imported: true }))]
}

/** Avisado quando uma fonte importada termina de carregar (o editor refaz o layout). */
export function onFontsChange(fn) {
  fontListeners.add(fn)
  return () => fontListeners.delete(fn)
}

/**
 * Registra uma fonte importada (src = data URL ou URL do arquivo). Devolve a chave ('u:<id>').
 * Repetir com o mesmo id não carrega de novo.
 */
export function registerFont({ id, name, src }) {
  const key = importedFontKey(id)
  if (imported.has(key)) return key
  const family = `QDU ${String(id).replace(/[^\w-]/g, '')}`
  const entry = { id: key, label: name || 'Fonte', family: `'${family}', sans-serif`, ready: false, loaded: Promise.resolve() }
  imported.set(key, entry)
  if (typeof FontFace !== 'undefined' && typeof document !== 'undefined' && document.fonts && src) {
    try {
      const face = new FontFace(family, `url(${JSON.stringify(src)})`)
      document.fonts.add(face)
      entry.loaded = face.load().then(() => {
        entry.ready = true
        for (const fn of fontListeners) fn()
      }, () => {})
    } catch { /* arquivo inválido: fica a fonte do sistema */ }
  }
  for (const fn of fontListeners) fn()
  return key
}

// O canvas não pede a fonte web sozinho: pede uma vez cada combinação usada (o 'loadingdone' redesenha).
const requested = new Set()
function want(font) {
  if (requested.has(font) || typeof document === 'undefined' || !document.fonts) return
  requested.add(font)
  document.fonts.load(font, 'Ag').catch(() => {})
}

/**
 * Espera as fontes usadas pelas caixas de texto (as da lib e as importadas) — antes de exportar/imprimir, que
 * desenham na hora e sairiam com a letra reserva.
 */
export async function loadTextFonts(shapes) {
  if (typeof document === 'undefined' || !document.fonts) return
  const loads = []
  for (const s of shapes) {
    if (s.type !== 'text' && s.type !== 'note' && s.type !== 'geo') continue
    const p = s.props
    const keys = [p.font, ...(Array.isArray(p.rich) ? p.rich.flatMap((pa) => pa.runs.map((r) => r.f)) : [])]
    for (const key of keys) {
      if (key && imported.has(key)) loads.push(imported.get(key).loaded)
      for (const b of [false, true]) for (const i of [false, true]) loads.push(document.fonts.load(runFont(b, i, 20, fontFamily(key)), 'Ag').catch(() => {}))
    }
  }
  await Promise.all(loads)
}

export const runFont = (b, i, fs, family) => `${i ? 'italic ' : ''}${b ? 700 : 500} ${fs}px ${family}`

/** Tamanhos de A+ / A−, em px do papel. */
export const FONT_STEPS = [10, 12, 14, 16, 18, 20, 22, 26, 28, 32, 36, 40, 48, 56, 64, 72, 96, 120, 160]
export const stepSize = (size, dir) => dir > 0
  ? FONT_STEPS.find((s) => s > size + 0.01) ?? FONT_STEPS[FONT_STEPS.length - 1]
  : [...FONT_STEPS].reverse().find((s) => s < size - 0.01) ?? FONT_STEPS[0]

// ---- modelo ----------------------------------------------------------------------

const ATTRS = ['b', 'i', 'u', 'c', 'f', 's']

/** Os parágrafos da caixa; texto simples vira um parágrafo por linha, sem atributos. */
export function richOf(p) {
  if (Array.isArray(p?.rich) && p.rich.length) return p.rich
  return String(p?.text ?? '').split('\n').map((t) => ({ runs: t ? [{ t }] : [] }))
}

export const paraText = (pa) => pa.runs.map((r) => r.t).join('')
export const plainOf = (paras) => paras.map(paraText).join('\n')
export const richLength = (paras) => paras.reduce((n, pa) => n + paraText(pa).length, 0) + Math.max(0, paras.length - 1)

const sameAttrs = (a, b) => ATTRS.every((k) => a[k] === b[k])

/** Junta trechos vizinhos iguais e tira os vazios; parágrafo vazio continua existindo. */
export function normalizeRich(paras) {
  return paras.map((pa) => {
    const runs = []
    for (const r of pa.runs) {
      if (!r.t) continue
      const last = runs[runs.length - 1]
      if (last && sameAttrs(last, r)) runs[runs.length - 1] = { ...last, t: last.t + r.t }
      else runs.push(r)
    }
    return pa.list ? { list: pa.list, runs } : { runs }
  })
}

/** Sem marcador nem atributo: dá para guardar só como texto. */
export const isPlainRich = (paras) => paras.every((pa) => !pa.list && pa.runs.every((r) => ATTRS.every((k) => r[k] === undefined)))

/** O que gravar na caixa: `rich` só quando há formatação; `text` sempre. */
export function richProps(paras) {
  const norm = normalizeRich(paras)
  return { rich: isPlainRich(norm) ? undefined : norm, text: plainOf(norm) }
}

function withPatch(run, patch) {
  const out = { ...run }
  const p = typeof patch === 'function' ? patch(run) : patch
  for (const k of Object.keys(p)) {
    const v = p[k]
    if (v === undefined || v === null || v === false) delete out[k]
    else out[k] = v
  }
  return out
}

/** Aplica `patch` (atributos; null/false tira) aos caracteres [start, end). `patch` pode ser função do trecho. */
export function applyStyle(paras, start, end, patch) {
  let pos = 0
  const out = paras.map((pa) => {
    const len = paraText(pa).length
    const pStart = pos
    pos += len + 1
    const a = Math.max(start, pStart), b = Math.min(end, pStart + len)
    if (a >= b) return pa
    const runs = []
    let rpos = pStart
    for (const r of pa.runs) {
      const rs = rpos, re = rpos + r.t.length
      rpos = re
      const s = Math.max(a, rs), e = Math.min(b, re)
      if (s >= e) { runs.push(r); continue }
      if (s > rs) runs.push({ ...r, t: r.t.slice(0, s - rs) })
      runs.push(withPatch({ ...r, t: r.t.slice(s - rs, e - rs) }, patch))
      if (e < re) runs.push({ ...r, t: r.t.slice(e - rs) })
    }
    return { ...pa, runs }
  })
  return normalizeRich(out)
}

/** Índices dos parágrafos tocados por [start, end] (o cursor conta o parágrafo em que está). */
export function parasIn(paras, start, end) {
  const out = []
  let pos = 0
  paras.forEach((pa, i) => {
    const len = paraText(pa).length
    if (end >= pos && start <= pos + len) out.push(i)
    pos += len + 1
  })
  return out
}

export function setList(paras, start, end, list) {
  const hit = new Set(parasIn(paras, start, end))
  return paras.map((pa, i) => (hit.has(i) ? (list ? { ...pa, list } : { runs: pa.runs }) : pa))
}

/** Os atributos de cada caractere de [start, end); com o cursor, o do caractere antes dele. */
function charsIn(paras, start, end) {
  const out = []
  let pos = 0
  let before = null, after = null
  for (const pa of paras) {
    for (const r of pa.runs) {
      for (let k = 0; k < r.t.length; k++, pos++) {
        if (pos >= start && pos < end) out.push(r)
        if (pos < start) before = r
        else if (!after && pos >= start) after = r
      }
    }
    pos++ // fim do parágrafo
    if (pos <= start) before = null // o cursor no começo de um parágrafo pega o estilo do 1º caractere dele
  }
  if (!out.length) { const r = before || after; if (r) out.push(r) }
  return out
}

/**
 * Estilo comum de [start, end): b/i/u só se todos têm; c/f/s o valor comum (null = misturado);
 * `list` se todos os parágrafos tocados são marcadores.
 */
export function styleAt(paras, start, end) {
  const chars = charsIn(paras, start, end)
  const st = { b: chars.length > 0, i: chars.length > 0, u: chars.length > 0, c: undefined, f: undefined, s: undefined }
  chars.forEach((r, n) => {
    for (const k of ['b', 'i', 'u']) if (!r[k]) st[k] = false
    for (const k of ['c', 'f', 's']) {
      if (n === 0) st[k] = r[k]
      else if (st[k] !== r[k]) st[k] = null
    }
  })
  const idx = parasIn(paras, start, end)
  st.list = idx.length > 0 && idx.every((i) => paras[i].list === 'bullet')
  return st
}

/** A palavra em volta do cursor ([start, end)), ou null. */
export function wordAt(paras, offset) {
  const text = plainOf(paras)
  const isWord = (ch) => !!ch && /[\p{L}\p{N}_'’-]/u.test(ch)
  let s = offset, e = offset
  while (s > 0 && isWord(text[s - 1])) s--
  while (e < text.length && isWord(text[e])) e++
  return s < e ? [s, e] : null
}

/** Texto puro inserido em `at` (colar), herdando o estilo do caractere anterior. */
export function insertText(paras, at, text) {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n')
  const before = charsIn(paras, at, at)[0]
  const attrs = before ? Object.fromEntries(ATTRS.filter((k) => before[k] !== undefined).map((k) => [k, before[k]])) : {}
  const out = []
  let pos = 0
  let done = false
  for (const pa of paras) {
    const len = paraText(pa).length
    if (!done && at >= pos && at <= pos + len) {
      done = true
      const head = [], tail = []
      let rpos = pos
      for (const r of pa.runs) {
        const rs = rpos, re = rpos + r.t.length
        rpos = re
        if (re <= at) head.push(r)
        else if (rs >= at) tail.push(r)
        else { head.push({ ...r, t: r.t.slice(0, at - rs) }); tail.push({ ...r, t: r.t.slice(at - rs) }) }
      }
      lines.forEach((line, n) => {
        const runs = n === 0 ? [...head] : []
        if (line) runs.push({ ...attrs, t: line })
        if (n === lines.length - 1) runs.push(...tail)
        out.push(pa.list ? { list: pa.list, runs } : { runs })
      })
    } else out.push(pa)
    pos += len + 1
  }
  return normalizeRich(out)
}

/** Tira [start, end) (o fim de parágrafo apagado junta os dois). */
export function deleteRange(paras, start, end) {
  if (end <= start) return paras
  const text = []
  let pos = 0
  const keep = []
  paras.forEach((pa, i) => {
    const runs = []
    for (const r of pa.runs) {
      let t = ''
      for (let k = 0; k < r.t.length; k++, pos++) if (pos < start || pos >= end) t += r.t[k]
      if (t) runs.push({ ...r, t })
    }
    const joinNext = i < paras.length - 1 && pos >= start && pos < end // o "\n" deste parágrafo foi apagado
    pos++
    keep.push({ pa: pa.list ? { list: pa.list, runs } : { runs }, joinNext })
  })
  for (const k of keep) {
    const last = text[text.length - 1]
    if (last && last.join) {
      last.pa.runs.push(...k.pa.runs)
      last.join = k.joinNext
    } else text.push({ pa: k.pa, join: k.joinNext })
  }
  return normalizeRich(text.map((x) => x.pa))
}

// ---- layout e desenho ----------------------------------------------------------------

let measureCtx = null
const measurer = () => {
  if (!measureCtx) measureCtx = (typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(1, 1)
    : document.createElement('canvas')).getContext('2d')
  return measureCtx
}

const metricCache = new Map()
function ascentDescent(font, fs) {
  let m = metricCache.get(font)
  if (!m) {
    const ctx = measurer()
    ctx.font = font
    const t = ctx.measureText('Mg')
    m = { a: t.fontBoundingBoxAscent ?? fs * 0.8, d: t.fontBoundingBoxDescent ?? fs * 0.2 }
    metricCache.set(font, m)
  }
  return m
}
/** Fonte nova carregada: medidas antigas eram da fonte reserva. */
export function resetRichMetrics() { metricCache.clear() }

export const LINE_HEIGHT = 1.32
export const BULLET_INDENT = 1.1 // em do tamanho da caixa

/**
 * Linhas da caixa: cada trecho com sua fonte e cor; quebra por palavra (uma palavra com partes de estilos
 * diferentes não se parte); a altura da linha é a do maior tamanho nela.
 * `base` = { fontSize (px, já com scale), fontKey, scale, maxW (0 = sem quebra) }
 */
export function layoutRich(paras, base) {
  const ctx = measurer()
  const { fontSize, fontKey, scale = 1, maxW = 0 } = base
  const indentW = fontSize * BULLET_INDENT
  const lines = []
  for (const pa of paras) {
    const indent = pa.list ? indentW : 0
    // unidades: palavra (pode juntar trechos) ou espaço
    const units = []
    let joinWord = false
    for (const r of pa.runs) {
      const fs = r.s ? r.s * scale : fontSize
      const font = runFont(r.b, r.i, fs, fontFamily(r.f || fontKey))
      want(font)
      for (const piece of r.t.split(/(\s+)/)) {
        if (!piece) continue
        ctx.font = font
        const item = { t: piece, w: ctx.measureText(piece).width, font, fs, run: r }
        const space = /^\s+$/.test(piece)
        if (!space && joinWord) units[units.length - 1].items.push(item)
        else units.push({ space, items: [item] })
        joinWord = !space
      }
      // a palavra continua no próximo trecho só se este não terminou em espaço
      joinWord = joinWord && !/\s$/.test(r.t)
    }
    const first = pa.runs[0]
    const paraFs = first?.s ? first.s * scale : fontSize
    let line = newLine(indent, paraFs, pa.list ? first : null)
    let firstLine = true
    const push = () => { finishLine(line); lines.push(line) }
    for (const u of units) {
      const uw = u.items.reduce((n, it) => n + it.w, 0)
      if (maxW && !u.space && line.items.length && line.x + uw > maxW - indent) {
        // espaço no fim da linha não conta
        while (line.items.length && /^\s+$/.test(line.items[line.items.length - 1].t)) line.x -= line.items.pop().w
        push()
        line = newLine(indent, paraFs, null)
        firstLine = false
      }
      if (u.space && !line.items.length && !firstLine) continue
      for (const it of u.items) { line.items.push({ ...it, x: line.x }); line.x += it.w }
    }
    push()
  }
  let w = 0
  for (const l of lines) w = Math.max(w, l.w)
  const width = maxW || Math.max(8, w) + 2
  let y = 0
  for (const l of lines) { l.top = y; y += l.lh }
  return { rich: true, lines, w: width, h: Math.max(fontSize * LINE_HEIGHT, y), fontSize, lh: fontSize * LINE_HEIGHT, indentW }
}

function newLine(indent, paraFs, bulletRun) {
  return { items: [], x: 0, indent, paraFs, bullet: bulletRun !== null ? (bulletRun || {}) : null }
}

function finishLine(line) {
  let maxFs = line.items.length ? 0 : line.paraFs
  let maxFont = null
  for (const it of line.items) if (it.fs >= maxFs) { maxFs = it.fs; maxFont = it.font }
  line.lh = maxFs * LINE_HEIGHT
  const { a, d } = ascentDescent(maxFont || `500 ${maxFs}px ${FONTS.sans}`, maxFs)
  line.baseline = (line.lh - (a + d)) / 2 + a
  line.w = line.indent + line.x
}

/**
 * Desenha as linhas (origem = canto da caixa). `colorOf(c)` resolve a cor (ColorId do trecho; undefined = a da
 * caixa); `align` = 'start' | 'middle' | 'end'.
 */
export function drawRich(ctx, l, colorOf, align, fontKey) {
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  for (const line of l.lines) {
    const free = l.w - line.w
    const off = align === 'middle' ? free / 2 : align === 'end' ? free : 0
    const y = line.top + line.baseline
    // o marcador tem a cor, a fonte e o tamanho da caixa (igual ao editor, ver richfonts.css)
    if (line.bullet) {
      ctx.font = runFont(false, false, l.fontSize, fontFamily(fontKey))
      ctx.fillStyle = colorOf(undefined)
      ctx.fillText('•', off + line.indent * 0.25, y)
    }
    for (const it of line.items) {
      const x = off + line.indent + it.x
      ctx.font = it.font
      ctx.fillStyle = colorOf(it.run.c)
      ctx.fillText(it.t, x, y)
      if (it.run.u) ctx.fillRect(x, y + it.fs * 0.12, it.w, Math.max(1, it.fs * 0.065))
    }
  }
}

// ---- edição (contenteditable sobre o canvas) ----------------------------------------------

/** Tira a cor de volta do estilo do navegador (rgb) para o ColorId do tema. */
function colorIdOf(css, theme) {
  if (!css || !theme) return undefined
  const norm = (v) => {
    const ctx = measurer()
    ctx.fillStyle = '#000'
    ctx.fillStyle = v
    return String(ctx.fillStyle).toLowerCase()
  }
  const want = norm(css)
  for (const [id, c] of Object.entries(theme.colors)) if (norm(c.stroke) === want) return id
  return undefined
}

const familyKey = (css) => {
  if (!css) return undefined
  const n = (v) => String(v).replace(/["'\s]/g, '').toLowerCase()
  const want = n(css)
  for (const f of fontList()) if (n(f.family) === want) return f.id
  for (const [id, fam] of Object.entries(FONTS)) if (n(fam) === want) return id
  return undefined
}

/** Atributos de um elemento (os data-* que a lib escreve; o que o navegador inventar, pelo estilo). */
function elementAttrs(el, ctx) {
  const a = {}
  const ds = el.dataset || {}
  if (ds.b) a.b = true
  if (ds.i) a.i = true
  if (ds.u) a.u = true
  if (ds.c) a.c = ds.c
  if (ds.f) a.f = ds.f
  if (ds.s) a.s = Number(ds.s)
  const tag = el.tagName
  if (tag === 'B' || tag === 'STRONG') a.b = true
  if (tag === 'I' || tag === 'EM') a.i = true
  if (tag === 'U') a.u = true
  const st = el.style
  if (st && !ds.qd) {
    const fw = st.fontWeight
    if (fw === 'bold' || Number(fw) >= 600) a.b = true
    if (st.fontStyle === 'italic') a.i = true
    if ((st.textDecorationLine || st.textDecoration || '').includes('underline')) a.u = true
    if (st.color) { const c = colorIdOf(st.color, ctx.theme); if (c) a.c = c }
    if (st.fontFamily) { const f = familyKey(st.fontFamily); if (f) a.f = f }
    if (st.fontSize && st.fontSize.endsWith('px') && ctx.k) a.s = Math.round((parseFloat(st.fontSize) / ctx.k) * 10) / 10
  }
  if (tag === 'FONT' && el.getAttribute('color')) { const c = colorIdOf(el.getAttribute('color'), ctx.theme); if (c) a.c = c }
  return a
}

const BLOCKS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE'])

/**
 * Lê o editor: parágrafos + onde cada texto do DOM começa (para converter seleção em posição).
 * `ctx` = { theme, k } (k = px de tela por px do papel, para ler font-size que o navegador escrever).
 */
export function readEditor(root, ctx = {}) {
  const paras = []
  const segs = [] // { node, start, len }
  const marks = [] // { el, start } começo de cada parágrafo com elemento
  let cur = null
  let pos = 0
  const open = (el, list) => {
    if (cur) { paras.push(cur.para); pos++ }
    cur = { para: list ? { list, runs: [] } : { runs: [] }, empty: true }
    if (el) marks.push({ el, start: pos })
  }
  const walk = (node, attrs) => {
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        const t = child.data.replace(/​/g, '').replace(/\n/g, ' ')
        if (!cur || cur.closed) open(null)
        segs.push({ node: child, start: pos, len: child.data.length })
        if (t) { cur.para.runs.push({ ...attrs, t }); cur.empty = false; pos += t.length }
      } else if (child.nodeType === 1) {
        const el = child
        if (el.tagName === 'BR') {
          // <div><br></div> é o parágrafo vazio; <br> no meio quebra a linha
          const last = !el.nextSibling
          if (!cur || cur.closed) open(null)
          if (!last) open(null)
          continue
        }
        const next = { ...attrs, ...elementAttrs(el, ctx) }
        if (BLOCKS.has(el.tagName)) {
          const list = el.dataset?.list === 'bullet' || el.tagName === 'LI' ? 'bullet' : undefined
          open(el, list)
          walk(el, next)
          cur.closed = true
        } else walk(el, next)
      }
    }
  }
  walk(root, {})
  if (cur) paras.push(cur.para)
  if (!paras.length) paras.push({ runs: [] })
  return { paras: normalizeRich(paras), segs, marks, length: pos }
}

/** Seleção do DOM -> posições no texto [start, end]. null quando a seleção não está no editor. */
export function readSelection(root, read) {
  const sel = root.ownerDocument.getSelection?.()
  if (!sel || !sel.rangeCount) return null
  const r = sel.getRangeAt(0)
  if (!root.contains(r.startContainer) || !root.contains(r.endContainer)) return null
  const at = (container, offset) => pointOffset(root, read, container, offset)
  const a = at(r.startContainer, r.startOffset), b = at(r.endContainer, r.endOffset)
  return [Math.min(a, b), Math.max(a, b)]
}

function pointOffset(root, read, container, offset) {
  if (container.nodeType === 3) {
    const seg = read.segs.find((s) => s.node === container)
    if (seg) {
      const before = container.data.slice(0, offset).replace(/​/g, '').length
      return seg.start + before
    }
  }
  const doc = root.ownerDocument
  const point = doc.createRange()
  point.setStart(container, offset)
  point.collapse(true)
  let best = 0
  for (const m of read.marks) if (point.comparePoint(m.el, 0) <= 0) best = Math.max(best, m.start)
  for (const s of read.segs) {
    const clean = s.node.data.replace(/​/g, '').length
    if (point.comparePoint(s.node, s.node.data.length) <= 0) best = Math.max(best, s.start + clean)
  }
  return best
}

/** Posições no texto -> seleção do DOM. */
export function writeSelection(root, read, start, end = start) {
  const doc = root.ownerDocument
  const sel = doc.getSelection?.()
  if (!sel) return
  const place = (off) => {
    let best = null
    for (const s of read.segs) {
      const len = s.node.data.length
      if (off >= s.start && off <= s.start + len) { best = [s.node, off - s.start]; if (off < s.start + len) break }
    }
    if (best) return best
    let mark = null
    for (const m of read.marks) if (m.start <= off) mark = m
    return mark ? [mark.el, 0] : [root, 0]
  }
  const [sn, so] = place(start)
  const [en, eo] = place(end)
  const r = doc.createRange()
  r.setStart(sn, so)
  r.setEnd(en, eo)
  sel.removeAllRanges()
  sel.addRange(r)
}

/** Monta o DOM do editor a partir dos parágrafos (`ctx` = { theme, k, fontKey, color, fontSize }). */
export function renderEditor(root, paras, ctx) {
  const doc = root.ownerDocument
  root.textContent = ''
  for (const pa of paras) {
    const div = doc.createElement('div')
    if (pa.list) div.dataset.list = pa.list
    if (!pa.runs.length) div.appendChild(doc.createElement('br'))
    for (const r of pa.runs) {
      const span = doc.createElement('span')
      span.dataset.qd = '1'
      if (r.b) span.dataset.b = '1'
      if (r.i) span.dataset.i = '1'
      if (r.u) span.dataset.u = '1'
      if (r.c) span.dataset.c = r.c
      if (r.f) span.dataset.f = r.f
      if (r.s) span.dataset.s = String(r.s)
      styleSpan(span, r, ctx)
      span.textContent = r.t
      div.appendChild(span)
    }
    root.appendChild(div)
  }
}

export function styleSpan(span, r, ctx) {
  const st = span.style
  st.fontWeight = r.b ? '700' : ''
  st.fontStyle = r.i ? 'italic' : ''
  st.textDecoration = r.u ? 'underline' : ''
  st.color = r.c && ctx.theme ? ctx.theme.colors[r.c]?.stroke || '' : ''
  st.fontFamily = r.f ? fontFamily(r.f) : ''
  st.fontSize = r.s ? `calc(var(--qd-k, 1) * ${r.s}px)` : ''
}

export const DEFAULT_TEXT_SIZE = (p) => FONT_SIZES[p?.size || 'm'] || FONT_SIZES.m
