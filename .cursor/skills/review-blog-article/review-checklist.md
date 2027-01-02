# Review checklist

Use this checklist on the article under review. Flag only issues that would change how a Dynamics 365 practitioner reads or uses the post. Keep the author's voice.

## Language

- Typos, unfinished sentences, and duplicated paragraphs
- Spoken syntax that only works in conversation
- Avoided words from the style guide
- Register that turns promotional, chatty filler, or a greeting
- Dense noun stacks or long sentences that hide the point
- Paragraphs longer than the style guide range, unless a worked example needs it

## Structure and flow

- First 80 words: can a reader state the article's claim?
- One governing claim. Each H2 should serve it.
- Decision or architecture posts: if the purpose is a product recommendation, put it first. If the purpose is to show how an architect compares alternatives, including open source, the opening should state that evaluation problem. Do not force the preferred option into the first screen.
- Opinion posts: one question and one answer, not a tour of related topics
- How-to and migration posts: sequence first, then detail
- Series posts: one or two sentences of recap, then the new point
- Closing: next action, decision, or test. No intro restatement
- Transitions that jump, stall, or bury the point

## Formatting

- Frontmatter matches [mdx-format.md](../write-blog-article/mdx-format.md)
- No `#` heading. First body heading is `##`. No skipped levels
- `TOCInline` is present where the template requires it
- Title, summary, headings, bold, lists, and tables follow the style guide
- Internal `/blog/<slug>` links, image paths, and attachments exist
- Numbered citations match the References list, and every reference is cited
- MDX pitfalls: raw `<`, `{expressions}`, `$` pairs, unknown components
- Diagrams match the text, step numbers, and role names

## Completeness

- The file ends on a complete sentence and a real close
- Mentioned tricks, reasons, templates, and links are in the article
- No placeholders, TODOs, or notes to the author in the file
- Series terms match neighboring posts
- A comparison post names when to pick each option

## Facts

- Product names, menu paths, feature status, limits, and licensing claims
- Preview, deprecated, or removed features are labeled
- Prices and allowances have a source and a date when the article states them
- Opinions and architecture recommendations are marked as judgment, not as proven product facts
- Microsoft Learn is the source for Microsoft product claims. If the server is unavailable, say so and do not invent confirmation
