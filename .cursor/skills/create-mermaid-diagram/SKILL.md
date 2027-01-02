---
name: create-mermaid-diagram
description: Creates and revises Mermaid diagrams for Lopez Coll blog articles in data/blog, choosing the right diagram type and applying the shared house style, semantic classes, and legend. Use when the user asks for a diagram, flowchart, swimlane, process map, architecture diagram, sequence diagram, or roadmap in a blog post, or when an article being written needs one.
---

# Create a Mermaid diagram

Draw diagrams for blog articles that read clearly and share one look. Diagrams live as `mermaid` code blocks inside `data/blog/<slug>.mdx`. The content build turns them into SVG and adds the frame, the legend, and a full-screen view.

Read [diagram-types.md](diagram-types.md) before writing. It has the conventions and a tested template for each diagram type.

Run all commands from the repository root. Paths in backticks are relative to the repository root.

## Workflow

### 1. Understand the purpose

- Name the one question the diagram answers for the reader, such as "Who approves an invoice?" or "Which components move the data?"
- Collect the steps, components, or messages from the article and the user's notes. Use the same names and step numbers as the text.
- If the user gives an existing image, keep its content and meaning. Simplify the layout where that helps, and mention what you left out.
- Ask the user when the flow itself is unclear. Do not invent steps or components. When drafting a new article and only the owner of a step is missing, choose the most plausible role and report that assumption.

### 2. Choose the diagram type

Pick the type from the question the diagram answers.

