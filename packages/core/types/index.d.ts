// Type declarations for @quickdrawjs/core.
// The engine itself is dependency-free ESM JavaScript; these types describe
// its public API.

export type ToolId =
  | 'select' | 'hand' | 'draw' | 'highlight' | 'eraser' | 'laser'
  | 'arrow' | 'line' | 'geo' | 'text' | 'note'

export type ColorId =
  | 'black' | 'grey' | 'light-violet' | 'violet' | 'blue' | 'light-blue'
  | 'yellow' | 'orange' | 'green' | 'light-green' | 'light-red' | 'red'

export type SizeId = 's' | 'm' | 'l' | 'xl'
export type DashId = 'draw' | 'solid' | 'dashed' | 'dotted'
export type FillId = 'none' | 'semi' | 'solid' | 'pattern'
export type FontId = 'draw' | 'sans' | 'serif' | 'mono'
/** msps: chave de fonte do texto: as originais, as que vêm com a lib (RICH_FONTS) ou importada ('u:<id>'). */
export type FontKey = FontId | (string & {})
export type GeoId = 'rectangle' | 'ellipse' | 'triangle' | 'diamond' | 'hexagon' | 'star' | 'cloud'
export type ThemeId = 'light' | 'dark'
export type GridId = 'none' | 'lines' | 'ruled' | 'dots' | 'crosses' | 'iso'

export interface Bounds { x: number; y: number; w: number; h: number }

// msps: papel de caderno (pautas presas ao papel, margem à esquerda)
export type PaperSpacingId = 'narrow' | 'medium' | 'wide'
export interface Paper {
  /** 'none' = só a margem; o padrão é 'medium' */
  lines?: 'none' | PaperSpacingId
  /** margem vertical vermelha à esquerda (padrão true) */
  margin?: boolean
  /** posição da margem em px do papel (padrão PAPER_MARGIN_X) */
  marginX?: number
  /** cor da folha, '#rrggbb' (ausente = a do tema) */
  color?: string
  /** msps: folha com tamanho (mm); ausente = papel sem fim */
  page?: PaperPage | null
}
// msps: folhas com tamanho (A4, A3… ou personalizado)
export type PageFlow = 'pages' | 'continuous'
export interface PaperPage {
  /** largura e altura da folha em mm (PAGE_MIN_MM..PAGE_MAX_MM) */
  width: number
  height: number
  /** 'pages' = folhas separadas; 'continuous' = uma folha sem fim, quebras tracejadas */
  flow?: PageFlow
}
export type NormalizedPaperPage = Required<PaperPage>
export type NormalizedPaper = Required<Omit<Paper, 'color' | 'page'>> & Pick<Paper, 'color'> & { page?: NormalizedPaperPage }
export const PX_PER_MM: number
export const PAGE_GAP: number
export const PAGE_MIN_MM: number
export const PAGE_MAX_MM: number
export function normalizePage(page: PaperPage | null | undefined): NormalizedPaperPage | null
export function pageCountFor(bounds: Bounds | null, page: NormalizedPaperPage): number
export function pageRect(page: NormalizedPaperPage, index: number): Bounds
export const PAPER_SPACINGS: Record<PaperSpacingId, number>
export const PAPER_SPACING_IDS: PaperSpacingId[]
export const PAPER_MARGIN_X: number
export function paperTheme(theme: Theme, paper: Paper | null | undefined): Theme
export function normalizePaper(paper: Paper | null | undefined): NormalizedPaper | null

// msps: canetas de escrita — traço 'draw' com `props.pen`; sem pen = tinta original
export type PenId = 'ballpoint' | 'pencil'
export const PEN_IDS: PenId[]
export function penInkOptions(pen: PenId, width: number, opts?: { isPen?: boolean; done?: boolean }): Record<string, unknown>
/** opacidade do grafite pela pressão média do traço */
export function pencilAlpha(pts: number[], isPen: boolean): number

