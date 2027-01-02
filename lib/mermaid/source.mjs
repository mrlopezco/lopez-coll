// Finds fenced mermaid blocks in raw Markdown without loading Mermaid.

// Indentation, blockquote markers, and list markers may precede a fence.
const FENCE = /^((?:[ \t>]|(?:[-*+]|\d{1,9}[.)])[ \t]+)*)(`{3,}|~{3,})[ \t]*([^\s`]*)[ \t]*(.*)$/
const CLOSE = /^[ \t]*(`{3,}|~{3,})[ \t]*$/
const QUOTE = /^[ \t]*(>[ \t]?)+/
const CAPTION = /^caption=(?:"([^"]*)"|'([^']*)')$/

// Returns the caption in `caption="..."`, or null when `meta` is anything else.
export function readCaption(meta) {
  const m = CAPTION.exec(meta)
  return m ? (m[1] ?? m[2]).trim() : null
}

export function findMermaidBlocks(markdown) {
  const lines = markdown.split('\n')
  const blocks = []
  let open = null

  const finish = (end) => {
    if (open.lang === 'mermaid') {
      blocks.push({ line: open.start + 1, end, meta: open.meta, source: open.body.join('\n') })
    }
    open = null
  }

  lines.forEach((raw, i) => {
    const line = raw.replace(/\r$/, '')
    if (!open) {
      const m = FENCE.exec(line)
      if (!m) return
      const [, prefix, fence, lang, meta] = m
      // Backticks after a backtick fence make it inline code.
      if (fence[0] === '`' && meta.includes('`')) return
      const quoted = prefix.includes('>')
      open = {
        fence,
        lang,
        meta: meta.trim(),
        start: i,
        body: [],
        quoted,
        indent: quoted ? null : new RegExp(`^[ \\t]{0,${prefix.length}}`),
      }
      return
    }
    const inner = open.quoted ? line.replace(QUOTE, '') : line
    const close = CLOSE.exec(inner)
    if (close && close[1][0] === open.fence[0] && close[1].length >= open.fence.length) {
      finish(i + 1)
      return
    }
    open.body.push(open.indent ? inner.replace(open.indent, '') : inner)
  })
  // Markdown closes an unterminated fence at the end of the file.
  if (open) finish(lines.length)
  return blocks
}

// Removes mermaid source, keeping captions, for the reading-time estimate.
export function stripMermaid(markdown) {
  if (!markdown.includes('mermaid')) return markdown
  const blocks = findMermaidBlocks(markdown)
  if (!blocks.length) return markdown
  const lines = markdown.split('\n')
  for (const b of blocks.reverse()) {
    lines.splice(b.line - 1, b.end - b.line + 1, readCaption(b.meta) ?? '')
  }
  return lines.join('\n')
}