| The reader asks                                                        | Use                             | Section                                                                             |
| ---------------------------------------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| Who does what in a business process, and where does work change hands? | `swimlane`                      | [Swimlane](diagram-types.md#swimlane)                                               |
| Which path do I take, or what happens next in a short flow?            | `flowchart`                     | [Simple flowchart](diagram-types.md#simple-flowchart)                               |
| Which components make up the solution, and how are they connected?     | `architecture` with grid layout | [Icon-based architecture diagram](diagram-types.md#icon-based-architecture-diagram) |
| Which messages do systems exchange, and in what order?                 | `sequenceDiagram`               | [Sequence diagram](diagram-types.md#sequence-diagram)                               |
| Which states can a record be in, and what moves it between them?       | `stateDiagram`                  | [State diagram](diagram-types.md#state-diagram)                                     |
| How are tables or entities related?                                    | `erDiagram`                     | [ER diagram](diagram-types.md#er-diagram)                                           |
| What happened, or will happen, in each phase?                          | `timeline`                      | [Timeline](diagram-types.md#timeline)                                               |
| When does each task run, and what overlaps?                            | `gantt`                         | [Gantt chart](diagram-types.md#gantt-chart)                                         |

- A process with one owner needs a simple flowchart. Use a swimlane when two or more roles take part.
- Use an icon-based architecture diagram to show structure and a sequence diagram to show order. When both matter, draw two diagrams.
- When an article compares architectures, give all of them one shared grid, consistent icons, and the same wording. See [Comparing several architectures](diagram-types.md#comparing-several-architectures).
- A list of facts or a comparison of options is usually clearer as a Markdown table.

Three more types suit special cases. Use them when the user asks or when the icon-based architecture diagram doesn't fit:

- [`flowchart` with grid layout](diagram-types.md#architecture-flowchart) when components need more text or dotted arrows.
- [`block`](diagram-types.md#block-diagram) for a tidy layered overview with few arrows, where one block spans several columns.
- [`C4Container`](diagram-types.md#c4-diagram) when the reader expects C4 notation.

Other Mermaid types, such as `pie`, `classDiagram`, and `mindmap`, are not supported and fail the build.

### 3. Draft

Start from the template for the chosen type. Put the block directly after the paragraph that introduces it.

````md
```mermaid caption="Order intake from the web shop to Dynamics 365"
flowchart LR
  accTitle: Order intake
  accDescr: The web shop sends orders through Logic Apps to Dynamics 365.

  shop("Web shop"):::external --> flow("Logic Apps"):::custom --> erp("Dynamics 365"):::erp
```
````

- `caption` is optional. It appears below the frame. Use single quotes around it when the text contains double quotes.
- `accTitle` names the diagram for screen readers and titles the full-screen view. `accDescr` summarizes the content in one to three sentences. Include both.
- Leave a blank line before and after the block.

### 4. Validate

```bash
yarn check:diagrams data/blog/<slug>.mdx
```

The command renders each diagram with the same code the build uses. It prints the size of each diagram and reports errors, warnings, and oversized diagrams. Without a file it checks every article and the templates in this skill. It also accepts a standalone `.mmd` file, which is handy for trying out a layout.

Fix every error. Fix warnings unless there is a good reason to keep them.

### 5. Review in the browser

Run `yarn contentlayer2 build` outside the sandbox, then open `http://localhost:3000/blog/<slug>` with `yarn dev` running.

Look at each diagram in dark and light mode, at desktop width and at a phone width of about 390px, and in the full-screen view. Adjust placement, spacing, and labels until the diagram passes the [quality checklist](#quality-checklist). Rebuild after each change.

### 6. Report

Tell the user which type you chose and why, where the diagram sits, and anything you simplified or assumed.

## Shared rules

### Styling

The house style sets all colors, fonts, and spacing. Express meaning with the classes below.

The build rejects `classDef`, `style`, `linkStyle`, raw colors, `click` links, links inside labels, icons outside icon-based architecture diagrams, and theme settings such as `theme`, `themeVariables`, `look`, and `fontFamily`. Only the layout settings listed in [diagram-types.md](diagram-types.md#allowed-settings) are accepted.

### Classes

Process classes:

| Class       | Color  | Meaning                                     | Default legend      |
| ----------- | ------ | ------------------------------------------- | ------------------- |
| `automated` | Blue   | The system does the work                    | Automated step      |
| `manual`    | Orange | A person does the work                      | Manual step         |
| `mixed`     | Tan    | Either a person or the system does the work | Automated or manual |

Architecture classes:

| Class        | Color          | Meaning                                    | Default legend        |
| ------------ | -------------- | ------------------------------------------ | --------------------- |
| `standard`   | Blue           | A ready-made product or cloud service      | Standard service      |
| `erp`        | Navy           | Standard Dynamics 365 or ERP functionality | Standard ERP          |
| `custom`     | Purple, dashed | Something built for this solution          | Custom component      |
| `opensource` | Teal           | An open-source component                   | Open-source component |
| `human`      | Orange         | A screen or step where a person works      | Human interaction     |
| `external`   | Neutral gray   | A party or system outside the solution     | External party        |
| `storage`    | Slate          | A database, file store, or queue           | Data storage          |
| `interface`  | Gold           | An API, data entity, or other entry point  | Integration interface |

Apply a class inline or on a later line:

```text
review("Review exceptions"):::manual
class receive, extract automated
```

- `custom` is the only class that combines with another. The element keeps the other color and gets a dashed border. Write the second class on its own line, because `a:::human:::custom` is a syntax error: `a("Staging"):::human` and then `class a custom`.
- Put `class` lines after the elements they refer to. They work for nodes, groups, states, and entities.
- Sequence, block, icon-based architecture, and C4 diagrams use their own syntax. See their sections in [diagram-types.md](diagram-types.md).
- Use classes only when the distinction matters. A simple flow often needs none.
- Aim for five classes or fewer per diagram. `automated` and `standard` share a color, and so do `manual` and `human`, so don't mix those pairs in one diagram.
- Keep the meaning of each class the same across all diagrams in an article.

### Legend

The legend lists every class the diagram uses. Change its wording with comments inside the diagram:

```text
%% legend erp: Standard F&O
%% legend human+custom: Custom review screen
%% legend solid: Invoice data
%% legend dotted: Original PDF
```

- A combined element adds both of its classes to the legend. Give the combination its own wording, such as `human+custom`, to show it as one entry.
- Arrow entries appear only when you give them wording. `solid` works in all types with arrows. `dotted` works in all of them except icon-based architecture and C4 diagrams, and `thick` works in flowcharts, swimlanes, and block diagrams.
- Gantt charts accept `done`, `active`, and `crit`. Timelines have no legend.
- `%% legend off` hides the legend.

### Size

The diagram area is **820px** wide on desktop.

- Up to 820px, the diagram shows at full size.
- From 821px to 960px, it shrinks slightly to fit.
- Above 960px, readers scroll sideways even on desktop.
- On tablets and small laptops the column is narrower. Diagrams up to 820px still shrink to fit there.
- Above 1400px in height, consider splitting the diagram.

What fits in 820px:

| Type                         | Fits comfortably                |
| ---------------------------- | ------------------------------- |
| Swimlane, top to bottom      | 3 lanes, or 4 with short labels |
| Flowchart, left to right     | 4 boxes                         |
| Icon-based architecture      | 4 columns                       |
| Grid architecture flowchart  | 4 columns inside a group        |
| Sequence diagram             | 4 participants                  |
| State diagram, left to right | 3 states                        |
| ER diagram                   | 2 entities side by side         |
| Timeline, left to right      | 5 periods                       |

To save width, shorten labels first, then reduce gaps, then move content to another row or switch to a top-to-bottom layout. On phones, diagrams keep a readable size and scroll sideways.

### Labels

- Keep labels to two to five words and use sentence case.
- Wrap flowchart labels in double quotes. Use `<br/>` for a deliberate line break and `<b>` for bold text. Other HTML is not rendered.
- Leave titles out of the drawing. The caption and `accTitle` cover that.
- Put explanations in the caption or the surrounding text.
- Use short ids such as `review`. Avoid `end` as an id, because it closes a group.

## Quality checklist

- The diagram type matches the question it answers.
- The main flow runs in one direction, top to bottom or left to right.
- Arrows don't cross, or cross only where it can't be avoided. No arrow runs through a label.
- Labels are short, fit on one or two lines, and match the wording in the article.
- Boxes that belong together line up and have even spacing.
- In architecture diagrams, logos mark specific Microsoft products and line icons mark everything else. See [Choosing between logos and line icons](diagram-types.md#choosing-between-logos-and-line-icons).
- Every color has a meaning, and the legend explains it.
- The diagram is 820px wide or less.
- `accTitle`, `accDescr`, and a caption are present.
- `yarn check:diagrams` passes.
- The diagram looks right in the browser in both themes and on a phone.

## Change the house style

If a diagram needs something the house style can't do, tell the user. Change the shared code only when they ask.

- `lib/mermaid/theme.mjs`: sizes, spacing, and default Mermaid settings.
- `lib/mermaid/classes.mjs` and `css/mermaid.css`: classes, default legend text, and colors.
- `lib/mermaid/validate.mjs`: supported types and allowed settings.
- `lib/mermaid/layout.mjs`, `lib/mermaid/lane-grid.mjs`, `lib/mermaid/lanes.mjs`, `lib/mermaid/block-grid.mjs`, and `lib/mermaid/arch-grid.mjs`: layout adjustments.
- `lib/mermaid/icons.mjs`: line icons for architecture diagrams.
- `lib/mermaid/logos/`: product logos for architecture diagrams. Its `README.md` explains how to add one.

After changing these files, run `yarn contentlayer2 build --clearCache`. A normal build reuses cached diagrams.
