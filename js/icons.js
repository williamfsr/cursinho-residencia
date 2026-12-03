// Ícones SVG do Modular Med -------------------------------------------------------
// Família única: grade 24×24, traço fino (1.75), pontas arredondadas, cor = currentColor.
// Também converte símbolos/emoji de texto em ícones (ver GLYPH / iconize) para que a interface
// não dependa de emojis do sistema. Sem dependências: este módulo não importa nada.

const D = {
  // navegação
  home: '<path d="M3.5 11 12 3.8l8.5 7.2"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5.5h4V20"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  map: '<path d="M9 5 3.5 7v12L9 17l6 2 5.5-2V5L15 7 9 5Z"/><path d="M9 5v12M15 7v12"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  books: '<path d="M4 4.5h4v15H4zM8.5 4.5h4v15h-4z"/><path d="m14.3 6.6 3.7-1 3 13.4-3.8 1z"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M8 5v14M16 5v14M3 9.5h5M3 14.5h5M16 9.5h5M16 14.5h5"/>',
  note: '<path d="M12.5 20.5H6V3.5h9l4 4v3"/><path d="M14.5 3.5v4H19M9 8.5h3M9 12h5"/><path d="m12.5 18.5.6-2.4 6-6 1.8 1.8-6 6z"/>',
  chart: '<path d="M3.5 20.5h17"/><path d="m4.5 16 5-5 3.5 3L20 6.5"/><path d="M15 6.5h5v5"/>',
  sparkles: '<path d="m11 3.5 1.8 5.2 5.2 1.8-5.2 1.8L11 17.5l-1.8-5.2L4 10.5l5.2-1.8z"/><path d="M19 3.5v4M17 5.5h4M18 15.5v4M16 17.5h4"/>',
  gear: '<path d="M9.8 4.9 10.5 2.5h3l.7 2.4 1.3.6 2.1-1.3 2.2 2.2-1.3 2.1.6 1.3 2.4.7v3l-2.4.7-.6 1.3 1.3 2.1-2.2 2.2-2.1-1.3-1.3.6-.7 2.4h-3l-.7-2.4-1.3-.6-2.1 1.3-2.2-2.2 1.3-2.1-.6-1.3-2.4-.7v-3l2.4-.7.6-1.3-1.3-2.1 2.2-2.2 2.1 1.3z"/><circle cx="12" cy="12" r="3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  // setas e controles
  'arrow-right': '<path d="M4 12h16M14 6l6 6-6 6"/>',
  'arrow-left': '<path d="M20 12H4M10 6l-6 6 6 6"/>',
  'arrow-down': '<path d="M12 4v16M6 14l6 6 6-6"/>',
  'chev-left': '<path d="m14.5 6-6 6 6 6"/>',
  'chev-right': '<path d="m9.5 6 6 6-6 6"/>',
  play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
  pause: '<rect x="6.5" y="5" width="3.8" height="14" rx="1" fill="currentColor"/><rect x="13.7" y="5" width="3.8" height="14" rx="1" fill="currentColor"/>',
  rewind: '<path d="M11 6.5 4 12l7 5.5zM20 6.5 13 12l7 5.5z" fill="currentColor"/>',
  forward: '<path d="M13 6.5 20 12l-7 5.5zM4 6.5 11 12l-7 5.5z" fill="currentColor"/>',
  check: '<path d="m4.5 12.5 5 5 10-11"/>',
  'check-circle': '<circle cx="12" cy="12" r="8.5"/><path d="m8 12.3 3 3 5-6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  'x-circle': '<circle cx="12" cy="12" r="8.5"/><path d="m9 9 6 6M15 9l-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  circle: '<circle cx="12" cy="12" r="7.5"/>',
  download: '<path d="M12 4v11.5M7 11l5 5 5-5M4.5 20h15"/>',
  upload: '<path d="M12 16.5V5M7 9.5l5-5 5 5M4.5 20h15"/>',
  refresh: '<path d="M20 11.5A8 8 0 0 0 5.6 7.2L4 9M4 4.5V9h4.5"/><path d="M4 12.5a8 8 0 0 0 14.4 4.3L20 15m0 4.5V15h-4.5"/>',
  repeat: '<path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M17 3l3 3-3 3M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4M7 21l-3-3 3-3"/>',
  shuffle: '<path d="M3.5 7h3c3 0 4.5 2 6 5s3 5 6 5h2M3.5 17h3c1.7 0 2.9-.8 3.9-2.2M13.5 8.7C14.5 7.7 15.8 7 17.5 7h2"/><path d="m18 4.5 2.5 2.5L18 9.5M18 14.5l2.5 2.5-2.5 2.5"/>',
  undo: '<path d="M9 5.5 4.5 10 9 14.5"/><path d="M4.5 10H14a5.5 5.5 0 0 1 0 11h-3"/>',
  redo: '<path d="m15 5.5 4.5 4.5-4.5 4.5"/><path d="M19.5 10H10a5.5 5.5 0 0 0 0 11h3"/>',
  // arquivos e mídia
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v6M14 11v6"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  magnet: '<path d="M5 3.5v8a7 7 0 0 0 14 0v-8h-4.5v8a2.5 2.5 0 0 1-5 0v-8z"/><path d="M5 8h4.5M14.5 8H19"/>',
  folder: '<path d="M3.5 6.5A1.5 1.5 0 0 1 5 5h4.5l2 2.5H19a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18z"/>',
  file: '<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14.5 3.5V8H19M9 13h7M9 16.5h7"/>',
  clip: '<path d="m20 11.5-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5"/>',
  save: '<path d="M5 3.5h11.5l4 4V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19V5A1.5 1.5 0 0 1 5 3.5z"/><path d="M7.5 3.5v5h8v-5M7.5 20.5v-6h9v6"/>',
  camera: '<path d="M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9.5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.3" r="3.5"/>',
  image: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.7"/><path d="m4 18 5.5-5 3.5 3 3-2.5 4.5 4"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4.5" height="6.5" rx="1.5"/><rect x="16" y="14" width="4.5" height="6.5" rx="1.5"/>',
  // tempo, marcas e estado
  timer: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 3h5M12 3v3"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/>',
  bookmark: '<path d="M6.5 3.5h11v17L12 16.5l-5.5 4z"/>',
  flag: '<path d="M5.5 21V3.5M5.5 4.5h12l-2.5 4 2.5 4h-12"/>',
  finish: '<path d="M5.5 21V3.5"/><path d="M5.5 4.5h13v9h-13M5.5 9h13M10 4.5v9M14.2 4.5V9M14.2 9v4.5" /><path d="M5.5 4.5h4.5v4.5H5.5zM14.2 4.5h4.3V9h-4.3zM10 9h4.2v4.5H10z" fill="currentColor"/>',
  star: '<path d="m12 3.8 2.5 5.3 5.8.8-4.2 4.1 1 5.8L12 17l-5.1 2.8 1-5.8L3.7 9.9l5.8-.8z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  warning: '<path d="M12 3.8 21.5 20h-19z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.3" r=".9" fill="currentColor"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".9" fill="currentColor"/>',
  bulb: '<path d="M9 18.5h6M10 21h4M12 3.5a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3.5z"/>',
  robot: '<rect x="5" y="8" width="14" height="11" rx="3"/><path d="M12 8V4.5M9.5 4.5h5M9.5 16h5M3 12.5v3M21 12.5v3"/><circle cx="9.5" cy="12.6" r="1.1" fill="currentColor"/><circle cx="14.5" cy="12.6" r="1.1" fill="currentColor"/>',
  hand: '<path d="M8 12V6.5a1.5 1.5 0 0 1 3 0V11M11 10.5V4.5a1.5 1.5 0 0 1 3 0V11M14 10.5V6a1.5 1.5 0 0 1 3 0v8c0 4-2.2 6.5-5.5 6.5S7 18.5 6 16l-1.8-3.7a1.4 1.4 0 0 1 2.4-1.4L8 13"/>',
  flame: '<path d="M12 3c.6 3.6 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.5 2.2-4.5.2 1.3.8 2.2 1.8 2.5C10 9.5 10.5 6 12 3z"/>',
  party: '<path d="m4 20 3.5-10.5L14.5 16.5z"/><path d="M10.5 6.5 11 4M15 9.5l2.3-1.2M17.5 14.5l2.5.3M13 3.5l.3.3"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  contrast: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
  wind: '<path d="M3.5 9h10a2.5 2.5 0 1 0-2.5-2.5M3.5 14h14a2.5 2.5 0 1 1-2.5 2.5M3.5 19h7"/>',
  snow: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5"/>',
  // edição de texto
  pencil: '<path d="M4 20l1-4.5L16.5 4a2.1 2.1 0 0 1 3 3L8 18.5z"/><path d="m14.5 6 3 3"/>',
  highlighter: '<path d="m14.5 4.5 5 5-9 9H5.5v-5z"/><path d="m12.5 6.5 5 5M4 21h16"/>',
  indent: '<path d="M4 6h16M12 10h8M12 14h8M4 18h16M4 9.5 7.5 12 4 14.5z"/>',
  outdent: '<path d="M4 6h16M12 10h8M12 14h8M4 18h16M8 9.5 4.5 12 8 14.5z"/>',
  'align-justify': '<path d="M4 6h16M4 10h16M4 14h16M4 18h16"/>',
  'align-left': '<path d="M4 6h16M4 10h10M4 14h16M4 18h10"/>',
  'align-center': '<path d="M4 6h16M7 10h10M4 14h16M7 18h10"/>',
  list: '<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.8" cy="6.5" r=".9" fill="currentColor"/><circle cx="4.8" cy="12" r=".9" fill="currentColor"/><circle cx="4.8" cy="17.5" r=".9" fill="currentColor"/>',
  backspace: '<path d="M9 5.5h10.5a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9L3.5 12z"/><path d="m12.5 9.5 5 5M17.5 9.5l-5 5"/>',
  // estudo
  brain: '<path d="M9.5 4.5A2.5 2.5 0 0 0 7 6.8 3 3 0 0 0 5 9.6a3 3 0 0 0 .9 2.2A3.2 3.2 0 0 0 7.4 17 2.8 2.8 0 0 0 11 19.2V6a1.7 1.7 0 0 0-1.5-1.5zM14.5 4.5A2.5 2.5 0 0 1 17 6.8a3 3 0 0 1 2 2.8 3 3 0 0 1-.9 2.2 3.2 3.2 0 0 1-1.5 5.2A2.8 2.8 0 0 1 13 19.2V6a1.7 1.7 0 0 1 1.5-1.5z"/><path d="M7.5 10.5H11M13 10.5h3.5M7.5 14H11M13 14h3.5"/>',
  puzzle: '<path d="M10.5 4.5a2 2 0 1 1 4 0V6H19v4.5h-1.5a2 2 0 1 0 0 4H19V19h-4.5v-1.5a2 2 0 1 0-4 0V19H6v-4.5h1.5a2 2 0 1 0 0-4H6V6h4.5z"/>',
  calculator: '<rect x="5" y="3.5" width="14" height="17" rx="2"/><path d="M8 7.5h8"/><circle cx="9" cy="12" r=".9" fill="currentColor"/><circle cx="12" cy="12" r=".9" fill="currentColor"/><circle cx="15" cy="12" r=".9" fill="currentColor"/><circle cx="9" cy="15.2" r=".9" fill="currentColor"/><circle cx="12" cy="15.2" r=".9" fill="currentColor"/><circle cx="15" cy="15.2" r=".9" fill="currentColor"/><circle cx="9" cy="18.2" r=".9" fill="currentColor"/><circle cx="12" cy="18.2" r=".9" fill="currentColor"/>',
  cards: '<rect x="3.5" y="7.5" width="12" height="13" rx="2"/><path d="M8.5 7.5v-2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V14a2 2 0 0 1-2 2h-3"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="8.6" cy="8.6" r="1" fill="currentColor"/><circle cx="15.4" cy="8.6" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="8.6" cy="15.4" r="1" fill="currentColor"/><circle cx="15.4" cy="15.4" r="1" fill="currentColor"/>',
  'book-open': '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5v13"/>',
  'book-closed': '<path d="M6 3.5h12a1 1 0 0 1 1 1v16H7a2 2 0 0 1-2-2V4.5a1 1 0 0 1 1-1z"/><path d="M5 18.5a2 2 0 0 1 2-2h12M9 7.5h6"/>',
  cap: '<path d="m12 4.5-9.5 4.5 9.5 4.5 9.5-4.5z"/><path d="M6.5 11.3V16c0 1.5 2.5 3 5.5 3s5.5-1.5 5.5-3v-4.7M21.5 9v6"/>',
  box: '<path d="M3.5 7.5 12 3.5l8.5 4v9l-8.5 4-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>',
  // conquistas e níveis
  sunrise: '<path d="M3 18.5h18M6.5 18.5a5.5 5.5 0 0 1 11 0M12 6v3.5M4.5 10.5l1.8 1.5M19.5 10.5 17.7 12M9 6.5 12 4l3 2.5"/>',
  gem: '<path d="M7 4.5h10l4 5-9 10.5-9-10.5z"/><path d="M3 9.5h18M9.5 4.5 8 9.5l4 10.5 4-10.5-1.5-5"/>',
  crown: '<path d="M3.5 18.5h17l1-11-5 4-4.5-6.5-4.5 6.5-5-4z"/>',
  mountain: '<path d="M2.5 19.5 9.5 7l4 6.5 2-3 6 9z"/>',
  volcano: '<path d="M3 20.5 9 9h6l6 11.5z"/><path d="M9 9l1.2-2.2M15 9l-1.2-2.2M12 5.5V3M6.5 5.2 7.8 6M17.5 5.2 16.2 6"/>',
  shield: '<path d="M12 3.5 4.5 6.5v5.5c0 4.2 3 7.2 7.5 8.8 4.5-1.6 7.5-4.6 7.5-8.8V6.5z"/>',
  archery: '<path d="M6.5 4C13.5 6.5 13.5 17.5 6.5 20M6.5 4v16M6.5 12H20M16.5 8.5 20 12l-3.5 3.5"/>',
  medal: '<circle cx="12" cy="15" r="5.5"/><path d="m8.7 10.6-2.2-7.1h4l1.5 4.3M15.3 10.6l2.2-7.1h-4L12 7.8"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  // áreas do edital
  heart: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.3a4.3 4.3 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/>',
  scalpel: '<path d="M3.5 20.5 12 12"/><path d="m12 12 3.2-6.6 5.3-2-1.9 5.4z"/>',
  baby: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5c1 1.4 2.6 1.9 3.6 1.3"/><circle cx="9" cy="11" r=".9" fill="currentColor"/><circle cx="15" cy="11" r=".9" fill="currentColor"/><path d="M9.5 15a3.5 3.5 0 0 0 5 0"/>',
  venus: '<circle cx="12" cy="9" r="5.2"/><path d="M12 14.2V21M9 18h6"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c-3 3-3 14 0 17M12 3.5c3 3 3 14 0 17"/>',
  'home-plus': '<path d="M3.5 11 12 3.8l8.5 7.2"/><path d="M5.5 9.8V20h13V9.8"/><path d="M12 12v5M9.5 14.5h5"/>',
};

