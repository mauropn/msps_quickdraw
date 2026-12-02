// msps: formas prontas ("stencils") — biblioteca de símbolos por categoria
// (fluxograma, banco de dados, tecnologia, eletrônica, pessoas, símbolos).
//
// Uma forma pronta é um shape 'geo' com `props.stencil = '<id>'`: herda tudo do
// geo (caixa w×h, cor, espessura, traço, preenchimento, rótulo com dois cliques,
// redimensionar, girar). Leitores sem este arquivo veem um retângulo no lugar.
//
// Cada forma é desenhada num quadro próprio (vw × vh) e esticada para a caixa do
// shape. O traço é aplicado depois de esticar, então a espessura não deforma.
// Partes de uma forma:
//   'M0 0 L10 10'                   caminho só com traço (SVG: M L H V C Q Z, maiúsc./minúsc.)
//   { d, b: 1 }                     corpo: recebe o preenchimento escolhido e o traço
//   { d, f: 1 }                     tinta: cheio com a cor do traço (pontas de seta, LEDs)
//   { e: [cx, cy, rx, ry, a0, a1] } elipse (ângulos em graus, opcionais = volta inteira); aceita b/f
//   { r: [x, y, w, h, raio] }       retângulo (raio opcional); aceita b/f
// Dependency-free ESM (ver palette.js).

const K = 0.5523 // bezier de um quarto de elipse

// ---- ajudantes de desenho (geram caminhos SVG) -----------------------------

const n = (v) => Math.round(v * 100) / 100

// cilindro em pé (banco de dados): corpo fechado + arco da frente do topo (+ faixas)
function cylinder(w, h, ry, bands = []) {
  const rx = w / 2, kx = rx * K, ky = ry * K, top = ry, bot = h - ry
  const body = `M0 ${n(top)} V${n(bot)} C0 ${n(bot + ky)} ${n(rx - kx)} ${n(h)} ${n(rx)} ${n(h)} C${n(rx + kx)} ${n(h)} ${n(w)} ${n(bot + ky)} ${n(w)} ${n(bot)} V${n(top)} C${n(w)} ${n(top - ky)} ${n(rx + kx)} 0 ${n(rx)} 0 C${n(rx - kx)} 0 0 ${n(top - ky)} 0 ${n(top)} Z`
  const arc = (y) => `M0 ${n(y)} C0 ${n(y + ky)} ${n(rx - kx)} ${n(y + ry)} ${n(rx)} ${n(y + ry)} C${n(rx + kx)} ${n(y + ry)} ${n(w)} ${n(y + ky)} ${n(w)} ${n(y)}`
  return [{ d: body, b: 1 }, arc(top), ...bands.map(arc)]
}

// engrenagem: dentes trapezoidais em volta de (cx, cy)
function gear(cx, cy, ro, ri, teeth) {
  const step = (Math.PI * 2) / teeth
  let d = ''
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2
    const pts = [
      [ri, a - step * 0.3], [ro, a - step * 0.18], [ro, a + step * 0.18], [ri, a + step * 0.3],
    ]
    for (const [r, t] of pts) d += `${d ? 'L' : 'M'}${n(cx + Math.cos(t) * r)} ${n(cy + Math.sin(t) * r)} `
  }
  return d + 'Z'
}

// contorno da nuvem em caixa w×h (mesma curva da geo 'cloud')
const cloudPath = (w, h) =>
  `M${n(0.15 * w)} ${n(0.62 * h)} C${n(0.02 * w)} ${n(0.6 * h)} ${n(0.02 * w)} ${n(0.38 * h)} ${n(0.16 * w)} ${n(0.35 * h)} ` +
  `C${n(0.16 * w)} ${n(0.15 * h)} ${n(0.36 * w)} ${n(0.1 * h)} ${n(0.46 * w)} ${n(0.2 * h)} ` +
  `C${n(0.54 * w)} ${n(0.1 * h)} ${n(0.74 * w)} ${n(0.1 * h)} ${n(0.82 * w)} ${n(0.32 * h)} ` +
  `C${n(0.98 * w)} ${n(0.32 * h)} ${n(0.98 * w)} ${n(0.58 * h)} ${n(0.84 * w)} ${n(0.6 * h)} ` +
  `C${n(0.82 * w)} ${n(0.74 * h)} ${n(0.66 * w)} ${n(0.8 * h)} ${n(0.55 * w)} ${n(0.75 * h)} ` +
  `C${n(0.44 * w)} ${n(0.7 * h)} ${n(0.28 * w)} ${n(0.78 * h)} ${n(0.24 * w)} ${n(0.68 * h)} ` +
  `C${n(0.22 * w)} ${n(0.65 * h)} ${n(0.18 * w)} ${n(0.62 * h)} ${n(0.15 * w)} ${n(0.62 * h)} Z`

// ---- categorias e catálogo -------------------------------------------------

export const STENCIL_CATEGORIES = [
  { id: 'basic', label: 'Básicas' },
  { id: 'flow', label: 'Fluxograma' },
  { id: 'data', label: 'Banco de dados' },
  { id: 'tech', label: 'Tecnologia' },
  { id: 'elec', label: 'Eletrônica' },
  { id: 'people', label: 'Pessoas' },
  { id: 'symbols', label: 'Símbolos' },
]

