# Writing blog articles

The `write-blog-article` skill turns your notes into a blog article in `data/blog`. It follows the style of the published posts and uses Microsoft Learn to research and check facts. You review the draft in chat and approve it when it's ready.

## Before you start

1. Install the project dependencies with `yarn install`. See [Startup commands](./startup_commands.md).
2. Switch to the `develop` branch with `git switch develop`.
3. Make sure the Microsoft Learn MCP server is connected. If it isn't, add this entry under `mcpServers` in `~/.cursor/mcp.json`:

   ```json
   "microsoft-learn": {
     "url": "https://learn.microsoft.com/api/mcp"
   }
   ```

A connected Dynamics 365 Finance and Operations MCP server is optional. The skill only reads from it to confirm menu paths, form names, and entity names, and keeps its data out of articles.

## Start a new article

Open an agent chat in this repository, type `/write-blog-article`, and add your topic and notes. Asking in plain words, such as "Write a blog post about...", also starts the skill.

```text
/write-blog-article

Topic: Derived financial dimensions in Dynamics 365 Finance
Goal: Show finance consultants how to avoid mismatched dimensions
Keywords: derived financial dimensions, default financial dimensions
Notes:
- Teams ask users to enter both department and business unit, which causes mismatches
- My view: let the system derive the business unit from the department
- Keep the hierarchy simple and give one person ownership of it
- Example from a project: ...
```

Only the topic and notes are needed. The goal, keywords, and length are optional. Rough notes are fine. The result is best when they include:

- What the reader should take away.
- Your own opinion or recommendation.
- A real example from a project. The skill won't invent personal stories, so without one it uses an illustrative scenario.

If your notes are too thin, the agent asks a few questions first.

## What the agent does

1. Reads one or two similar published posts and looks for related posts to link to.
2. Researches the topic on Microsoft Learn. If the documentation contradicts your notes, it asks you how to proceed.
3. Writes the draft to `data/blog/<slug>.mdx` with `draft: true`.
4. Checks the facts against Microsoft Learn and validates the file with `yarn contentlayer2 build`.
5. Replies with the file path, a preview link, and anything you should check, such as unconfirmed claims or recommendations it added.

The agent may ask for permission to run `yarn contentlayer2 build` outside the sandbox. Allow it, because the command hangs inside the sandbox.

## Review and revise

Start the local site and open the preview link:

```bash
yarn dev
```

Drafts are visible locally and hidden on the live site.

Send feedback in the same chat, for example "Shorten the introduction and add a section on testing." The agent changes only what you ask for and checks the result again. In a later chat, name the file you want to revise.

You can also edit the file yourself. The agent keeps your edits. To see hand edits in the preview, run:

```bash
yarn contentlayer2 build
```

## Add images and attachments

Give the agent the path to a screenshot, diagram, or downloadable file and say where it belongs. It copies images to `public/static/images/blogs/<slug>/` and downloads to `public/static/attachments/`, then adds them to the article.

## Add diagrams

The agent adds Mermaid diagrams to new articles on its own, especially swimlane diagrams for business processes. You can also ask for a diagram, or type `/create-mermaid-diagram` and describe what it should show. The agent picks a suitable diagram type, such as a swimlane for a business process or an icon-based architecture diagram for a solution architecture, and adds it to the article as a `mermaid` code block.

All diagrams share the site's colors and font and adapt to light and dark mode. Readers can open them full screen and zoom in.

If you edit a diagram yourself, check it with `yarn check:diagrams` and then run `yarn contentlayer2 build`. Use the shared classes, such as `:::custom`, to color elements. Custom colors and styling stop the build.

## Write a series

Ask for a series and describe the parts you have in mind. The agent proposes an outline first. Once you agree, it drafts the parts in order and links them together.

To extend an existing series, name it: "Add a fifth part to the BPM for D365 series about..."

If you publish only some parts, links to the remaining drafts won't work on the live site. The agent points these out when you approve.

## Approve and publish

1. Tell the agent "Approved." It sets `draft: false` and uses today's date unless you chose another one.
2. Commit the article yourself, or ask the agent to "commit and push it to develop." Include:
   - The article in `data/blog/`
   - Any images and attachments
   - `app/tag-data.json`
3. Merge `develop` into `staging`, then `staging` into `main`, following your usual pull request flow.

## Update a published article

Name the post and describe the change. The agent keeps the URL and the original date and updates `lastmod`.

## Change how the skill writes

The skill's instructions are in `.cursor/skills/write-blog-article/`:

- [SKILL.md](../.cursor/skills/write-blog-article/SKILL.md): the workflow and research rules.
- [style-guide.md](../.cursor/skills/write-blog-article/style-guide.md): voice, structure, length, SEO, and reference posts.
- [mdx-format.md](../.cursor/skills/write-blog-article/mdx-format.md): the file template, headings, tags, and images.

The rules for diagrams are in `.cursor/skills/create-mermaid-diagram/`:

- [SKILL.md](../.cursor/skills/create-mermaid-diagram/SKILL.md): the workflow, type selection, and shared classes.
- [diagram-types.md](../.cursor/skills/create-mermaid-diagram/diagram-types.md): conventions and a template for each diagram type.

Edit these files to change the behavior for all future articles.

## Troubleshooting

- **`/write-blog-article` doesn't appear:** Check that this repository is open in the workspace, then start a new chat.
- **The preview shows an old version or a 404:** Run `yarn contentlayer2 build`.
- **The agent says Microsoft Learn is unavailable:** Check the MCP setup above, or let the agent use web search on learn.microsoft.com for this article.
- **The build fails with a Mermaid error:** Run `yarn check:diagrams` to see the file and line, then fix the diagram.
- **Warnings about `punycode` or `baseUrl`:** These are harmless.