// msps: borracha — 'stroke' apaga o traço inteiro (padrão da lib), 'partial' só o pedaço tocado
export type EraserMode = 'stroke' | 'partial'
export type EraserSizeId = 's' | 'm' | 'l'
export const ERASER_MODES: EraserMode[]
/** raio da borracha em px de tela */
export const ERASER_SIZES: Record<EraserSizeId, number>
export const ERASER_SIZE_IDS: EraserSizeId[]
/** ponta-borracha da caneta (buttons & 32) */
/** msps: camada sobre documento */
export function isDocLayer(editor: Editor | null | undefined): boolean
export function isPenEraser(e: { pointerType: string; buttons?: number; button?: number }): boolean

// msps: escrita rápida — de quanto em quanto tempo (ms) o traço em andamento vai para o store
export const LIVE_COMMIT_MS: number
/** msps: miniatura (data URL webp/jpeg) do começo da página; null se vazio ou sem canvas */
export function renderThumbnail(
  editor: Editor,
  opts?: { width?: number; height?: number; theme?: ThemeId | string; quality?: number; maxZoom?: number; minZoom?: number },
): string | null
/** msps: contorno incremental de um traço que cresce; igual a strokeOutline com as mesmas opções */
export function createLiveOutline(options?: Record<string, unknown>): {
  /** mutableFrom: primeiro ponto cru que ainda pode mudar (padrão: o último) */
  outline(pts: number[], mutableFrom?: number): number[]
  stats(): { stable: number; outline: number }
}

// msps: formas prontas (stencils) — shape 'geo' com props.stencil
export type StencilCategoryId = 'basic' | 'flow' | 'data' | 'tech' | 'elec' | 'people' | 'symbols'
export type StencilPart =
  | string
  | { d: string; b?: 1; f?: 1 }
  | { e: [number, number, number, number, number?, number?]; b?: 1; f?: 1 }
  | { r: [number, number, number, number, number?]; b?: 1; f?: 1 }
export interface Stencil {
  id: string
  cat: StencilCategoryId
  label: string
  /** quadro do desenho */
  vw: number
  vh: number
  parts: StencilPart[]
}
export const STENCILS: Record<string, Stencil>
export const STENCIL_IDS: string[]
export const STENCIL_CATEGORIES: { id: StencilCategoryId; label: string }[]
export function stencilOf(id: unknown): Stencil | null
/** tamanho da forma solta com um clique (lado maior = max px, padrão 140) */
export function stencilDefaultSize(id: string, max?: number): { w: number; h: number }
/** SVG de prévia (string) da forma; '' se o id não existe */
export function stencilSvg(id: string, opts?: { size?: number; stroke?: string; strokeWidth?: number; fill?: string }): string
export function stencilPaths(props: { stencil?: string; w?: number; h?: number }): { stroke: Path2D; body: Path2D | null; ink: Path2D | null } | null

export interface Camera { x: number; y: number; z: number }

export interface Styles {
  color: ColorId
  size: SizeId
  dash: DashId
  fill: FillId
  font: FontKey
  /** 0.1–1; shapes drawn under 1 keep it as their own `opacity` prop */
  opacity: number
  /** msps: caneta de escrita do lápis 'draw'; ausente = tinta original */
  pen?: PenId
}

export type ShapeType =
  | 'draw' | 'highlight' | 'geo' | 'arrow' | 'line' | 'text' | 'note' | 'image'

/** A shape record. `props` vary by `type`; records are treated as immutable. */
export interface ShapeRecord {
  id: string
  typeName: 'shape'
  type: ShapeType
  x: number
  y: number
  rot: number
  z: number
  /** msps: fundo de template — desenhado e exportado, mas a seleção e a borracha ignoram */
  locked?: boolean
  props: Record<string, any>
}

/** An image asset record (dataURL source shared by image shapes). */
export interface AssetRecord {
  id: string
  typeName: 'asset'
  src: string
  w: number
  h: number
  /** msps: 'font' = fonte importada guardada na nota (sem w/h; `fontId`, `name`) */
  kind?: 'font'
  fontId?: string
  name?: string
}

export type BoardRecord = ShapeRecord | AssetRecord

/**
 * A diff between two document states. This is the wire format: sync relays,
 * op logs and undo history all speak it.
 */