export const ICON_NAMES = Object.keys(D);

// rótulos (acessibilidade) quando o ícone é o único conteúdo de um botão
export const LABEL = {
  home: 'Início', calendar: 'Plano', map: 'Edital', target: 'Praticar', books: 'Biblioteca', film: 'Mídias', note: 'Notas', chart: 'Desempenho',
  'arrow-left': 'Voltar', 'arrow-right': 'Avançar', 'arrow-down': 'Baixar', sparkles: 'Extras', gear: 'Ajustes', menu: 'Menu', play: 'Reproduzir', pause: 'Pausar', rewind: 'Voltar', forward: 'Avançar', check: 'Concluir', x: 'Fechar',
  trash: 'Excluir', search: 'Buscar', link: 'Link', download: 'Baixar', upload: 'Enviar', refresh: 'Atualizar', undo: 'Desfazer', redo: 'Refazer', bookmark: 'Marcador',
  camera: 'Capturar quadro', image: 'Imagem', indent: 'Aumentar recuo', outdent: 'Diminuir recuo', list: 'Lista', highlighter: 'Marca-texto', pencil: 'Editar',
  'chev-left': 'Anterior', 'chev-right': 'Próximo', flag: 'Marcar', star: 'Favorito', contrast: 'Tema', timer: 'Tempo', clock: 'Tempo', save: 'Salvar', backspace: 'Apagar',
};