const S = (id, cat, label, vw, vh, parts, extra = {}) => ({ id, cat, label, vw, vh, parts, ...extra })

const LIST = [
  // ---- básicas (além de linha, seta e das geo da lib) ----
  S('square', 'basic', 'Quadrado', 100, 100, [{ r: [0, 0, 100, 100], b: 1 }]),
  S('circle', 'basic', 'Círculo', 100, 100, [{ e: [50, 50, 50, 50], b: 1 }]),
  S('rounded-rect', 'basic', 'Retângulo arredondado', 120, 70, [{ r: [0, 0, 120, 70, 14], b: 1 }]),
  S('parallelogram', 'basic', 'Paralelogramo', 120, 60, [{ d: 'M24 0 H120 L96 60 H0 Z', b: 1 }]),
  S('trapezoid', 'basic', 'Trapézio', 120, 70, [{ d: 'M24 0 H96 L120 70 H0 Z', b: 1 }]),
  S('pentagon', 'basic', 'Pentágono', 100, 95, [{ d: 'M50 0 L100 36 L81 95 H19 L0 36 Z', b: 1 }]),
  S('octagon', 'basic', 'Octógono', 100, 100, [{ d: 'M30 0 H70 L100 30 V70 L70 100 H30 L0 70 V30 Z', b: 1 }]),
  S('cross', 'basic', 'Cruz', 100, 100, [{ d: 'M35 0 H65 V35 H100 V65 H65 V100 H35 V65 H0 V35 H35 Z', b: 1 }]),
  S('heart', 'basic', 'Coração', 100, 90, [{ d: 'M50 90 C20 70 0 50 0 28 C0 12 12 0 27 0 C38 0 46 6 50 16 C54 6 62 0 73 0 C88 0 100 12 100 28 C100 50 80 70 50 90 Z', b: 1 }]),
  S('block-arrow', 'basic', 'Seta larga', 100, 80, [{ d: 'M0 25 H60 V5 L100 40 L60 75 V55 H0 Z', b: 1 }]),
  S('double-arrow', 'basic', 'Seta dupla', 100, 80, [{ d: 'M0 40 L25 10 V28 H75 V10 L100 40 L75 70 V52 H25 V70 Z', b: 1 }]),
  S('speech', 'basic', 'Balão de fala', 100, 80, [{ d: 'M10 0 H90 C96 0 100 4 100 10 V50 C100 56 96 60 90 60 H42 L20 80 L26 60 H10 C4 60 0 56 0 50 V10 C0 4 4 0 10 0 Z', b: 1 }]),
  S('thought', 'basic', 'Balão de pensamento', 100, 90, [{ d: cloudPath(100, 80), b: 1 }, { e: [22, 76, 6, 5] }, { e: [10, 86, 4, 3.5] }]),

  // ---- fluxograma ----
  S('terminal', 'flow', 'Início / fim', 120, 60, [{ d: 'M30 0 H90 C106.57 0 120 13.43 120 30 C120 46.57 106.57 60 90 60 H30 C13.43 60 0 46.57 0 30 C0 13.43 13.43 0 30 0 Z', b: 1 }]),
  S('process', 'flow', 'Processo', 120, 60, [{ r: [0, 0, 120, 60], b: 1 }]),
  S('decision', 'flow', 'Decisão', 120, 80, [{ d: 'M60 0 L120 40 L60 80 L0 40 Z', b: 1 }]),
  S('io', 'flow', 'Entrada / saída', 120, 60, [{ d: 'M24 0 H120 L96 60 H0 Z', b: 1 }]),
  S('document', 'flow', 'Documento', 120, 68, [{ d: 'M0 0 H120 V52 C100 40 80 42 60 54 C40 66 20 68 0 56 Z', b: 1 }]),
  S('documents', 'flow', 'Vários documentos', 130, 78, [
    'M10 10 V5 H125 V55 H120', 'M5 5 V0 H130 V50 H125',
    { d: 'M0 10 H120 V62 C100 50 80 52 60 64 C40 76 20 78 0 66 Z', b: 1 },
  ]),
  S('predefined', 'flow', 'Processo predefinido', 120, 60, [{ r: [0, 0, 120, 60], b: 1 }, 'M12 0 V60 M108 0 V60']),
  S('manual-input', 'flow', 'Entrada manual', 120, 60, [{ d: 'M0 20 L120 0 V60 H0 Z', b: 1 }]),
  S('manual-op', 'flow', 'Operação manual', 120, 60, [{ d: 'M0 0 H120 L100 60 H20 Z', b: 1 }]),
  S('preparation', 'flow', 'Preparação', 120, 60, [{ d: 'M20 0 H100 L120 30 L100 60 H20 L0 30 Z', b: 1 }]),
  S('delay', 'flow', 'Atraso', 100, 60, [{ d: 'M0 0 H70 C86.57 0 100 13.43 100 30 C100 46.57 86.57 60 70 60 H0 Z', b: 1 }]),
  S('display', 'flow', 'Exibição', 120, 60, [{ d: 'M20 0 H95 C109 0 120 13.43 120 30 C120 46.57 109 60 95 60 H20 L0 30 Z', b: 1 }]),
  S('stored-data', 'flow', 'Dado armazenado', 120, 60, [{ d: 'M20 0 H120 C109 0 100 13.43 100 30 C100 46.57 109 60 120 60 H20 C9 60 0 46.57 0 30 C0 13.43 9 0 20 0 Z', b: 1 }]),
  S('connector', 'flow', 'Conector', 60, 60, [{ e: [30, 30, 30, 30], b: 1 }]),
  S('offpage', 'flow', 'Conector de página', 60, 70, [{ d: 'M0 0 H60 V50 L30 70 L0 50 Z', b: 1 }]),
  S('annotation', 'flow', 'Comentário', 60, 70, ['M24 0 H0 V70 H24']),

  // ---- banco de dados ----
  S('database', 'data', 'Banco de dados', 80, 100, cylinder(80, 100, 12)),
  S('warehouse', 'data', 'Banco em camadas', 80, 100, cylinder(80, 100, 12, [40, 64])),
  S('databases', 'data', 'Vários bancos', 110, 100, [
    'M30 10 C30 4.48 47.91 0 70 0 C92.09 0 110 4.48 110 10 V80 C110 84 104 87 96 88',
    ...cylinder(80, 88, 11).map((part) => shiftPart(part, 0, 12)),
  ]),
  S('queue', 'data', 'Fila', 120, 60, [
    { d: 'M12 0 H108 C114.63 0 120 13.43 120 30 C120 46.57 114.63 60 108 60 H12 C5.37 60 0 46.57 0 30 C0 13.43 5.37 0 12 0 Z', b: 1 },
    'M108 0 C101.37 0 96 13.43 96 30 C96 46.57 101.37 60 108 60',
  ]),
  S('table', 'data', 'Tabela', 120, 80, [{ r: [0, 0, 120, 80], b: 1 }, 'M0 20 H120 M0 40 H120 M0 60 H120 M40 0 V80 M80 0 V80']),
  S('entity', 'data', 'Entidade', 100, 90, [{ r: [0, 0, 100, 90, 4], b: 1 }, 'M0 22 H100 M10 40 H70 M10 56 H80 M10 72 H60']),
  S('disk', 'data', 'Disco', 100, 60, [{ r: [0, 0, 100, 60, 8], b: 1 }, { e: [78, 30, 8, 8] }, 'M12 22 H50 M12 38 H50']),
  S('file', 'data', 'Arquivo', 80, 100, [{ d: 'M0 0 H58 L80 22 V100 H0 Z', b: 1 }, 'M58 0 V22 H80']),
  S('folder', 'data', 'Pasta', 100, 80, [{ d: 'M0 8 C0 4 3 0 8 0 H34 L44 12 H92 C96 12 100 15 100 20 V72 C100 76 96 80 92 80 H8 C4 80 0 76 0 72 Z', b: 1 }, 'M0 24 H100']),
  S('key', 'data', 'Chave', 100, 50, [{ e: [20, 25, 16, 16], b: 1 }, 'M36 25 H98 M86 25 V38 M72 25 V35']),
  S('braces', 'data', 'Dados (JSON)', 100, 60, [
    'M30 0 C20 0 20 5 20 15 V22 C20 28 15 30 10 30 C15 30 20 32 20 38 V45 C20 55 20 60 30 60',
    'M70 0 C80 0 80 5 80 15 V22 C80 28 85 30 90 30 C85 30 80 32 80 38 V45 C80 55 80 60 70 60',
  ]),

  // ---- tecnologia ----
  S('server', 'tech', 'Servidor', 80, 100, [
    { r: [0, 0, 80, 30, 4], b: 1 }, { r: [0, 35, 80, 30, 4], b: 1 }, { r: [0, 70, 80, 30, 4], b: 1 },
    'M10 15 H40 M10 50 H40 M10 85 H40',
    { e: [66, 15, 4, 4], f: 1 }, { e: [66, 50, 4, 4], f: 1 }, { e: [66, 85, 4, 4], f: 1 },
  ]),
  S('computer', 'tech', 'Computador', 100, 90, [{ r: [0, 0, 100, 64, 5], b: 1 }, 'M50 64 V84 M28 88 H72']),
  S('laptop', 'tech', 'Notebook', 100, 66, [{ r: [12, 0, 76, 52, 4], b: 1 }, { d: 'M4 56 H96 L100 66 H0 Z', b: 1 }]),
  S('phone', 'tech', 'Celular', 50, 90, [{ r: [0, 0, 50, 90, 8], b: 1 }, 'M19 8 H31', { e: [25, 80, 3, 3], f: 1 }]),
  S('tablet', 'tech', 'Tablet', 80, 100, [{ r: [0, 0, 80, 100, 8], b: 1 }, { e: [40, 92, 3, 3], f: 1 }]),
  S('cloud-service', 'tech', 'Nuvem', 120, 80, [{ d: cloudPath(120, 90), b: 1 }]),
  S('router', 'tech', 'Roteador', 100, 70, [
    { r: [0, 40, 100, 30, 5], b: 1 }, 'M20 40 L12 4 M80 40 L88 4',
    { e: [20, 55, 3, 3], f: 1 }, { e: [33, 55, 3, 3], f: 1 }, { e: [46, 55, 3, 3], f: 1 },
  ]),
  S('network-switch', 'tech', 'Switch', 120, 36, [
    { r: [0, 0, 120, 36, 4], b: 1 },
    { r: [10, 14, 10, 10] }, { r: [28, 14, 10, 10] }, { r: [46, 14, 10, 10] },
    { r: [64, 14, 10, 10] }, { r: [82, 14, 10, 10] }, { r: [100, 14, 10, 10] },
  ]),
  S('firewall', 'tech', 'Firewall', 100, 70, [
    { r: [0, 0, 100, 70], b: 1 },
    'M0 23 H100 M0 47 H100 M33 0 V23 M66 0 V23 M17 23 V47 M50 23 V47 M83 23 V47 M33 47 V70 M66 47 V70',
  ]),
  S('globe', 'tech', 'Internet', 100, 100, [
    { e: [50, 50, 50, 50], b: 1 }, { e: [50, 50, 22, 50] }, 'M0 50 H100 M6.7 25 H93.3 M6.7 75 H93.3',
  ]),
  S('printer', 'tech', 'Impressora', 100, 80, [
    'M20 25 V0 H80 V25', { r: [0, 25, 100, 35, 5], b: 1 }, { d: 'M20 48 H80 V80 H20 Z', b: 1 }, { e: [87, 36, 3, 3], f: 1 },
  ]),
  S('chip', 'tech', 'Processador', 100, 100, [
    { r: [20, 20, 60, 60, 4], b: 1 }, { r: [36, 36, 28, 28] },
    'M35 0 V20 M50 0 V20 M65 0 V20 M35 80 V100 M50 80 V100 M65 80 V100',
    'M0 35 H20 M0 50 H20 M0 65 H20 M80 35 H100 M80 50 H100 M80 65 H100',
  ]),
  S('gear', 'tech', 'Engrenagem', 100, 100, [{ d: gear(50, 50, 50, 38, 9), b: 1 }, { e: [50, 50, 15, 15] }]),
  S('lock', 'tech', 'Cadeado', 100, 100, [
    'M25 45 V30 C25 12 37 2 50 2 C63 2 75 12 75 30 V45', { r: [10, 45, 80, 55, 6], b: 1 },
    { e: [50, 66, 6, 6], f: 1 }, 'M50 72 V86',
  ]),
  S('email', 'tech', 'E-mail', 100, 70, [{ r: [0, 0, 100, 70, 4], b: 1 }, 'M2 4 L50 40 L98 4']),
  S('wifi', 'tech', 'Wi-Fi', 100, 84, [
    { e: [50, 80, 46, 46, 225, 315] }, { e: [50, 80, 30, 30, 225, 315] }, { e: [50, 80, 14, 14, 225, 315] }, { e: [50, 80, 4, 4], f: 1 },
  ]),
  S('code', 'tech', 'Código', 100, 80, ['M35 15 L10 40 L35 65 M65 15 L90 40 L65 65 M57 5 L43 75']),
  S('terminal-window', 'tech', 'Terminal', 100, 70, [{ r: [0, 0, 100, 70, 5], b: 1 }, 'M14 22 L28 34 L14 46 M36 48 H56']),
  S('browser', 'tech', 'Navegador', 120, 80, [
    { r: [0, 0, 120, 80, 5], b: 1 }, 'M0 18 H120',
    { e: [10, 9, 3, 3], f: 1 }, { e: [20, 9, 3, 3], f: 1 }, { e: [30, 9, 3, 3], f: 1 },
  ]),

  // ---- eletrônica ----
  S('resistor', 'elec', 'Resistor', 100, 30, ['M0 15 H22 L26 5 L34 25 L42 5 L50 25 L58 5 L66 25 L74 5 L78 15 H100']),
  S('resistor-iec', 'elec', 'Resistor (caixa)', 100, 30, ['M0 15 H25 M75 15 H100', { r: [25, 5, 50, 20], b: 1 }]),
  S('potentiometer', 'elec', 'Potenciômetro', 100, 50, [
    'M0 35 H22 L26 25 L34 45 L42 25 L50 45 L58 25 L66 45 L74 25 L78 35 H100', 'M50 0 V14', { d: 'M50 22 L45 12 H55 Z', f: 1 },
  ]),
  S('capacitor', 'elec', 'Capacitor', 100, 50, ['M0 25 H44 M56 25 H100 M44 5 V45 M56 5 V45']),
  S('capacitor-pol', 'elec', 'Capacitor eletrolítico', 100, 50, ['M0 25 H44 M44 5 V45 M60 25 H100 M64 5 C56 15 56 35 64 45 M28 9 H36 M32 5 V13']),
  S('inductor', 'elec', 'Indutor', 100, 30, [
    'M0 22 H20 M80 22 H100',
    { e: [27.5, 22, 7.5, 7.5, 180, 360] }, { e: [42.5, 22, 7.5, 7.5, 180, 360] },
    { e: [57.5, 22, 7.5, 7.5, 180, 360] }, { e: [72.5, 22, 7.5, 7.5, 180, 360] },
  ]),
  S('diode', 'elec', 'Diodo', 100, 40, ['M0 20 H35 M65 20 H100 M65 4 V36', { d: 'M35 4 L65 20 L35 36 Z', b: 1 }]),
  S('led', 'elec', 'LED', 100, 56, [
    'M0 38 H35 M65 38 H100 M65 22 V54', { d: 'M35 22 L65 38 L35 54 Z', b: 1 },
    'M48 18 L58 6 M54 6 H58 V10 M60 22 L70 10 M66 10 H70 V14',
  ]),
  S('npn', 'elec', 'Transistor NPN', 80, 100, [
    { e: [45, 50, 32, 32] }, 'M0 50 H30 M30 28 V72 M30 40 L60 18 V0 M30 60 L60 82 V100',
    { d: 'M55 78.3 L43.4 75.4 L48.8 68.2 Z', f: 1 },
  ]),
  S('pnp', 'elec', 'Transistor PNP', 80, 100, [
    { e: [45, 50, 32, 32] }, 'M0 50 H30 M30 28 V72 M30 40 L60 18 V0 M30 60 L60 82 V100',
    { d: 'M34 63 L41.6 73.2 L46.4 66.8 Z', f: 1 },
  ]),
  S('battery', 'elec', 'Bateria', 100, 50, ['M0 25 H40 M40 8 V42 M50 16 V34 M60 8 V42 M70 16 V34 M70 25 H100 M26 8 H34 M30 4 V12']),
  S('dc-source', 'elec', 'Fonte CC', 100, 50, ['M0 25 H44 M44 8 V42 M56 16 V34 M56 25 H100']),
  S('ac-source', 'elec', 'Fonte CA', 100, 60, [
    { e: [50, 30, 22, 22], b: 1 }, 'M0 30 H28 M72 30 H100 M38 30 C42 20 46 20 50 30 C54 40 58 40 62 30',
  ]),
  S('ground', 'elec', 'Terra', 60, 50, ['M30 0 V20 M5 20 H55 M15 32 H45 M25 44 H35']),
  S('switch', 'elec', 'Interruptor', 100, 40, ['M0 30 H30 M70 30 H100 M30 30 L66 8', { e: [30, 30, 3, 3], f: 1 }, { e: [70, 30, 3, 3], f: 1 }]),
  S('push-button', 'elec', 'Botão', 100, 44, ['M0 36 H30 M70 36 H100 M26 22 H74 M50 22 V6 M40 6 H60', { e: [30, 36, 3, 3], f: 1 }, { e: [70, 36, 3, 3], f: 1 }]),
  S('lamp', 'elec', 'Lâmpada', 100, 60, [{ e: [50, 30, 22, 22], b: 1 }, 'M0 30 H28 M72 30 H100 M34.4 14.4 L65.6 45.6 M65.6 14.4 L34.4 45.6']),
  S('fuse', 'elec', 'Fusível', 100, 40, [{ r: [25, 8, 50, 24], b: 1 }, 'M0 20 H100']),
  S('motor', 'elec', 'Motor', 100, 70, [{ e: [50, 35, 25, 25], b: 1 }, 'M0 35 H25 M75 35 H100 M40 46 V24 L50 38 L60 24 V46']),
  S('voltmeter', 'elec', 'Voltímetro', 100, 70, [{ e: [50, 35, 25, 25], b: 1 }, 'M0 35 H25 M75 35 H100 M41 25 L50 46 L59 25']),
  S('ammeter', 'elec', 'Amperímetro', 100, 70, [{ e: [50, 35, 25, 25], b: 1 }, 'M0 35 H25 M75 35 H100 M41 46 L50 24 L59 46 M44.5 38 H55.5']),
  S('speaker', 'elec', 'Alto-falante', 84, 80, [
    { d: 'M6 28 H26 L50 6 V74 L26 52 H6 Z', b: 1 }, 'M26 28 V52',
    { e: [52, 40, 14, 20, -45, 45] }, { e: [52, 40, 28, 34, -45, 45] },
  ]),
  S('antenna', 'elec', 'Antena', 60, 90, ['M30 30 V90 M30 30 L4 0 M30 30 L56 0 M4 0 H56']),
  S('opamp', 'elec', 'Amplificador operacional', 100, 80, [
    { d: 'M20 0 L90 40 L20 80 Z', b: 1 }, 'M0 20 H20 M0 60 H20 M90 40 H100 M26 20 H36 M26 60 H36 M31 55 V65',
  ]),
  S('and', 'elec', 'Porta AND', 100, 60, [{ d: 'M20 0 H50 C70 0 80 15 80 30 C80 45 70 60 50 60 H20 Z', b: 1 }, 'M0 15 H20 M0 45 H20 M80 30 H100']),
  S('nand', 'elec', 'Porta NAND', 100, 60, [
    { d: 'M15 0 H45 C65 0 75 15 75 30 C75 45 65 60 45 60 H15 Z', b: 1 }, { e: [80, 30, 5, 5] }, 'M0 15 H15 M0 45 H15 M85 30 H100',
  ]),
  S('or', 'elec', 'Porta OR', 100, 60, [
    { d: 'M15 0 C40 0 65 8 82 30 C65 52 40 60 15 60 C25 45 25 15 15 0 Z', b: 1 }, 'M0 15 H22 M0 45 H22 M82 30 H100',
  ]),
  S('xor', 'elec', 'Porta XOR', 100, 60, [
    { d: 'M18 0 C43 0 66 8 82 30 C66 52 43 60 18 60 C28 45 28 15 18 0 Z', b: 1 }, 'M8 0 C18 15 18 45 8 60', 'M0 15 H14 M0 45 H14 M82 30 H100',
  ]),
  S('not', 'elec', 'Porta NOT', 100, 60, [{ d: 'M20 5 L72 30 L20 55 Z', b: 1 }, { e: [77, 30, 5, 5] }, 'M0 30 H20 M82 30 H100']),
  S('ic', 'elec', 'Circuito integrado', 100, 70, [
    { r: [15, 0, 70, 70, 3], b: 1 }, { e: [50, 0, 7, 7, 0, 180] },
    'M0 12 H15 M0 27 H15 M0 43 H15 M0 58 H15 M85 12 H100 M85 27 H100 M85 43 H100 M85 58 H100',
  ]),

  // ---- pessoas ----
  S('stick', 'people', 'Boneco', 60, 100, [{ e: [30, 13, 12, 12], b: 1 }, 'M30 25 V62 M8 40 H52 M30 62 L12 96 M30 62 L48 96']),
  S('stick-wave', 'people', 'Boneco acenando', 60, 100, [{ e: [26, 13, 12, 12], b: 1 }, 'M26 25 V62 M26 38 L6 52 M26 38 L44 33 L50 12 M26 62 L10 96 M26 62 L42 96']),
  S('stick-arms-up', 'people', 'Boneco comemorando', 60, 100, [{ e: [30, 22, 12, 12], b: 1 }, 'M30 34 V66 M30 44 L4 14 M30 44 L56 14 M30 66 L12 98 M30 66 L48 98']),
  S('user', 'people', 'Usuário', 100, 100, [{ e: [50, 28, 22, 22], b: 1 }, { d: 'M8 100 C8 74 27 60 50 60 C73 60 92 74 92 100 Z', b: 1 }]),
  S('group', 'people', 'Grupo', 100, 80, [
    { e: [18, 26, 10, 10] }, 'M0 76 C0 58 6 48 18 48 C24 48 28 50 31 54',
    { e: [82, 26, 10, 10] }, 'M100 76 C100 58 94 48 82 48 C76 48 72 50 69 54',
    { e: [50, 18, 13, 13], b: 1 }, { d: 'M26 80 C26 56 36 42 50 42 C64 42 74 56 74 80 Z', b: 1 },
  ]),
  S('happy', 'people', 'Rosto feliz', 100, 100, [
    { e: [50, 50, 48, 48], b: 1 }, { e: [34, 38, 5, 5], f: 1 }, { e: [66, 38, 5, 5], f: 1 }, 'M28 60 C36 76 64 76 72 60',
  ]),
  S('sad', 'people', 'Rosto triste', 100, 100, [
    { e: [50, 50, 48, 48], b: 1 }, { e: [34, 38, 5, 5], f: 1 }, { e: [66, 38, 5, 5], f: 1 }, 'M30 74 C38 60 62 60 70 74',
  ]),
  S('neutral', 'people', 'Rosto neutro', 100, 100, [
    { e: [50, 50, 48, 48], b: 1 }, { e: [34, 38, 5, 5], f: 1 }, { e: [66, 38, 5, 5], f: 1 }, 'M32 68 H68',
  ]),

  // ---- símbolos ----
  S('check', 'symbols', 'Certo', 100, 80, ['M5 40 L35 70 L95 10']),
  S('x-mark', 'symbols', 'Errado', 100, 100, ['M10 10 L90 90 M90 10 L10 90']),
  S('warning', 'symbols', 'Atenção', 100, 90, [{ d: 'M50 4 L96 86 H4 Z', b: 1 }, 'M50 32 V58', { e: [50, 72, 3.5, 3.5], f: 1 }]),
  S('info', 'symbols', 'Informação', 100, 100, [{ e: [50, 50, 46, 46], b: 1 }, 'M50 44 V76', { e: [50, 28, 4, 4], f: 1 }]),
  S('question', 'symbols', 'Dúvida', 100, 100, [
    { e: [50, 50, 46, 46], b: 1 }, 'M37 38 C37 22 63 22 63 38 C63 50 50 50 50 62', { e: [50, 76, 4, 4], f: 1 },
  ]),
  S('idea', 'symbols', 'Ideia', 70, 100, [
    { d: 'M35 0 C16 0 2 14 2 32 C2 46 10 54 18 62 C22 66 22 70 22 74 H48 C48 70 48 66 52 62 C60 54 68 46 68 32 C68 14 54 0 35 0 Z', b: 1 },
    'M24 84 H46 M28 94 H42',
  ]),
  S('clock', 'symbols', 'Relógio', 100, 100, [{ e: [50, 50, 46, 46], b: 1 }, 'M50 22 V50 L68 62']),
  S('calendar', 'symbols', 'Calendário', 100, 95, [{ r: [0, 10, 100, 85, 6], b: 1 }, 'M0 32 H100 M26 0 V20 M74 0 V20']),
  S('pin', 'symbols', 'Localização', 80, 100, [
    { d: 'M40 100 C40 100 0 58 0 38 C0 16 18 0 40 0 C62 0 80 16 80 38 C80 58 40 100 40 100 Z', b: 1 }, { e: [40, 38, 14, 14] },
  ]),
  S('bolt', 'symbols', 'Raio', 100, 100, [{ d: 'M60 0 L10 60 H45 L35 100 L90 36 H54 Z', b: 1 }]),
  S('flag', 'symbols', 'Bandeira', 80, 100, ['M10 100 V0', { d: 'M10 6 C30 -4 50 16 80 6 V50 C50 60 30 40 10 50 Z', b: 1 }]),
  S('target', 'symbols', 'Alvo', 100, 100, [
    { e: [50, 50, 48, 48], b: 1 }, { e: [50, 50, 32, 32] }, { e: [50, 50, 16, 16] }, { e: [50, 50, 4, 4], f: 1 },
  ]),
  S('home', 'symbols', 'Casa', 100, 95, [{ d: 'M10 45 L50 8 L90 45 V95 H10 Z', b: 1 }, { r: [40, 62, 20, 33] }]),
  S('star5', 'symbols', 'Favorito', 100, 95, [{ d: 'M50 0 L62 35 H99 L69 57 L80 93 L50 71 L20 93 L31 57 L1 35 H38 Z', b: 1 }]),
]

