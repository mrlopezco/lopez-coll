# Style guide

This guide defines how new and revised posts in `data/blog` should be written. For headings, formatting, SEO, and sources, follow this guide and the format guide, even where an older published post does it differently.

Give more weight to recent practitioner posts as models for voice, pacing, and structure:

- BPM for D365 series
- `data/blog/a-functional-architect-s-guide-to-azure-for-dynamics-365-fo.mdx`
- `data/blog/a-faster-way-to-query-work-items-in-azure-devops-that-i-wish-i-knew-sooner.mdx`
- An unpublished architecture draft such as `data/blog/ap-invoice-automation-dynamics-365-finance.mdx`, once it is approved

Treat 2023 tutorials as fact sources. Do not use them as voice or structure models.

Do not rewrite published posts to match this guide unless the user asks.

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
- Write finished English. Avoid spoken constructions that only work in conversation, leftover non-English syntax, and unfinished sentences.

### Words to avoid

Avoid promotional and generic AI phrasing: "game-changing", "unlock", "master", "skyrocket", "revolutionize", "synergy", "leverage", "delve", "in today's fast-paced world". Technical terms that contain these words, such as "master data" or "master planning", are fine.

Do not use emojis or hashtags.

## Experience and examples

- Take personal anecdotes, client stories, and career details only from the user's notes or from published posts. Never invent them.
- General observations that fit the author's role are fine, for example "On most projects I see..." when the notes support it.
- When no real example is available, use an illustrative scenario and present it as one: "Let's make this real. Imagine we need to integrate Dynamics 365 F&O with a third-party payment provider."
- Do not name clients or include details that identify them unless the user asks for it.

## Structure

1. **Opening.** Two to four paragraphs without a heading. Put the article's claim in the first screen. A scanning reader should know the article's point from the first 80 words. The claim may be a recommendation, a method, or a problem. Do not force a product pick into the opening when the article's purpose is to show how an architect evaluates alternatives.
2. **Body.** Usually three to six chapters with descriptive headings. Add subsections only when a chapter needs them. Every chapter must serve the article's one governing claim.
3. **Closing.** End on a next action, a decision, or a test the reader can run. Do not restate the introduction. Do not send the reader to the comments to finish the article.

The page already invites readers to comment below every article, so a closing call for comments is optional.

If the article mentions a trick, reason, template, or link, include it in the article. Do not withhold useful material.

When the article compares options, state a decision rule: when to pick each option, and which constraint flips the choice. "Discuss with the team" is not a decision rule.

**Length.** Most articles run 1000 to 1500 words. A quick tip can be 400 to 800 words, and a detailed guide can reach 2000 or more. A detailed architecture comparison may run longer when the comparison needs it. Follow the user's requested length when they give one.

## Article types, frameworks, and reference posts

Pick one article type and one matching framework. Write the claim in one sentence before drafting.

### Technical or architecture guide

- `data/blog/a-functional-architect-s-guide-to-azure-for-dynamics-365-fo.mdx`
- `data/blog/chart-of-accounts-for-dynamics-erp-projects.mdx`
- `data/blog/ap-invoice-automation-dynamics-365-finance.mdx` (architecture comparison; use once approved)

Framework: trade-off / decision post.

- Open with the article's claim. If the purpose is to recommend one option, put that recommendation first. If the purpose is to show how an architect compares native Microsoft, Azure, and open-source options, open with that evaluation problem and keep the preferred starting point for the end.
- Explain who the guide is for, then the shared process or concepts.
- Compare options on the same criteria.
- Give a clear recommendation and the decision rule for each choice.
- Use tables for structured data such as account numbers or comparisons.
- Close with the recommendation, its conditions, or what to test next.

### How-to or tip

- `data/blog/a-faster-way-to-query-work-items-in-azure-devops-that-i-wish-i-knew-sooner.mdx`
- `data/blog/microsoft-excel-add-in-for-dynamics-365.mdx` (facts and screenshots only; not a structure model)

Framework: playbook. Put the sequence first, then the detail.

- Start with the everyday frustration and the solution.
- List the steps the reader will follow.
- Walk through one example. Mention limitations.
- Screenshots usually sit right after the step they illustrate.

### Migration or procedure guide

Use the same playbook framework as a how-to. State the trigger, owners, sequence, and done-criteria before module-level detail.

### Opinion or leadership

- `data/blog/your-role-is-changing-and-you-need-to-act-fast.mdx`
- `data/blog/your-process-maps-will-die-after-go-live-unless-you-do-this.mdx`
- `data/blog/estimating-large-dynamics-implementations.mdx` (topic only; do not copy its recap close)

Framework: SCQA (Situation, Complication, Question, Answer) or PREP (Point, Reason, Example, Point). Keep one governing claim.

- Personal and direct. Mostly prose, with few lists and little or no bold.
- Build the argument on the author's experience.
- End with practical advice the reader can act on.

### News or announcement

- `data/blog/exciting-times-in-the-community.mdx` (item-per-chapter shape only)

Short chapters, one per item, each with the author's take and a link to the source. Open with why the set of items matters, not a greeting.

### Series

The four "BPM for D365" posts:

- `data/blog/the-most-overlooked-secret-to-a-successful-erp-implementation-business-process-management.mdx`
- `data/blog/from-chaos-to-clarity-a-practical-guide-to-bpmn-2-0-for-your-dynamics-365-project.mdx`
- `data/blog/your-process-maps-will-die-after-go-live-unless-you-do-this.mdx`
- `data/blog/a-practical-d365-implementation-methodology-the-process-first-approach.mdx`

## Series guidance

- Each part must stand on its own while building on the earlier parts.
- Open with one or two sentences that place the part in the series and link to the earlier parts, then state the new point.
- Do not recap earlier parts in a full paragraph of titles.
- Close with a sentence that previews the next part and links to it.
- Link to other parts using their full title.
- Keep terminology, scenarios, and examples consistent across all parts.
- Do not repeat explanations from earlier parts. Refer back to them.

## Pre-publish self-check

Run this check before asking the user for feedback:

1. **First 80 words.** Can a reader say the article's claim without scrolling? For an architecture comparison, that claim may be the evaluation method, not the final product choice.
2. **One sentence test.** Every H2 earns its place against the article's one claim.
3. **Decision rule.** If the post compares options, it says when to pick each one.
4. **No withheld goods.** Tricks, reasons, templates, and links mentioned in the post are in the post.
5. **Close on action.** The last section says what to do, test, or decide next.
6. **Finish the file.** No cut-off sentences, duplicated paragraphs, or title-repeating first heading.
7. **Spoken English pass.** Opening and one technical paragraph read as finished prose.
8. **Series and references.** Recap is short. Terms match neighboring posts. Every citation is used, and every used source is listed.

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
