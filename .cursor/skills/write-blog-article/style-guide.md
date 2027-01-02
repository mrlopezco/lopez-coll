# Style guide

This guide summarizes how the published posts in `data/blog` are written. Read the reference posts for the article type before drafting, and use them as the model for voice, pacing, and flow. Give more weight to recent posts. For headings, formatting, SEO, and sources, follow this guide and the format guide, even where an older post does it differently.

## Audience and purpose

Readers are Microsoft Dynamics 365 consultants, solution architects, project managers, developers, and business users. They come for practical guidance on implementations, functionality, and project leadership.

Every article should give them something they can use: concrete advice, steps to follow, or a perspective worth thinking about. Assume the reader knows the basics of ERP projects.

## Author and voice

The author is Ignacio Lopez Coll, a senior Dynamics 365 solution architect who has worked with the product since Dynamics AX 4.0. His background is in finance, international enterprise implementations, and keeping finance consistent across business processes. `data/authors/default.mdx` has the full profile.

- Write in the first person, as one practitioner talking to another. Address the reader as "you".
- Take a position. Say what the author recommends and why, including the trade-offs.
- Use plain words and mostly short sentences. Keep the technical terms practitioners use, and explain uncommon ones briefly.
- Keep paragraphs to one to four sentences. An occasional one-line paragraph works for emphasis.
- Use rhetorical questions and short fragments now and then, such as "Why? Because..." or "Honestly? It shouldn't be." A few per article is enough.
- Use an analogy when it makes a hard concept easier.
- Keep the user's own phrasing and opinions from their notes where they work well.

### Words to avoid

Avoid promotional and generic AI phrasing: "game-changing", "unlock", "master", "skyrocket", "revolutionize", "synergy", "leverage", "delve", "in today's fast-paced world". Technical terms that contain these words, such as "master data" or "master planning", are fine.

Do not use emojis or hashtags.

## Experience and examples

- Take personal anecdotes, client stories, and career details only from the user's notes or from published posts. Never invent them.
- General observations that fit the author's role are fine, for example "On most projects I see..." when the notes support it.
- When no real example is available, use an illustrative scenario and present it as one: "Let's make this real. Imagine we need to integrate Dynamics 365 F&O with a third-party payment provider."
- Do not name clients or include details that identify them unless the user asks for it.

## Structure

1. **Opening.** Two to four paragraphs without a heading. Set up a problem the reader recognizes and say what the article covers.
2. **Body.** Usually three to six chapters with descriptive headings. Add subsections only when a chapter needs them.
3. **Closing.** A short takeaway or next step. It can have its own heading, such as "Why This Is a Better Way to Work", or follow the last chapter directly.

The page already invites readers to comment below every article, so a closing call for comments is optional.

**Length.** Most articles run 1000 to 1500 words. A quick tip can be 400 to 800 words, and a detailed guide can reach 2000 or more. Follow the user's requested length when they give one.

## Article types and reference posts

### Technical or architecture guide

- `data/blog/a-functional-architect-s-guide-to-azure-for-dynamics-365-fo.mdx`
- `data/blog/chart-of-accounts-for-dynamics-erp-projects.mdx`

Explain who the guide is for, introduce the core concepts, then apply them in concrete scenarios or worked examples. Give a clear recommendation for each decision. Use tables for structured data such as account numbers or comparisons.

### How-to or tip

- `data/blog/a-faster-way-to-query-work-items-in-azure-devops-that-i-wish-i-knew-sooner.mdx`
- `data/blog/microsoft-excel-add-in-for-dynamics-365.mdx`

Start with the everyday frustration, introduce the solution, and walk through one example step by step. Mention limitations. Screenshots usually sit right after the step they illustrate.

### Opinion or leadership

- `data/blog/the-evolution-of-the-solution-architect-in-d365-fo-implementations.mdx`
- `data/blog/your-role-is-changing-and-you-need-to-act-fast.mdx`
- `data/blog/estimating-large-dynamics-implementations.mdx`

Personal and direct. Mostly prose, with few lists and little or no bold. Build the argument on the author's experience and end with practical advice.

### News or announcement

- `data/blog/exciting-times-in-the-community.mdx`

Short chapters, one per item, each with the author's take and a link to the source.

### Series

The four "BPM for D365" posts:

- `data/blog/the-most-overlooked-secret-to-a-successful-erp-implementation-business-process-management.mdx`
- `data/blog/from-chaos-to-clarity-a-practical-guide-to-bpmn-2-0-for-your-dynamics-365-project.mdx`
- `data/blog/your-process-maps-will-die-after-go-live-unless-you-do-this.mdx`
- `data/blog/a-practical-d365-implementation-methodology-the-process-first-approach.mdx`

## Series guidance

- Each part must stand on its own while building on the earlier parts.
- Open with one or two sentences that place the part in the series and link to the earlier parts.
- Close with a sentence that previews the next part and links to it.
- Link to other parts using their full title.
- Keep terminology, scenarios, and examples consistent across all parts.
- Do not repeat explanations from earlier parts. Refer back to them.

## Formatting

- Use bullet lists for parallel points, numbered lists for steps, and tables for structured comparisons. Keep the rest as prose.
- Use bold mainly for list labels (`- **Clear Ownership:** ...`), menu paths, and buttons (`**General ledger > Ledger setup**`). Avoid bolding whole sentences or scattered terms.
- Use italics sparingly, for the occasional emphasized word.
- Put code, queries, and prompts in fenced code blocks.
- Use Mermaid diagrams generously to explain processes, architectures, and plans. Show business processes with several roles as swimlane diagrams.

## SEO

- **Keywords.** Target specific phrases practitioners search for. Work each one into the text naturally and use normal variations. Never bold, italicize, quote, or put backticks around a keyword to highlight it.
- **Title.** Clear and concise, with the main keyword near the start. Aim for about 70 characters or fewer. The title must describe what the article delivers.
- **Summary.** One or two short sentences, with the main point first. It appears under the title and is used as the meta description, so keep it around 200 characters or fewer.
- **Headings.** Describe what the chapter covers, so the table of contents makes sense on its own.
- **Internal links.** Link to related posts on this blog where they genuinely help the reader.

## Sources

- With one to three sources, link them inline with descriptive link text: "You can learn more in the [financial dimensions documentation](https://learn.microsoft.com/...)."
- With more sources, cite them in the text as `[1]`, `[2]` and end the article with a `## References` chapter. Number sources in the order they first appear.

```markdown
## References

1. [Business events in finance and operations overview](https://learn.microsoft.com/en-us/dynamics365/fin-ops-core/dev-itpro/business-events/home-page) - Microsoft Learn
2. [Compare Azure messaging services](https://learn.microsoft.com/en-us/azure/service-bus-messaging/compare-messaging-services) - Microsoft Learn
```
