// Line icons for architecture diagrams, drawn as stroke paths on a 24 x 24 grid.

const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const box = (x, y, w, h, r = 2) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}` +
  `h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`
const dot = (x, y) => `M${x} ${y}h.01`
const page = 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8ZM14 3v5h5'
const spark = (x, y, r) =>
  `M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z`

export const icons = {
  // Infrastructure
  cloud: 'M7 18.5a4.5 4.5 0 0 1-.8-8.93A6 6 0 0 1 17.6 9a4.8 4.8 0 0 1-.1 9.5Z',
  database:
    'M4.5 6a7.5 3 0 1 0 15 0a7.5 3 0 1 0-15 0ZM4.5 6v12a7.5 3 0 0 0 15 0V6M4.5 12a7.5 3 0 0 0 15 0',
  server: `${box(3, 4, 18, 7)}${box(3, 13, 18, 7)}${dot(7, 7.5)}${dot(7, 16.5)}M11 7.5h6M11 16.5h6`,
  disk: `${box(3, 12, 18, 8)}M3.3 13 6 5.3A2 2 0 0 1 7.9 4h8.2a2 2 0 0 1 1.9 1.3l2.7 7.7${dot(7, 16)}${dot(10.5, 16)}`,
  internet: `${circle(12, 12, 9)}M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18`,
  storage: 'M3.5 4h17v4h-17ZM5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4',
  container: 'M12 3l8 4.5v9L12 21l-8-4.5v-9ZM4 7.5l8 4.5 8-4.5M12 12v9',
  layers: 'M12 3l9 4.5-9 4.5-9-4.5ZM3 12l9 4.5 9-4.5M3 16.5 12 21l9-4.5',
  erp: `${box(4, 3, 11, 18, 1.5)}M15 9h3.5A1.5 1.5 0 0 1 20 10.5V21H15M8 7.5h3M8 11.5h3M8 15.5h3`,
  app: `${box(3, 4, 18, 16)}M3 9h18${dot(6.5, 6.5)}${dot(9.5, 6.5)}`,
  mobile: `${box(6.5, 2.5, 11, 19)}${dot(12, 18)}`,
  // Integration
  flow: `${box(3, 3, 7, 6, 1.5)}${box(14, 15, 7, 6, 1.5)}M6.5 9v6a3 3 0 0 0 3 3H14`,
  code: 'M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5M13.5 5l-3 14',
  bolt: 'M13 2.5 5 13.5h6l-1 8 8-11h-6Z',
  api: 'M8 3c-2 0-2.5 1-2.5 2.5V9c0 1.5-1 3-2.5 3 1.5 0 2.5 1.5 2.5 3v3.5C5.5 20 6 21 8 21M16 3c2 0 2.5 1 2.5 2.5V9c0 1.5 1 3 2.5 3-1.5 0-2.5 1.5-2.5 3v3.5c0 1.5-.5 2.5-2.5 2.5M9.5 12h.01M12 12h.01M14.5 12h.01',
  transfer: 'M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4',
  plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0ZM12 17v4',
  queue: `${box(3, 6, 4, 12, 1)}${box(10, 6, 4, 12, 1)}${box(17, 6, 4, 12, 1)}`,
  sync: 'M20 11a8 8 0 0 0-14.5-4.5L4 8.5M4 4v4.5h4.5M4 13a8 8 0 0 0 14.5 4.5L20 15.5M20 20v-4.5h-4.5',
  // Documents and communication
  mail: `${box(3, 5, 18, 14)}M3.5 6.5 12 13l8.5-6.5`,
  document: `${page}M9 13h6M9 17h6`,
  invoice: 'M6 3h12v18l-3-2-3 2-3-2-3 2ZM9.5 8h5M9.5 12h5M9.5 15.5h3',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z',
  inbox: 'M3 13l3-8h12l3 8v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 13h5l1.5 3h5L16 13h5',
  chat: 'M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM8 9h8M8 12.5h5',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15ZM10 21h4',
  // AI and processing
  scan: 'M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M8 9h8M8 12.5h8M8 16h5',
  ai: `${spark(10, 13.5, 7.5)}${spark(18.5, 5.5, 3)}`,
  model: `${box(6, 6, 12, 12)}${box(9.5, 9.5, 5, 5, 1)}M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3`,
  bot: `${box(4, 8, 16, 12, 3)}M12 8V4.5${dot(12, 3.5)}M9 13v2M15 13v2M2 13v3M22 13v3`,
  search: `${circle(10.5, 10.5, 6.5)}M15.5 15.5 21 21`,
  gear: `${circle(12, 12, 3)}${circle(12, 12, 6.8)}M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7`,
  // Checks and people
  checklist: 'M3.5 6.5 5 8l3-3M3.5 12.5 5 14l3-3M3.5 18.5 5 20l3-3M12 7h8.5M12 13h8.5M12 19h8.5',
  shield: 'M12 3l8 3v6c0 4.5-3.5 7.5-8 9-4.5-1.5-8-4.5-8-9V6ZM8.5 12l2.5 2.5 4.5-5',
  gate: `${box(5, 10.5, 14, 10.5)}M8 10.5V7.5a4 4 0 0 1 8 0v3M12 15v2`,
  key: `${circle(8, 15.5, 4.5)}M11.2 12.3 20 3.5M17 6.5l3 3M14.5 9l2 2`,
  user: `${circle(12, 8, 4)}M4.5 20.5a7.5 7 0 0 1 15 0`,
  users: `${circle(9, 8, 3.5)}M2.5 20a6.5 6 0 0 1 13 0M15.5 4.7a3.5 3.5 0 0 1 0 6.6M18 14.2a6.5 6.5 0 0 1 3.5 5.8`,
  // Business
  match: `${box(3, 3, 11, 11, 2)}M17 10h2a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-2M6 8.5l1.8 1.8L11 7`,
  approve: `${circle(12, 12, 9)}M8 12.5l2.8 2.8L16 9.5`,
  ledger: 'M12 6c-2-1.5-5-2-9-2v14c4 0 7 .5 9 2 2-1.5 5-2 9-2V4c-4 0-7 .5-9 2ZM12 6v14',
  chart: 'M4 20h16M7 16v-5M12 16V5M17 16V9',
  clock: `${circle(12, 12, 9)}M12 7v5l3.5 2`,
  cart: `M3 4h2.5l2.5 11h10l2-8H6.2${circle(9.5, 19, 1.3)}${circle(17, 19, 1.3)}`,
  truck: `M5 17H3V6h11v11H9M14 10h3.5l3.5 3.5V17h-2M14 17h1${circle(7, 17.5, 2)}${circle(17, 17.5, 2)}`,
  table: `${box(3, 4, 18, 16)}M3 9.5h18M3 14.5h18M9.5 9.5V20`,
  alert: 'M12 3.5 21.5 20h-19ZM12 10v4.5M12 17.3h.01',
}

export const iconNames = Object.keys(icons)
export const hasIcon = (name) => Object.hasOwn(icons, name)
