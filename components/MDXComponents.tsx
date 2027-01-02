import TOCInlineWrapper from './TOCInlineWrapper'
import Pre from 'pliny/ui/Pre.js'
import BlogNewsletterForm from 'pliny/ui/BlogNewsletterForm.js'
import type { MDXComponents } from 'mdx/types'
import Image from './Image'
import CustomLink from './Link'
import TableWrapper from './TableWrapper'
import Twemoji from './Twemoji'
import ImageWithCaption from './ImageWithCaption'
import ImageWithLightBox from './ImageWithLightBox'
import MermaidDiagram from './MermaidDiagram'

export const components: MDXComponents = {
  Image,
  ImageWithCaption,
  ImageWithLightBox,
  MermaidDiagram,
  TOCInline: TOCInlineWrapper,
  a: CustomLink,
  pre: Pre,
  table: TableWrapper,
  BlogNewsletterForm,
  Twemoji,
}