export interface Diff {
  added: Record<string, BoardRecord>
  removed: Record<string, BoardRecord>
  updated: Record<string, [BoardRecord, BoardRecord]>
}

export type DiffSource = 'user' | 'remote'

/** Serialized document: `{ document: { store: { [id]: record } } }`. */
export interface Snapshot {
  document: { store: Record<string, BoardRecord> }
}

export interface Theme {
  id: ThemeId
  background: string
  colors: Record<ColorId, { stroke: string; fill: string; note: string }>
  noteText: string
  selection: string
  selectionFill: string
  handleFill: string
  scribble: string
  grid: {
    line: { minor: string; major: string }
    dot: { minor: string; major: string }
  }
}

export interface ScribbleStroke {
  points: Array<{ x: number; y: number }>
  opacity?: number
}

export const TOOLS: ToolId[]
export const COLOR_IDS: ColorId[]
export const SIZE_IDS: SizeId[]
export const DASH_IDS: DashId[]
export const FILL_IDS: FillId[]
export const GEO_IDS: GeoId[]
export const GRID_IDS: GridId[]
export const THEMES: Record<ThemeId, Theme>
export const SIZES: Record<SizeId, number>
export const FONT_SIZES: Record<SizeId, number>
export const FONTS: Record<FontId, string>

export function themeOf(id?: string): Theme
export function newId(prefix?: string): string
export function isDiffEmpty(d: Diff | null | undefined): boolean
export function invertDiff(d: Diff): Diff
export function composeDiff(a: Diff, b: Diff): Diff

/**
 * A diff as it travels to a live peer: updates carry only the record they
 * become (`[null, to]`), and a stroke whose points only changed at the end
 * carries only that end (`{ grow, at, pts }`: how many numbers the peer has,
 * how many of them stay, and what follows them).
 */
export interface WireDiff {
  added: Record<string, BoardRecord>
  removed: Record<string, BoardRecord>
  updated: Record<string, [BoardRecord | null, BoardRecord] | { grow: number; at: number; pts: number[] }>
}
export function packDiff(d: Diff): WireDiff
/** Rebuild a packed diff against the receiving store, ready for applyDiff. */
export function unpackDiff(d: WireDiff, store: Store): Diff
/**
 * Stream a store's edits to a live peer as packed diffs: gathered inside a
 * gesture and sent at most every `interval` ms once `busy()` is false, at
 * once outside one. `open` says a gesture is still going; call `flush()`
 * when one ends.
 */
export function streamDiffs(
  store: Store,
  opts: { send: (changes: WireDiff, open: boolean) => void; busy?: () => boolean; source?: 'user' | 'remote' | 'all'; interval?: number }
): { flush(): void; stop(): void }

/** Local (unrotated, origin-relative) bounds of a shape. */
export function localBounds(shape: ShapeRecord): Bounds
/** Axis-aligned page bounds of a shape, rotation included. */
export function pageBounds(shape: ShapeRecord): Bounds
/** Render one shape into a 2d context already transformed to page space. */
export function drawShape(
  ctx: CanvasRenderingContext2D,
  shape: ShapeRecord,
  opts: { theme: Theme; store: Store; zoom?: number; ghost?: boolean; onAssetLoad?: () => void }
): void
/** Point hit-test in page space. */
export function hitShape(shape: ShapeRecord, px: number, py: number, tol: number, store: Store): boolean

/** The ink's stroke options (perfect-freehand's). */
export interface StrokeOptions {
  size?: number
  thinning?: number
  smoothing?: number
  streamline?: number
  easing?: (pressure: number) => number
  simulatePressure?: boolean
  start?: { cap?: boolean; taper?: number | boolean; easing?: (distance: number) => number }
  end?: { cap?: boolean; taper?: number | boolean; easing?: (distance: number) => number }
  last?: boolean
}

/** The ink's settings for a stroke `width` wide (a pen's own pressure, or one simulated from speed). */
export function inkOptions(width: number, opts?: { isPen?: boolean; done?: boolean }): StrokeOptions

/**
 * Turn a raw pointer trail ([x, y, pressure, ...] triplets) into a filled
 * outline polygon ([x, y, ...]) whose width breathes with pressure.
 */
