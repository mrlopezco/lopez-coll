# MDX format

Articles live in `data/blog/<slug>.mdx` and are published at `/blog/<slug>`. The frontmatter schema is defined in `contentlayer.config.ts`, and the available components are listed in `components/MDXComponents.tsx`.

## Template

```mdx
---
title: 'Article Title'
date: 'YYYY-MM-DD'
lastmod: 'YYYY-MM-DD'
tags: ['D365 Finance', 'Data Migration']
draft: true
layout: PostLayout
summary: >
  Two-sentence summary.
---

<TOCInline toc={props.toc} exclude="Table of content" collapse={true} asDisclosure toHeading={3} />

Opening paragraphs.

## First chapter

Text.

### Subsection

Text.

## Second chapter

Text.
```

## Slug

Build the slug from the title: lowercase, replace every run of characters other than `a-z` and `0-9` with `-`, and trim hyphens at both ends. If it runs past about eight words, drop filler words.

## Frontmatter

| Field                 | Usage                                                                            |
| --------------------- | -------------------------------------------------------------------------------- |
| `title`               | Required. Quote it, and double any apostrophe inside single quotes (`'Don''t'`). |
| `date`                | Required. Publication date as `'YYYY-MM-DD'`.                                    |
| `lastmod`             | Same as `date` for new articles. Update it when revising a published post.       |
| `tags`                | One to three tags.                                                               |
| `draft`               | `true` while in review, `false` once approved. Drafts are hidden in production.  |
| `layout`              | Always `PostLayout`.                                                             |
| `summary`             | Folded block (`>`) indented by two spaces. Plain text only.                      |
| `postseries`          | Series name. Only for series posts.                                              |
| `postseries_sequence` | Position in the series, starting at 1. Only for series posts.                    |
| `attachments`         | Optional list of downloadable files.                                             |

Leave out `authors`, `images`, `bibliography`, and `canonicalUrl` unless the user asks for them. The author defaults to `data/authors/default.mdx`.

### Tags

Reuse existing tags with the same spelling. The site groups tags by their slug, so `Project Leadership` and `Project-Leadership` count as the same tag. Prefer the form with spaces. Create a new tag only when none fits, and choose one broad enough to reuse.

### Series

```yaml
postseries: 'BPM for D365'
postseries_sequence: 2
```

The series name must match exactly in every part. The site shows it like a tag, so series posts normally have no `tags`. Give each part a date on or after the previous part.

## Headings

- The page template renders the title as the only H1 and the summary as a subtitle. Never use `#` in the body.
- Use `##` for chapters, `###` for subsections, and `####` only when needed. Do not skip levels.
- Write headings in title case as plain text, without bold or links.
- The table of contents and the sidebar overview show `##` and `###` headings.

## Table of contents

Put this line directly after the frontmatter, followed by a blank line:

```mdx
<TOCInline toc={props.toc} exclude="Table of content" collapse={true} asDisclosure toHeading={3} />
```

## Images

Copy images the user provides to `public/static/images/blogs/<slug>/`. Use file names without spaces.

```mdx
<ImageWithLightBox
  src="/static/images/blogs/<slug>/Payment-Integration-Flow.png"
  alt="Payment integration flow through Azure Service Bus"
  caption="Payment integration flow through Azure Service Bus"
/>
```

All three props are required. Add `width={200}` and `height={200}` only to shrink a small image such as a logo. Do not generate images or hotlink them from other sites unless the user asks.

## Diagrams

Draw diagrams in a `mermaid` code block. The build renders them in the site's style. Follow the [create-mermaid-diagram](../create-mermaid-diagram/SKILL.md) skill for diagram types, classes, and templates.

````md
```mermaid caption="Order intake from the web shop to Dynamics 365"
flowchart LR
  accTitle: Order intake
  accDescr: The web shop sends orders to Dynamics 365.
  shop("Web shop"):::external --> erp("Dynamics 365"):::erp
```
````

Check diagrams with `yarn check:diagrams data/blog/<slug>.mdx`. The MDX pitfalls below don't apply inside the block.

## Attachments

Copy files to `public/static/attachments/` and list them in the frontmatter:

```yaml
attachments:
  - name: 'AR Opening Balances Template'
    src: '/static/attachments/AR-Opening-Balances-Template.xlsx'
```

## Links and code

- Internal links: `[Post title](/blog/<slug>)`.
- External links: `[Descriptive text](https://...)`.
- Code blocks: always set a language, such as `sql`, `json`, `csharp`, `powershell`, or `text`. Without one, the site highlights the block as JavaScript.
- Menu paths: `**General ledger > Chart of accounts > Accounts > Main accounts**`.

## MDX pitfalls

Outside code, these break the build or the page:

| Avoid                                                   | Use instead                                               |
| ------------------------------------------------------- | --------------------------------------------------------- |
| `<LegalEntity>` or `<5`                                 | `` `<LegalEntity>` `` or "fewer than 5"                   |
| `{company}`                                             | `` `{company}` `` or `[company]`                          |
| `<!-- comment -->`                                      | No comments in articles                                   |
| `<https://example.com>`                                 | `[text](https://example.com)`                             |
| A line starting with `import` or `export`               | Capitalize the word or rephrase                           |
| `$100 to $200`                                          | `\$100 to \$200`, because paired `$` signs render as math |
| Components not listed in `components/MDXComponents.tsx` | Standard Markdown                                         |

`{company}` is especially easy to miss: the build succeeds and the page fails when opened.
