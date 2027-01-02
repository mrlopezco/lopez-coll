---
name: write-blog-article
description: Researches, drafts, validates, revises, and approves blog articles for the Lopez Coll blog as MDX files in data/blog, matching the style guide and using the Microsoft Learn MCP server for research and fact-checking. Use when the user asks to write, draft, outline, revise, edit, or approve a blog post, article, or post series.
---

# Write a blog article

Write articles for Ignacio Lopez Coll's blog that follow the style guide. Recent practitioner posts are the voice and structure model. Older published posts are fact sources, not drafting templates. Do not rewrite published posts unless the user asks.

Read both guides before writing:

- [style-guide.md](style-guide.md): audience, voice, structure, frameworks, SEO, sources, and reference posts.
- [mdx-format.md](mdx-format.md): file template, frontmatter, components, and MDX pitfalls.

After a draft or revision, run the [review-blog-article](../review-blog-article/SKILL.md) skill unless the user asked to skip review.

Run all commands from the repository root. Paths in backticks are relative to the repository root.

Choose the workflow that fits the request:

- New article: follow [Draft a new article](#draft-a-new-article).
- Several connected articles, or a new part of an existing series: follow [Write a series](#write-a-series).
- Feedback on a draft or changes to a published post: follow [Revise an article](#revise-an-article).
- Approval: follow [Approve an article](#approve-an-article).

## Draft a new article

### 1. Understand the brief

Take the topic and notes from the user. A goal and keywords are optional.

- If the user gave no keywords, choose two to four specific search phrases a Dynamics 365 practitioner would use, and list them in the review message.
- If the notes are too thin to show the user's angle or opinion, ask a few focused questions in one round before writing. Ask what the reader should take away, what the user thinks about it, and whether they have a real project example.
- If the notes are sufficient, start working without further questions.
- Write the article's claim in one sentence before drafting. Choose the article type and framework from the style guide.

### 2. Study existing posts

- Pick the article type in the style guide and read one or two of its reference posts in full. Match voice and pacing from recent practitioner posts. Follow this guide for structure, even if an older post does it differently.
- Scan the titles and summaries in `data/blog` for related posts. Note any overlap with the new topic and any posts worth linking to.
- Collect the tags already in use with `rg -N --no-filename '^tags:' data/blog`.
- Read `data/authors/default.mdx` for the author's background.

### 3. Research

For every article that touches a Microsoft product, research the topic with the Microsoft Learn MCP server. See [Microsoft Learn MCP server](#microsoft-learn-mcp-server).

If Microsoft Learn contradicts the user's notes, stop and ask the user how to handle it before drafting that part.

### 4. Draft

Write the article to `data/blog/<slug>.mdx` using the template in the format guide, with `draft: true` and today's date. Never overwrite an existing file.

Keep placeholders, notes to the user, and image suggestions out of the file. Put them in the review message.

Put the article's claim in the opening. If the article compares options, include the decision rule later in the post. Do not open an architecture comparison with a product pick when the user's purpose is to show how an architect evaluates native, Azure, and open-source options.

Add Mermaid diagrams on your own initiative, wherever they help the reader. See [Diagrams](#diagrams).

You may fill in the explanation, steps, and limitations around the user's points. Keep track of any recommendation you added that goes beyond their notes.

### 5. Validate

Run these checks after the first draft and after every revision.

**Facts.** Check every factual claim about a Microsoft product against Microsoft Learn, as described below. After a revision, check the claims that changed or were added.

**Format.** Run:

```bash
yarn prettier --write data/blog/<slug>.mdx
yarn contentlayer2 build
```

- `yarn contentlayer2 build` catches frontmatter and MDX errors and refreshes `app/tag-data.json`. Fix any error and run it again until it reports `Generated N documents`.
- If the article has Mermaid diagrams, run `yarn check:diagrams data/blog/<slug>.mdx` first.
- The warnings about `punycode` and `compilerOptions.baseUrl` are harmless.
- Run `yarn contentlayer2 build` outside the sandbox from the start. Inside the sandbox it hangs after the `baseUrl` warning.
- Contentlayer does not catch unknown components or `{expressions}` that are valid JavaScript. Both break the page when it renders, so check for them by hand.

**Content.** Confirm that:

- The first heading is `##`, no heading level is skipped, and there is no `#` heading.
- Each keyword, or a natural variation of it, appears in plain text.
- None of the avoided words from the style guide appear.
- Every personal anecdote comes from the user's notes or a published post.
- Every `/blog/<slug>` link, image path, and attachment path points to an existing file.
- Every numbered citation has a matching entry in the References list, and every entry is cited.
- The length fits the user's request or the range in the style guide.
- Every business process that involves several roles has a swimlane diagram, and the diagrams match the text.

**Self-check.** Run the pre-publish self-check in the style guide. Fix what the draft itself can fix: a buried opening, a missing decision rule, a recap close, withheld material, unfinished sentences, and duplicated paragraphs.

### 6. Hand off to review

Unless the user asked to skip review, follow [review-blog-article](../review-blog-article/SKILL.md). Do not apply review fixes until the user chooses which finding IDs to implement. Do not set `draft: false`.

Then reply briefly with:

- The file path and the preview URL `http://localhost:3000/blog/<slug>`, which needs `yarn dev` running.
- The keywords used, if you chose them.
- Claims you could not confirm, recommendations you added, and any overlap with existing posts.
- The diagrams you added and any assumptions you made in them, such as which role owns a step.
- Places where a real example or a screenshot would help.
- The review findings, and a request for which finding IDs to implement, or for feedback or approval.

The user previews drafts with `yarn dev`. That server does not rebuild content on its own, so always run `yarn contentlayer2 build` after changing an article. The running preview then picks up the change. If the user edits the file by hand, they need to run the same command.

## Diagrams

Use Mermaid diagrams as much as the content supports. Don't wait for the user to ask for them. Look for suitable places in every new article and draw them with the [create-mermaid-diagram](../create-mermaid-diagram/SKILL.md) skill, which sets the diagram type, style, and conventions.

- **Business processes come first.** Whenever an article explains a business process that involves two or more roles or departments, draw it as a swimlane diagram. Give each role its own lane and put automated steps in the lane of the role that owns them. If the notes don't say who owns a step, choose the most plausible role and mention that assumption in the review message.
- Draw solution architectures and integrations as icon-based architecture diagrams. When an article compares several, give them one shared layout.
- Also look for decisions, status lifecycles, data models, and project plans that a diagram would make clearer.
- Prefer Mermaid for any new diagram. Keep screenshots and images the user provides as images.
- Each diagram should explain something the reader would otherwise have to piece together. Skip diagrams that only repeat a short list, and keep comparisons in tables.
- Keep the explanation in the text, so the article still makes sense without the diagram.

## Microsoft Learn MCP server

The Microsoft Learn MCP server is a required source for every article that touches a Microsoft product, including Dynamics 365, Power Platform, Azure, Azure DevOps, Fabric, and Copilot. Do not rely on memory for product facts. Find the server by its tools:

- `microsoft_docs_search`: find relevant pages. Run several focused searches, one per concept.
- `microsoft_docs_fetch`: read the full page for the sources you rely on. Always fetch the page before writing steps, prerequisites, limitations, or configuration details.
- `microsoft_code_sample_search`: find official code examples when the article includes code.

Use it twice:

1. **Research** before drafting, to understand the feature and check the user's notes.
2. **Validation** after drafting and after revisions. Check feature and product names, menu paths, field and entity names, behavior, limits, licensing claims, and whether a feature is in preview, deprecated, or removed. Compare against the pages you fetched, and search again for any claim they don't cover.

Rules:

- If Microsoft Learn contradicts the user's notes, quote both and ask the user how to handle it. Do not silently change their point.
- List claims you cannot confirm in the review message. Opinions and advice do not need a source.
- Only use Microsoft Learn links that the server returned or that you fetched successfully. Remove the `#anchor` unless it points to a specific section the reader needs. Links with or without `/en-us/` both work.
- Explain the material in the author's own words. Do not copy documentation text.
- If the server is unavailable, tell the user before continuing. Offer to continue with web search limited to `learn.microsoft.com`, and wait for their answer. The public endpoint is `https://learn.microsoft.com/api/mcp`.

### Dynamics 365 environment (optional)

If a Dynamics 365 Finance and Operations MCP server is connected, you may use it to confirm menu paths, form names, and data entity names.

- Use read-only tools only, such as `form_find_menu_item`, `data_find_entity_type`, and `data_get_entity_metadata`.
- Never create, update, or delete data, invoke actions, or change forms.
- Never put records, company names, user names, or environment URLs from that environment into an article.

## Write a series

1. Agree on an outline with the user before drafting: the series name, and the working title and main point of each part.
2. Choose all slugs up front so the parts can link to each other.
3. Draft the parts in order, following the workflow above and the series guidance in the style guide. Set the same `postseries` value in every part and number them with `postseries_sequence`.
4. Present the drafts for review together, or one at a time if the user prefers.

When adding a part to an existing series, read the earlier parts first, reuse the exact `postseries` value, and continue the numbering. Offer to add a forward link in the previous part. Treat that as a revision of the previous part.

A link to a part that is still a draft is broken in production. When the user approves only some parts, point out those links and ask whether to hold them back.

## Revise an article

1. Reread the file from disk. The user may have edited it by hand.
2. Change only what the feedback asks for. Keep the rest of the text, the user's own edits, the voice, and the SEO focus.
3. Keep the title and summary unless the feedback affects them. Update any diagram the change affects.
4. Run the validation checks and report what changed.
5. Unless the user asked to skip review, run [review-blog-article](../review-blog-article/SKILL.md) and wait for the user to choose findings before applying review fixes.

For a published post (`draft: false`):

- Keep the filename, even if the title changes, so existing links keep working.
- Keep `date` and `draft: false`, and set `lastmod` to today's date.
- Keep existing frontmatter fields, images, and attachments unless asked to change them.

For a draft, you may rename the file when the title changes. Update its image folder and any links to it.

## Approve an article

When the user approves a draft:

1. Confirm the article has been reviewed, unless the user said to skip review. If it has not been reviewed, run [review-blog-article](../review-blog-article/SKILL.md) first and wait for the user.
2. Set `draft: false`.
3. Set `date` and `lastmod` to today's date, unless the user chose a specific date.
4. Run `yarn contentlayer2 build`.
5. Confirm that the article is ready and that it has not been committed.

Commit or push only when the user asks. Work on the `develop` branch, and include only the article, its images and attachments, and `app/tag-data.json`. A local build also counts drafts in `app/tag-data.json`. If other drafts exist, mention that before committing.