// desloca uma parte (usado para compor formas a partir de outras)
function shiftPart(part, dx, dy) {
  const moveD = (d) => {
    let i = 0
    let cmd = ''
    return d.replace(/[MmLlHhVvCcQqZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g, (tok) => {
      if (/[A-Za-z]/.test(tok)) { cmd = tok; i = 0; return tok }
      const v = parseFloat(tok)
      if (cmd !== cmd.toUpperCase()) return tok // relativo: não desloca
      const isX = cmd === 'H' ? true : cmd === 'V' ? false : i % 2 === 0
      i++
      return String(n(v + (isX ? dx : dy)))
    })
  }
  if (typeof part === 'string') return moveD(part)
  if (part.d) return { ...part, d: moveD(part.d) }
  if (part.e) return { ...part, e: [part.e[0] + dx, part.e[1] + dy, ...part.e.slice(2)] }
  if (part.r) return { ...part, r: [part.r[0] + dx, part.r[1] + dy, ...part.r.slice(2)] }
  return part
}

export const STENCILS = Object.fromEntries(LIST.map((s) => [s.id, s]))
export const STENCIL_IDS = LIST.map((s) => s.id)

export const stencilOf = (id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(STENCILS, id) ? STENCILS[id] : null)

/** Tamanho da forma solta com um clique: lado maior com `max` px, na proporção do desenho. */
export function stencilDefaultSize(id, max = 140) {
  const s = stencilOf(id)
  if (!s) return { w: 160, h: 160 }
  const k = max / Math.max(s.vw, s.vh)
  return { w: Math.round(s.vw * k), h: Math.round(s.vh * k) }
}

// ---- caminho SVG → Path2D (esticado) --------------------------------------

const TOKENS = /[MmLlHhVvCcQqZz]|-?\d*\.?\d+(?:e[-+]?\d+)?/g

// Desenha o caminho SVG em `path` (Path2D ou contexto), esticado por sx/sy.
export function traceSvgPath(path, d, sx = 1, sy = 1) {
  const toks = d.match(TOKENS) || []
  let i = 0
  let cmd = 'M'
  let x = 0, y = 0, x0 = 0, y0 = 0
  const num = () => parseFloat(toks[i++])
  const more = () => i < toks.length && !/[A-Za-z]/.test(toks[i])
  while (i < toks.length) {
    if (/[A-Za-z]/.test(toks[i])) cmd = toks[i++]
    const rel = cmd === cmd.toLowerCase()
    const ox = rel ? x : 0, oy = rel ? y : 0
    switch (cmd.toUpperCase()) {
      case 'M': {
        x = ox + num(); y = oy + num(); x0 = x; y0 = y
        path.moveTo(x * sx, y * sy)
        cmd = rel ? 'l' : 'L' // pares seguintes do M são L
        break
      }
      case 'L': x = ox + num(); y = oy + num(); path.lineTo(x * sx, y * sy); break
      case 'H': x = ox + num(); path.lineTo(x * sx, y * sy); break
      case 'V': y = oy + num(); path.lineTo(x * sx, y * sy); break
      case 'C': {
        const x1 = ox + num(), y1 = oy + num(), x2 = ox + num(), y2 = oy + num()
        x = ox + num(); y = oy + num()
        path.bezierCurveTo(x1 * sx, y1 * sy, x2 * sx, y2 * sy, x * sx, y * sy)
        break
      }
      case 'Q': {
        const x1 = ox + num(), y1 = oy + num()
        x = ox + num(); y = oy + num()
        path.quadraticCurveTo(x1 * sx, y1 * sy, x * sx, y * sy)
        break
      }
      case 'Z': path.closePath(); x = x0; y = y0; break
      default: i++ // comando desconhecido: pula
    }
    if (cmd.toUpperCase() === 'Z' && more()) cmd = 'L'
  }
}

function traceEllipse(path, [cx, cy, rx, ry, a0, a1], sx, sy) {
  const full = a0 === undefined
  const s = full ? 0 : (a0 * Math.PI) / 180
  const e = full ? Math.PI * 2 : (a1 * Math.PI) / 180
  const X = cx * sx, Y = cy * sy, RX = Math.max(0.5, rx * sx), RY = Math.max(0.5, ry * sy)
  path.moveTo(X + Math.cos(s) * RX, Y + Math.sin(s) * RY)
  path.ellipse(X, Y, RX, RY, 0, s, e)
  if (full) path.closePath()
}

function traceRect(path, [x, y, w, h, r = 0], sx, sy) {
  const X = x * sx, Y = y * sy, W = w * sx, H = h * sy
  const R = Math.min(r * Math.min(sx, sy), W / 2, H / 2)
  if (R <= 0) {
    path.moveTo(X, Y); path.lineTo(X + W, Y); path.lineTo(X + W, Y + H); path.lineTo(X, Y + H); path.closePath()
    return
  }
  path.moveTo(X + R, Y)
  path.lineTo(X + W - R, Y); path.quadraticCurveTo(X + W, Y, X + W, Y + R)
  path.lineTo(X + W, Y + H - R); path.quadraticCurveTo(X + W, Y + H, X + W - R, Y + H)
  path.lineTo(X + R, Y + H); path.quadraticCurveTo(X, Y + H, X, Y + H - R)
  path.lineTo(X, Y + R); path.quadraticCurveTo(X, Y, X + R, Y)
  path.closePath()
}

function tracePart(path, part, sx, sy) {
  if (typeof part === 'string') return traceSvgPath(path, part, sx, sy)
  if (part.d) return traceSvgPath(path, part.d, sx, sy)
  if (part.e) return traceEllipse(path, part.e, sx, sy)
  if (part.r) return traceRect(path, part.r, sx, sy)
}

const pathCache = new WeakMap() // props -> { stroke, body, ink }

/**
 * Caminhos da forma pronta na caixa w×h do shape (espaço local):
 * `stroke` (tudo que leva traço), `body` (recebe o preenchimento) e `ink` (cheio com a cor do traço).
 * null se o id não existe neste catálogo.
 */
export function stencilPaths(props) {
  const hit = pathCache.get(props)
  if (hit) return hit
  const s = stencilOf(props.stencil)
  if (!s) return null
  const sx = (props.w || 1) / s.vw
  const sy = (props.h || 1) / s.vh
  const stroke = new Path2D()
  const body = new Path2D()
  const ink = new Path2D()
  let hasBody = false, hasInk = false
  for (const part of s.parts) {
    tracePart(stroke, part, sx, sy)
    if (typeof part === 'object' && part.b) { tracePart(body, part, sx, sy); hasBody = true }
    if (typeof part === 'object' && part.f) { tracePart(ink, part, sx, sy); hasInk = true }
  }
  const out = { stroke, body: hasBody ? body : null, ink: hasInk ? ink : null }
  pathCache.set(props, out)
  return out
}

// ---- prévia em SVG (botões da paleta) ---------------------------------------

const esc = (v) => String(v).replace(/[<>&"]/g, '')

function svgArc([cx, cy, rx, ry, a0, a1]) {
  if (a0 === undefined) return null
  const s = (a0 * Math.PI) / 180, e = (a1 * Math.PI) / 180
  const large = Math.abs(a1 - a0) > 180 ? 1 : 0
  const sweep = a1 > a0 ? 1 : 0
  return `M${n(cx + Math.cos(s) * rx)} ${n(cy + Math.sin(s) * ry)} A${rx} ${ry} 0 ${large} ${sweep} ${n(cx + Math.cos(e) * rx)} ${n(cy + Math.sin(e) * ry)}`
}

/**
 * SVG da forma para prévias (botões). `stroke`/`fill` em cor CSS; o traço não escala.
 * Só desenha dados do catálogo (nada vindo de fora).
 */
export function stencilSvg(id, { size = 28, stroke = 'currentColor', strokeWidth = 1.6, fill = 'none' } = {}) {
  const s = stencilOf(id)
  if (!s) return ''
  const pad = Math.max(s.vw, s.vh) * 0.06
  const attrs = (part) => {
    const isInk = typeof part === 'object' && part.f
    const isBody = typeof part === 'object' && part.b
    const f = isInk ? stroke : isBody ? fill : 'none'
    return `fill="${esc(f)}" stroke="${esc(stroke)}" stroke-width="${strokeWidth}" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke-linejoin="round"`
  }
  const body = s.parts.map((part) => {
    if (typeof part === 'string') return `<path d="${esc(part)}" ${attrs(part)}/>`
    if (part.d) return `<path d="${esc(part.d)}" ${attrs(part)}/>`
    if (part.e) {
      const arc = svgArc(part.e)
      if (arc) return `<path d="${arc}" ${attrs(part)}/>`
      const [cx, cy, rx, ry] = part.e
      return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${attrs(part)}/>`
    }
    if (part.r) {
      const [x, y, w, h, r = 0] = part.r
      return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${attrs(part)}/>`
    }
    return ''
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${n(-pad)} ${n(-pad)} ${n(s.vw + pad * 2)} ${n(s.vh + pad * 2)}" aria-hidden="true">${body}</svg>`
}