const ATTR = 'class="i" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
export function svgStr(name, cls = '') {
  const p = D[name]; if (!p) return '';
  return `<svg ${ATTR.replace('class="i"', 'class="i' + (cls ? ' ' + cls : '') + '"')} data-ic="${name}">${p}</svg>`;
}
const cache = {};
export function icon(name, cls = '') {
  const key = name + '|' + cls;
  if (!cache[key]) { const t = document.createElement('template'); t.innerHTML = svgStr(name, cls); cache[key] = t.content.firstChild; }
  return cache[key].cloneNode(true);
}

// ---- símbolos → ícones ------------------------------------------------------------------
// Cada chave é o caractere (sem o seletor de emoji U+FE0F, que é tratado como opcional).
const G = {
  '🏠': 'home', '🗓': 'calendar', '📅': 'calendar', '📆': 'calendar', '🗺': 'map', '🎯': 'target', '📚': 'books', '🎬': 'film', '🎞': 'film', '🎥': 'film',
  '📝': 'note', '✍': 'note', '📋': 'note', '✎': 'pencil', '🖍': 'highlighter', '📈': 'chart', '✨': 'sparkles', '⚙': 'gear', '☰': 'menu',
  '▶': 'play', '⏸': 'pause', '⏪': 'rewind', '⏩': 'forward', '◀': 'chev-left', '✓': 'check', '✔': 'check', '✅': 'check-circle', '✕': 'x', '✖': 'x', '❌': 'x-circle',
  '○': 'circle', '⬇': 'download', '⬆': 'upload', '🔄': 'refresh', '↺': 'refresh', '🔁': 'repeat', '🔀': 'shuffle', '↶': 'undo', '↷': 'redo',
  '🗑': 'trash', '🔍': 'search', '🔎': 'search', '🔗': 'link', '🧲': 'magnet', '📁': 'folder', '📄': 'file', '📕': 'book-closed', '📎': 'clip', '💾': 'save',
  '📷': 'camera', '🖼': 'image', '🎧': 'headphones', '⏱': 'timer', '🕑': 'clock', '🔖': 'bookmark', '⚑': 'flag', '🏁': 'finish', '★': 'star', '🔒': 'lock',
  '⚠': 'warning', '💡': 'bulb', '🤖': 'robot', '✋': 'hand', '🔥': 'flame', '🎉': 'party', '🌙': 'moon', '🎨': 'contrast', '◐': 'contrast', '💨': 'wind', '❄': 'snow',
  '⇥': 'indent', '⇤': 'outdent', '⌫': 'backspace', '🧠': 'brain', '🧩': 'puzzle', '🧮': 'calculator', '🃏': 'cards', '🎲': 'dice', '📖': 'book-open',
  '🎓': 'cap', '📦': 'box', '🌅': 'sunrise', '💎': 'gem', '👑': 'crown', '⛰': 'mountain', '🌋': 'volcano', '🛡': 'shield', '🏹': 'archery', '🏅': 'medal', '🧭': 'compass',
  'ℹ': 'info', '🫀': 'heart', '🔪': 'scalpel', '🧸': 'baby', '🤰': 'venus', '🌎': 'globe', '🏡': 'home-plus', '😴': 'moon', '😮': 'info',
};
const SEQ = { '😮‍💨': 'wind' };   // sequências com ZWJ
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const keys = [...Object.keys(SEQ), ...Object.keys(G)].sort((a, b) => b.length - a.length);
const RX = new RegExp('(' + keys.map(esc).join('|') + ')\\uFE0F?', 'gu');
const RX1 = new RegExp(RX.source, 'u');
const nameOf = ch => SEQ[ch] || G[ch];
export const hasGlyph = s => RX1.test(s);
// setas de texto só viram ícone quando são o único conteúdo (ex.: botão "voltar"); no meio de frases continuam sendo texto
const ARROW = { '←': 'arrow-left', '→': 'arrow-right', '↓': 'arrow-down' };
const lone = s => ARROW[s.trim()];