export function strokeOutline(pts: number[], opts?: StrokeOptions): number[]

/**
 * The document store. Every mutation happens inside a transaction; one diff
 * is emitted per outermost transaction. History batches gestures so a whole
 * stroke or drag undoes as one step.
 */
export class Store {
  records: Map<string, BoardRecord>
  undos: Diff[]
  redos: Diff[]

  get(id: string): BoardRecord | undefined
  has(id: string): boolean
  ids(): string[]
  all(): BoardRecord[]
  shapes(): ShapeRecord[]
  asset(id: string): AssetRecord | null
  readonly size: number

  /** Subscribe to changes; returns an unsubscribe function. */
  listen(fn: (diff: Diff, source: DiffSource) => void, opts?: { source?: DiffSource | 'all' }): () => void

  /**
   * Subscribe to undo/redo availability changes (fires when canUndo/canRedo
   * may have changed, including at the end of a gesture batch, which emits no
   * document diff of its own).
   */
  listenHistory(fn: () => void): () => void

  transact(fn: () => void, source?: DiffSource): void
  put(rec: BoardRecord, source?: DiffSource): void
  update(id: string, patch: Partial<BoardRecord> & { props?: Record<string, any> }, source?: DiffSource): void
  remove(ids: string[], source?: DiffSource): void
  /** Apply a diff produced elsewhere (a peer, an op log). */
  applyDiff(diff: Diff, source?: DiffSource): void

  beginBatch(): void
  endBatch(): void
  readonly canUndo: boolean
  readonly canRedo: boolean
  undo(): void
  redo(): void

  getSnapshot(): Snapshot
  loadSnapshot(snap: Snapshot, source?: DiffSource): void
  clear(source?: DiffSource): void
  maxZ(): number
  minZ(): number
}

export interface EditorOptions {
  container: HTMLElement
  store?: Store
  theme?: ThemeId | string
  grid?: GridId
  readonly?: boolean
  camera?: Camera
  styles?: Partial<Styles>
  geoKind?: GeoId
  /** msps: papel de caderno; quando definido, substitui a grade */
  paper?: Paper | null
  /** msps: escrita rápida — traço em andamento fora do store, cache da tela, contorno incremental */
  fastInk?: boolean
  /** msps: canvas desincronizado (menos atraso entre a caneta e a tela, onde o navegador permite) */
  lowLatency?: boolean
  /** msps: com fastInk, estende a ponta com os pontos previstos do navegador (padrão true) */
  predictInk?: boolean
  /** msps: a ferramenta de texto continua ativa depois de digitar; arrastar com ela desenha a caixa do texto */
  stickyText?: boolean
  /**
   * msps: camada sobre documento — fundo transparente, câmera definida pelo hospedeiro
   * (roda/pinça/atalhos não dão zoom) e arrastar com a mão chama `onDocPan` para o hospedeiro rolar.
   */
  docLayer?: boolean
}

export type EditorEvent =
  | 'change' | 'history' | 'camera' | 'tool' | 'styles' | 'selection'
  | 'theme' | 'grid' | 'edit' | 'scribbles' | 'penmode' | 'help' | 'paper' | 'eraser'
  /** msps: mudou o estilo do trecho em edição ou da caixa de texto selecionada (ver textFormatState) */
  | 'textformat'

/**
 * The editor: camera, tools, selection, input and rendering over a Store.
 * Framework-free — attach it to any element.
 */
export class Editor {
  constructor(opts: EditorOptions)

  container: HTMLElement
  canvas: HTMLCanvasElement
  overlay: HTMLCanvasElement
  store: Store
  theme: Theme
  grid: GridId
  /** msps: papel de caderno ativo (null = grade normal) */
  paper: NormalizedPaper | null
  readonly: boolean
  camera: Camera
  styles: Styles
  geoKind: GeoId
  /** msps: forma pronta da ferramenta 'geo'; null = a geo de geoKind */
  stencilKind: string | null
  tool: ToolId
  selection: Set<string>
  penMode: boolean

  on(ev: EditorEvent, fn: (...args: any[]) => void): () => void
  emit(ev: EditorEvent, ...args: any[]): void

