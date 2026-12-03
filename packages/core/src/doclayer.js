// msps: camada sobre documento — o quadro vira uma folha transparente por cima de
// outra coisa (a página de um PDF, uma imagem) que o app hospedeiro desenha e rola.
//
// new Editor({ docLayer: true }):
//   - fundo transparente: sem cor de fundo, sem grade, sem papel — só a tinta;
//   - a câmera é do hospedeiro (editor.setCamera), que a mantém alinhada à página:
//     roda do mouse, Ctrl+roda, pinça e atalhos de zoom não mexem nela;
//   - arrastar com a mão (ferramenta 'hand', espaço, botão do meio) e, no modo caneta,
//     o dedo rolam o documento: o quadro chama editor.onDocPan(dx, dy) em px da tela
//     (positivo = o conteúdo acompanha o dedo para a direita/baixo) e o hospedeiro rola;
//   - a roda do mouse segue para a página (o quadro não a consome).
//
// Coordenadas: o hospedeiro escolhe a unidade do documento (ex.: pontos do PDF) e põe
// camera = { x: 0, y: 0, z: px da tela por unidade }. A tinta fica nessa unidade e
// não muda quando a página é ampliada.

/** O quadro é uma camada sobre documento. */
export function isDocLayer(editor) {
  return !!editor?.docLayer
}

/** Começa a arrastar o documento (coordenadas da janela: o quadro rola junto com a página). */
export function beginDocPan(editor, e) {
  editor.session = { type: 'panning', doc: true, last: { x: e.clientX, y: e.clientY } }
  editor._syncCursor?.('grabbing')
}

/** Arrasto em andamento: devolve ao hospedeiro o quanto o dedo/mouse andou. */
export function moveDocPan(editor, ss, e) {
  const now = { x: e.clientX, y: e.clientY }
  const dx = now.x - ss.last.x
  const dy = now.y - ss.last.y
  ss.last = now
  if (dx || dy) emitDocPan(editor, dx, dy)
}

/** Pede ao hospedeiro para rolar o documento (em px da tela). */
export function emitDocPan(editor, dx, dy) {
  const fn = editor.onDocPan
  if (typeof fn === 'function') fn(dx, dy)
}
