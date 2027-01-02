// Remark plugin: turns ```mermaid code blocks into <MermaidDiagram> elements
// that carry pre-rendered SVG.

import { createHash } from 'node:crypto'
import { parseMeta, renderDiagram } from './render.mjs'

function collect(node, found = []) {
  node.children?.forEach((child, index) => {
    if (child.type === 'code' && child.lang === 'mermaid')
      found.push({ node: child, parent: node, index })
    else collect(child, found)
  })
  return found
}

const attr = (name, value) => ({ type: 'mdxJsxAttribute', name, value: String(value) })

export default function remarkMermaid() {
  return async (tree, file) => {
    const blocks = collect(tree)
    if (!blocks.length) return
    // Outside contentlayer, file.path is a random name, so fall back to the content.
    const path = file?.data?.rawDocumentData?.sourceFilePath
    const seed = path ?? blocks.map((b) => b.node.value).join('\n')
    const prefix = createHash('sha1').update(seed).digest('hex').slice(0, 6)

    for (const [i, { node, parent, index }] of blocks.entries()) {
      try {
        const { caption } = parseMeta(node.meta)
        const d = await renderDiagram(node.value, { id: `mm-${prefix}-${i + 1}`, caption })
        parent.children[index] = {
          type: 'mdxJsxFlowElement',
          name: 'MermaidDiagram',
          attributes: [
            attr('svg', d.svg),
            attr('width', d.width),
            attr('height', d.height),
            attr('title', d.title),
            ...(caption ? [attr('caption', caption)] : []),
            ...(d.legend.length ? [attr('legend', JSON.stringify(d.legend))] : []),
          ],
          children: [],
          data: { _xdmExplicitJsx: true },
        }
      } catch (error) {
        const name = path ? `data/${path}` : 'unknown file'
        // contentlayer keeps the frontmatter in place, so this is the line in the file.
        const start = node.position?.start.line
        const where = start ? `${name}:${start + (error?.line ?? 0)}` : name
        throw new Error(`Mermaid diagram ${i + 1} in ${where}: ${error?.message ?? error}`, {
          cause: error,
        })
      }
    }
  }
}