  // camera
  viewSize(): { w: number; h: number }
  screenToPage(sx: number, sy: number): { x: number; y: number }
  pageToScreen(px: number, py: number): { x: number; y: number }
  viewportPageBounds(): Bounds
  setCamera(cam: Camera, opts?: { animate?: number }): void
  pan(dxScreen: number, dyScreen: number): void
  zoomAt(sx: number, sy: number, mult: number, opts?: { animate?: number }): void
  contentBounds(): Bounds | null
  fitContent(opts?: { margin?: number; maxZoom?: number; animate?: number; ease?: number }): void
  followBounds(b: Bounds, opts?: { animate?: number; ease?: number }): void

  // tools / styles
  setTool(tool: ToolId): void
  setGeoKind(kind: GeoId): void
  /** The selected geo shapes' shared kind: undefined when none is selected, null when mixed. */
  selectedGeoKind(): GeoId | null | undefined
  /** Re-kind the selected geo shapes in place; the selection stays. */
  setSelectedGeoKind(kind: GeoId): void
  /** msps: forma pronta para a ferramenta 'geo' (id de STENCILS); null volta à geo comum */
  setStencilKind(id: string | null): void
  setTheme(id: ThemeId | string): void
  /** 'none' | 'lines' | 'ruled' | 'dots' | 'crosses' | 'iso' — the backdrop behind the drawing. */
  setGrid(id: GridId): void
  /** msps: liga/ajusta o papel de caderno; null volta para a grade */
  setPaper(paper: Paper | null): void
  /** msps: uma imagem PNG por folha (paper.page); [] sem folha */
  exportPages(opts?: { scale?: number }): Promise<Blob[]>
  /** msps: modo e tamanho da borracha */
  setEraser(opts: { mode?: EraserMode; size?: EraserSizeId }): void
  eraserMode: EraserMode
  eraserSize: EraserSizeId
  /** msps: painel de diagnóstico (quadros/s, tempo do quadro, caneta→quadro) */
  setDiagnostics(on: boolean): void
  readonly diagnostics: boolean
  fastInk: boolean
  lowLatency: boolean
  predictInk: boolean
  /** msps: camada sobre documento (ver EditorOptions.docLayer) */
  readonly docLayer: boolean
  /** msps: camada sobre documento — o arrasto da mão/dedo pede para rolar o documento (px da tela) */
  onDocPan: ((dx: number, dy: number) => void) | null
  setReadonly(ro: boolean): void
  setPenMode(on: boolean): void
  setStyle<K extends keyof Styles>(key: K, value: Styles[K]): void
  currentStyles(): Partial<{ [K in keyof Styles]: Styles[K] | null }>
  /**
   * msps: texto formatado. Editando uma caixa de texto, vale para o trecho selecionado (cursor dentro de uma
   * palavra = a palavra; parado fora dela = o que for digitado em seguida); sem editar, para as caixas de texto
   * selecionadas inteiras. color = ColorId, font = FontKey, size = SizeId, fontSize = px do papel.
   * Editando, setStyle('color' | 'font' | 'size') também vale só para o trecho.
   */
  formatText(cmd: TextFormat, value?: any): void
  textFormatState(): TextFormatState
  /** msps: guarda uma fonte importada na nota (src = data URL) e a registra; devolve a chave ('u:<id>'). */
  addFontAsset(font: { id: string; name: string; src: string }): string
  /** msps: espera as fontes usadas pelo texto (antes de exportar/imprimir). */
  loadTextFonts(): Promise<void>

  // selection
  setSelection(ids: string[]): void
  selectionBounds(): Bounds | null
  deleteSelection(): void
  /** Empty the board in one undoable step (⇧⌘⌫). */
  clearBoard(): void
  selectAll(): void
  duplicateSelection(offset?: number): void
  bringToFront(): void
  sendToBack(): void
  shapesSorted(): ShapeRecord[]
  hitTest(px: number, py: number): ShapeRecord | null

  // laser scribbles (live pointer trails, not part of the document)
  setRemoteScribbles(list: ScribbleStroke[]): void
  getScribbles(): ScribbleStroke[]