// Converte uma string em fragmento (texto + SVG). Retorna null se não houver símbolos.
export function iconizeText(str) {
  const la = lone(str); if (la) return icon(la);
  if (!RX1.test(str)) return null;
  const frag = document.createDocumentFragment(); let last = 0; RX.lastIndex = 0; let m;
  while ((m = RX.exec(str))) {
    if (m.index > last) frag.append(document.createTextNode(str.slice(last, m.index)));
    frag.append(icon(nameOf(m[1]))); last = m.index + m[0].length;
  }
  if (last < str.length) frag.append(document.createTextNode(str.slice(last)));
  return frag;
}

// Conteúdo que NÃO deve ser convertido (texto de questões, cartões, notas do usuário…)
const SKIP = '.q-stem,.opt,.fb-b,.f-text,.rn-ed,.note-prev,.mname,textarea,input,select,option,script,style,canvas,svg,[data-noicon]';
export function iconize(root) {
  if (!root || root.nodeType === 8) return;
  if (root.nodeType === 3) { swapText(root); return; }
  if (root.nodeType !== 1 || root.closest?.(SKIP)) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: n => (RX1.test(n.nodeValue) || lone(n.nodeValue)) && !n.parentElement.closest(SKIP) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT,
  });
  const list = []; while (w.nextNode()) list.push(w.currentNode);
  list.forEach(swapText);
}
function swapText(n) {
  const p = n.parentElement; if (!p || p.closest(SKIP)) return;
  const la = lone(n.nodeValue);
  if (la) { n.replaceWith(icon(la)); if (/^(BUTTON|A)$/.test(p.tagName) && !p.getAttribute('aria-label') && !p.title) p.setAttribute('aria-label', LABEL[la] || 'Voltar'); return; }
  if (!RX1.test(n.nodeValue)) return;
  const only = n.nodeValue.replace(RX, '').trim() === '';
  const first = (n.nodeValue.match(RX1) || [])[1];
  const f = iconizeText(n.nodeValue); if (!f) return;
  n.replaceWith(f);
  // botão só com ícone: garante nome acessível
  if (only && /^(BUTTON|A)$/.test(p.tagName) && !p.getAttribute('aria-label') && !p.title) { const lb = LABEL[nameOf(first)]; if (lb) p.setAttribute('aria-label', lb); }
}
let mo = null;
export function watchIcons(root = document.body) {
  if (mo) return;
  iconize(root);
  mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') { swapText(m.target); continue; }
      m.addedNodes.forEach(n => iconize(n));
    }
  });
  mo.observe(root, { childList: true, subtree: true, characterData: true });
}

export { logoSvg } from './logo.js';
