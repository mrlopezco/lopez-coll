---
name: review-blog-article
description: Reviews a Lopez Coll blog article in data/blog for language, structure, formatting, completeness, and Microsoft product facts, then reports numbered findings and waits for the user to choose which fixes to implement. Use when the user asks to review, proofread, edit, or pre-publish a blog post, or when the writer skill finishes a draft or revision.
---

# Review a blog article

Review one article in `data/blog` before it is published or republished. This skill is independent of the writer. It reports findings. It does not rewrite the file during the review.

Read these files before reviewing:

- The article itself, reread from disk
- [style-guide.md](../write-blog-article/style-guide.md)
- [mdx-format.md](../write-blog-article/mdx-format.md)
- [review-checklist.md](review-checklist.md)

Run all commands from the repository root. Paths in backticks are relative to the repository root.

## Scope

- Review the article the user named, or the draft the writer just finished.
- Do not review or edit any other `.mdx` file unless the user asks.
- Do not change `draft`, `date`, or any article text during the review pass.
- Do not approve, commit, or publish.

## Review pass

1. Identify the article type and the one claim a reader should be able to repeat.
2. Work through [review-checklist.md](review-checklist.md): language, structure and flow, formatting, completeness, and facts.
3. For Microsoft product claims, re-check with the Microsoft Learn MCP server. Search, then fetch the pages you rely on. List claims you cannot confirm. Do not silently change the author's opinion.
4. If Microsoft Learn contradicts a product claim, quote both and flag it. Do not edit the article.
5. You may run read-only checks such as `yarn check:diagrams data/blog/<slug>.mdx`. Do not run `yarn prettier --write` during the review pass.
6. Report findings in the output format below.
7. Stop and ask which finding IDs to implement. Wait for the user's choice.

## Output format

Reply with:

- Article path, `draft` status, and a one-line verdict
- Numbered findings. Each finding includes:
  - ID, such as `R1`
  - Severity: `must-fix`, `should-fix`, or `optional`
  - Location: heading or line range
  - Quote from the article
  - Why it matters
  - Proposed fix, as a short rewrite, outline, or exact replacement
- A short list of strengths to keep
- The question: which finding IDs should be implemented?

Keep proposed fixes specific enough to apply later. Do not apply them in this pass.

## After the user chooses

When the user names finding IDs, or says to apply all must-fix items:

1. Reread the article from disk.
2. Apply only the chosen findings. Keep the rest of the text, the author's voice, and the SEO focus.
3. Keep `draft: true` unless the user also asked to approve.
4. If the article has Mermaid diagrams and a chosen fix changed one, run `yarn check:diagrams data/blog/<slug>.mdx`.
5. Run:

```bash
yarn prettier --write data/blog/<slug>.mdx
yarn contentlayer2 build
```

- Fix any format error and run the build again until it reports `Generated N documents`.
- Run `yarn contentlayer2 build` outside the sandbox from the start. Inside the sandbox it hangs after the `baseUrl` warning.
- The warnings about `punycode` and `compilerOptions.baseUrl` are harmless.

6. Report what changed, what was left unchanged, and that the article is still a draft unless the user asked to approve it.

If the user chooses no findings, leave the file unchanged.
