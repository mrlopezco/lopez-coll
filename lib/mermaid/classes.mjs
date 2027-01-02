// The fixed set of semantic classes authors may use. Order here is legend order.
// Each class has a matching `.mm-c-<name>` rule in css/mermaid.css.

export const classes = {
  automated: { legend: 'Automated step' },
  manual: { legend: 'Manual step' },
  mixed: { legend: 'Automated or manual' },
  standard: { legend: 'Standard service' },
  erp: { legend: 'Standard ERP' },
  custom: { legend: 'Custom component' },
  opensource: { legend: 'Open-source component' },
  human: { legend: 'Human interaction' },
  external: { legend: 'External party' },
  storage: { legend: 'Data storage' },
  interface: { legend: 'Integration interface' },
}

export const classNames = Object.keys(classes)

// Gantt task tags that get an automatic legend entry.
export const ganttTags = {
  done: 'Done',
  active: 'In progress',
  crit: 'Critical',
}

// Optional legend entries. They appear only when the author gives them wording.
export const edgeKinds = ['solid', 'dotted', 'thick']

export const isClass = (name) => Object.hasOwn(classes, name)

export class DiagramError extends Error {
  constructor(message, line, options) {
    super(message, options)
    this.name = 'DiagramError'
    this.line = line
  }
}

const available = `Available classes: ${classNames.join(', ')}.`

const onePerStatement = (parts) =>
  `apply one class per statement. Write ${parts.map((p) => `"class <id> ${p}"`).join(' and ')}.`

// Validates the classes on one element and returns them in canonical order:
// the color class first, then `custom`. `combineHint` explains how to combine
// classes when the author joined them the wrong way.
export function normalizeClasses(list, where, line, combineHint = onePerStatement) {
  const unique = [...new Set(list)]
  for (const name of unique) {
    if (isClass(name)) continue
    const parts = name.split(/[,+\s]+/).filter(Boolean)
    if (parts.length > 1 && parts.every(isClass)) {
      throw new DiagramError(`${where}: ${combineHint(parts)}`, line)
    }
    throw new DiagramError(`${where}: unknown class "${name}". ${available}`, line)
  }
  const colors = unique.filter((name) => name !== 'custom')
  if (colors.length > 1) {
    throw new DiagramError(
      `${where}: classes "${colors.join('" and "')}" cannot be combined. Only "custom" can be combined with one other class.`,
      line
    )
  }
  return unique.includes('custom') ? [...colors, 'custom'] : colors
}

export const classKey = (list) => list.join('+')