  // clipboard / images
  copySelection(): Promise<void>
  pasteFromClipboard(): Promise<void>
  importImageBlobs(blobs: Blob[] | File[], at?: { x: number; y: number }): Promise<void>
  pickImage(): void

  /** Render the drawing to a PNG blob (null when the board is empty). */
  exportImage(opts?: { background?: boolean; scale?: number; margin?: number; ids?: Set<string> | null }): Promise<Blob | null>

  // rendering
  requestRender(): void
  render(): void
  resize(): void
  renderScene(
    ctx: CanvasRenderingContext2D,
    cam: Camera,
    w: number,
    h: number,
    opts?: { dpr?: number; background?: boolean; hideEditing?: boolean }
  ): void
  /** Mirror clean board pixels into an extra canvas (for capture/recording). */
  setCaptureCanvas(canvas: HTMLCanvasElement | null): void
  renderCaptureTick(): void

  destroy(): void
}

export interface BoardUI {
  setHidden(hidden: boolean): void
  /** Live-toggle the board menu's theme / grid switches. */
  setOptions(opts: { themeToggle?: boolean; gridControl?: boolean }): void
  destroy(): void
}

export interface BuildUIOptions {
  hidden?: boolean
  onSave?: (blob: Blob, background: boolean) => void
  /** Show the theme switch in the board menu (default true). */
  themeToggle?: boolean
  /** Show the grid switch in the board menu (default true). */
  gridControl?: boolean
}

/** Build the floating toolbar / style popovers / board menu for an editor. */
export function buildUI(editor: Editor, opts?: BuildUIOptions): BoardUI

/**
 * Append the corner "Quickdraw" mark to a board's container and return it.
 * `createQuickdraw` and the framework bindings call this for you.
 */
export function buildWatermark(editor: Editor): HTMLAnchorElement

export interface QuickdrawInstance {
  editor: Editor
  ui: BoardUI
  destroy(): void
}

export interface CreateQuickdrawOptions extends EditorOptions {
  hideUi?: boolean
  onSave?: (blob: Blob, background: boolean) => void
  themeToggle?: boolean
  gridControl?: boolean
  /**
   * Show the small "Quickdraw" mark in the board's corner (default true).
   * Keeping it is a free way to support the project.
   */
  watermark?: boolean
}

/** One call: editor + toolbar chrome in a container. */
export function createQuickdraw(opts: CreateQuickdrawOptions): QuickdrawInstance

// ---- msps: texto formatado -------------------------------------------------------

export type TextFormat = 'bold' | 'italic' | 'underline' | 'bullet' | 'color' | 'font' | 'size' | 'fontSize' | 'grow' | 'shrink'
export const TEXT_FORMATS: TextFormat[]

export interface TextFormatState {
  /** há texto para formatar: editando, caixa de texto selecionada ou ferramenta Texto */
  active: boolean
  editing: boolean
  bold: boolean
  italic: boolean
  underline: boolean
  bullet: boolean
  /** null = misturado */
  color: ColorId | null
  font: FontKey | null
  /** px do papel; null = misturado */
  fontSize: number | null
}

/** Um trecho do texto formatado (`props.rich` da caixa de texto). Ausente = o valor da caixa. */
export interface RichRun { t: string; b?: true; i?: true; u?: true; c?: ColorId; f?: FontKey; s?: number }
export interface RichParagraph { list?: 'bullet'; runs: RichRun[] }

export interface RichFont { id: FontKey; label: string; family: string; imported?: boolean }
export const RICH_FONTS: RichFont[]
/** Tamanhos de A+ / A−, em px do papel. */
export const FONT_STEPS: number[]
/** As fontes da lib e as importadas já registradas. */
export function fontList(): RichFont[]
export function fontFamily(key?: FontKey): string
/** Registra uma fonte importada (src = data URL ou URL); devolve a chave 'u:<id>'. */
export function registerFont(font: { id: string; name: string; src: string }): string
export function importedFontKey(id: string): string
export function fontAssetId(id: string): string
export function onFontsChange(fn: () => void): () => void
export function richOf(props: Record<string, any>): RichParagraph[]
export function plainOf(paras: RichParagraph[]): string
