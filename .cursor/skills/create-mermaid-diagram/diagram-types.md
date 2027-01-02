# Diagram types

Each section gives the conventions for one type and a template that passes `yarn check:diagrams`. The shared rules for classes, legends, and size are in [SKILL.md](SKILL.md#shared-rules).

The site uses Mermaid 13. Some older syntax from online examples no longer applies, so start from these templates.

## Swimlane

Use for a business process that involves two or more roles. The conventions follow the [BPMN guide on the blog](../../../data/blog/from-chaos-to-clarity-a-practical-guide-to-bpmn-2-0-for-your-dynamics-365-project.mdx).

### Shapes

| Element     | Syntax                            | Notes                                                                  |
| ----------- | --------------------------------- | ---------------------------------------------------------------------- |
| Start event | `start((" "))`                    | Small circle with a thin border. Keep the space inside the quotes.     |
| End event   | `done(((" ")))`                   | Small circle with a thick border.                                      |
| Task        | `create("Create purchase order")` | Rounded rectangle. Verb plus noun.                                     |
| Gateway     | `valid{"Valid?"}`                 | Diamond. A closed question.                                            |
| Subprocess  | `pay[["Run payment process"]]`    | Rectangle with double sides. Stands for a process described elsewhere. |

### Conventions

- Each lane is a human role or department, such as "AP clerk" or "Purchasing". Systems don't get lanes. Place an automated task in the lane of the role that owns it.
- Every process has one start event and at least one end event. Every path reaches an end event.
- Leave events and gateways without a class. They get their own colors.
- Label tasks with a verb and a noun. Add a step number, as in `"2. Extract invoice data"`, when the article numbers its steps.
- Ask a closed question in each gateway and label the outgoing arrows `Yes` and `No`.
- Use `automated`, `manual`, and `mixed` to show who does the work.
- Keep it simple. If the diagram needs more than about 15 elements, move detail into a subprocess or a second diagram.

### Layout

- Use `swimlane TB`, which puts lane titles on top. `swimlane LR` suits only very short processes.
- Declare each lane as a top-level `subgraph` and declare every node inside its lane. Lanes appear in the order you declare them, so put lanes that exchange work next to each other.
- Write the arrows after the lanes, in the order the process runs. An arrow back to an earlier step counts as a loop.
- The main path runs straight down each lane. At a gateway, the `Yes` path continues down and other branches go to the side.
- A handoff to another lane stays on the same row when that row is free.
- A lane with a side branch is about twice as wide. Keep labels short when such a lane shares the diagram with two others.
- Grid layout is not available in swimlanes. Avoid nesting groups inside lanes, because that turns off the layout described here.
- Setting any `swimlane.*` option switches to Mermaid's own layout, which places one node per row in each lane. Try it only when the default layout looks wrong.

### Correction loops

- When a correction step and the step it returns to are in the same lane as the gateway, the correction step sits beside the gateway. The return arrow runs up and into the side of the earlier step.
- Return to an earlier task. Returning to the gateway itself looks cramped.
- For a step that goes back and forth with a helper step, use one unlabeled `<-->` arrow.
- When the correction happens in another lane, return to an earlier step in that lane, as in the template below.

```mermaid caption="Invoice check with a correction loop"
swimlane TB
  accTitle: Invoice check with a correction loop
  accDescr: A supplier sends an invoice. The AP clerk checks it, reviews exceptions, and checks it again before posting.

  subgraph supplier["Supplier"]
    start((" "))
    send("Send invoice"):::manual
  end

  subgraph clerk["AP clerk"]
    check("Check invoice"):::automated
    valid{"Valid?"}
    review("Review exceptions"):::manual
    match("Match receipts"):::automated
    resolve("Resolve mismatches"):::manual
    post("Post invoice"):::automated
    done(((" ")))
  end

  start --> send --> check --> valid
  valid -->|Yes| match --> post --> done
  valid -->|No| review -->|Recheck| check
  match <--> resolve
```

### Template

```mermaid caption="Approval of a purchase requisition"
swimlane TB
  accTitle: Purchase requisition approval
  accDescr: A requester submits a requisition. Purchasing validates it and returns invalid ones. The budget owner approves requisitions over 5,000 before purchasing creates the order.

  subgraph requester["Requester"]
    start((" "))
    submit("Submit requisition"):::manual
    fix("Correct requisition"):::manual
  end

  subgraph purchasing["Purchasing"]
    check("Validate requisition"):::automated
    valid{"Valid?"}
    large{"Over 5,000?"}
    create("Create purchase order"):::automated
    done(((" ")))
  end

  subgraph owner["Budget owner"]
    approve("Approve requisition"):::manual
  end

  start --> submit --> check --> valid
  valid -->|No| fix --> submit
  valid -->|Yes| large
  large -->|Yes| approve --> create
  large -->|No| create
  create --> done
```

## Simple flowchart

Use for a short flow or a decision guide with a single owner.

### Conventions

- Use `flowchart TB` by default. Use `flowchart LR` for up to four steps.
- Use `("Task")` for steps, `{"Question?"}` for decisions, and `(["Start"])` for a labeled start or end.
- Label every arrow that leaves a decision.
- Keep to about ten nodes. Add classes only when they carry meaning.

### Template

```mermaid caption="Choosing an integration pattern"
flowchart TB
  accTitle: Choosing an integration pattern
  accDescr: Real-time needs use OData. Otherwise high volumes use data management and low volumes use business events.

  start(["New integration need"])
  realtime{"Real-time?"}
  volume{"Over 10,000 rows?"}
  odata("Use OData")
  dmf("Use data management")
  events("Use business events")

  start --> realtime
  realtime -->|Yes| odata
  realtime -->|No| volume
  volume -->|Yes| dmf
  volume -->|No| events
```

## Icon-based architecture diagram

The default for solution components and their connections. Each component is an icon with a label below it, placed on a fixed grid.

### Conventions

- Declare groups with `group id(cloud)["Title"]` and services with `service id(flow)["Label"] in id`.
- Label each service with a bold name and a short second line: `["<b>Logic Apps</b><br/>1. Receive invoice"]`. The second line is drawn in a muted color. Keep each line under about 22 characters.
- Connect services with `a:R --> L:b`, naming the side at each end: `L`, `R`, `T`, or `B`. Use `<-->` sparingly.
- Leave most arrows unlabeled. When a label helps, write `a:B -[Validated order]-> T:b`. Labels work best on vertical arrows between groups.
- Apply classes with comments such as `%% class a,b erp` or `%% class a human+custom`. Give a group a class only when the group as a whole has that meaning.
- Let icons show what a component is or does and colors show who provides it. That keeps the legend short.

### Choosing between logos and line icons

Services and groups accept either a full-color product logo or a line icon. Both sit in the same tile, which keeps the class color and the dashed border of `custom`.

- Use a logo when the component is one specific Microsoft product, such as `service flow(logic-apps)["<b>Logic Apps</b><br/>Receive order"]`. Keep the product name in the label.
- Use a line icon for people, external parties, non-Microsoft and open-source tools, and generic components such as a staging table, a gate, or an LLM that could come from any provider.
- When several steps run inside one product, put the logo on the group and give each step a line icon that shows what it does. Avoid repeating one logo across a row.
- When a product has no logo of its own, use the logo of the platform that hosts it, such as `power-platform` for Invoice Capture or `foundry` for Azure OpenAI. Otherwise use a line icon.

### Product logos

| Area                    | Logos                                                                                                                                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dynamics 365            | `dynamics-365`, `d365-finance`, `d365-finance-operations`, `d365-supply-chain`, `d365-commerce`, `d365-project-operations`, `d365-human-resources`, `d365-business-central`, `d365-sales`, `d365-customer-service`, `d365-contact-center`, `d365-field-service`, `d365-customer-insights`   |
| Power Platform          | `power-platform`, `power-apps`, `power-automate`, `power-bi`, `power-pages`, `dataverse`, `ai-builder`, `copilot-studio`, `power-platform-connectors`, `data-gateway`                                                                                                                       |
| Azure integration       | `azure`, `logic-apps`, `azure-functions`, `service-bus`, `event-grid`, `event-hubs`, `api-management`, `integration-account`, `api-connection`, `data-factory`, `app-service`, `container-apps`, `communication-services`, `app-insights`, `azure-monitor`, `log-analytics`, `azure-devops` |
| AI                      | `foundry`, `document-intelligence`, `azure-ai-services`, `ai-search`, `ai-vision`, `ai-language`, `ai-speech`, `machine-learning`, `copilot`, `agent-365`                                                                                                                                   |
| Storage and data        | `azure-storage`, `blob-storage`, `queue-storage`, `azure-files`, `data-lake`, `sql-database`, `sql-server`, `cosmos-db`, `synapse`, `fabric`, `onelake`, `lakehouse`                                                                                                                        |
| Security                | `entra`, `entra-id`, `managed-identity`, `app-registration`, `key-vault`, `defender`, `sentinel`, `purview`, `intune`, `virtual-network`, `private-endpoint`                                                                                                                                |
| Microsoft 365 and tools | `microsoft`, `outlook`, `exchange`, `teams`, `sharepoint`, `onedrive`, `excel`, `word`, `powerpoint`, `ms-forms`, `ms-lists`, `planner`, `ms-graph`, `visual-studio`, `vscode`                                                                                                              |

The logos belong to Microsoft and may be used only to show Microsoft products in diagrams and documentation. `lib/mermaid/logos/README.md` has the terms and explains how to add more.

### Line icons

| Area              | Icons                                                                                                       |
| ----------------- | ----------------------------------------------------------------------------------------------------------- |
| Infrastructure    | `cloud`, `database`, `server`, `disk`, `internet`, `storage`, `container`, `layers`, `erp`, `app`, `mobile` |
| Integration       | `flow`, `code`, `bolt`, `api`, `transfer`, `plug`, `queue`, `sync`                                          |
| Documents         | `mail`, `document`, `invoice`, `folder`, `inbox`, `chat`, `bell`                                            |
| AI and logic      | `scan`, `ai`, `model`, `bot`, `search`, `gear`                                                              |
| Checks and people | `checklist`, `shield`, `gate`, `key`, `user`, `users`                                                       |
| Business          | `match`, `approve`, `ledger`, `chart`, `clock`, `cart`, `truck`, `table`, `alert`                           |

When no icon fits, put a short text in the tile: `service ai"AI"[AI validation]`.

### Grid placement

Turn the grid on in the config block and give every service a cell in `grid.placements`.

- Rows run top to bottom and columns run left to right. Number both from 1. Cells count across the whole diagram, including inside groups.
- A group wraps around its services, so keep them in one rectangle. Groups stacked above each other get the same width.
- Empty rows and columns keep their space. `grid.columns` reserves columns at the right.
- Four columns fit in 820px.
- Put connected services in neighboring cells. An arrow between two cells in one row or column is straight. An arrow such as `a:B --> R:b` bends once.
- `groupTitlePosition: top-right` or `top-left` fixes where group titles sit. Keep incoming arrows away from that corner.
- Without `layout: grid`, Mermaid places the services itself from the arrow sides, and arrow labels on vertical arrows are rotated.

### Comparing several architectures

When an article compares options, define one shared grid and reuse it in every diagram:

- Give each role the same id and cell in every diagram, for example `intake`, `recognize`, `ai`, `rules`, `review`, and `api`.
- Keep the same line icon for a role. Where a product fills that role, use its logo, so the change of product is visible.
- Use the same second line for the same role. Where the article numbers its process steps, start that line with the step number.
- Leave a cell empty when an option lacks that component, so the gap is visible.
- Move a component only when its position carries meaning, such as review happening in another system.
- Keep the same number of columns, the same `groupTitlePosition`, and the same legend wording.

### Template

```mermaid caption="Order intake from the web shop to Dynamics 365"
---
config:
  layout: grid
  groupTitlePosition: top-right
  grid:
    placements:
      shop: { row: 1, column: 1 }
      flow: { row: 2, column: 1 }
      func: { row: 2, column: 2 }
      blob: { row: 2, column: 3 }
      api: { row: 3, column: 2 }
      staging: { row: 4, column: 1 }
      order: { row: 4, column: 2 }
      post: { row: 4, column: 3 }
---
architecture
  accTitle: Order intake architecture
  accDescr: Logic Apps receives web shop orders and a function app validates them. Valid orders go through data entities into Dynamics 365, where they are posted. Failed orders wait in a staging table.

  %% legend erp: Standard F&O

  %% class flow,func,staging custom
  %% class blob standard
  %% class erp,api,order,post erp

  service shop(cart)["<b>Web shop</b><br/>JSON orders"]
  service api(api)["<b>Data entities</b><br/>OData"]

  group azure(azure)["Microsoft Azure"]
    service flow(logic-apps)["<b>Logic Apps</b><br/>Receive order"] in azure
    service func(azure-functions)["<b>Function app</b><br/>Validate order"] in azure
    service blob(blob-storage)["<b>Blob Storage</b><br/>Original files"] in azure

  group erp(d365-finance)["Dynamics 365 Finance"]
    service staging(inbox)["<b>Staging table</b><br/>Failed orders"] in erp
    service order(invoice)["<b>Sales order</b><br/>Header and lines"] in erp
    service post(approve)["<b>Posting</b><br/>Batch job"] in erp

  shop:B --> T:flow
  flow:R --> L:func
  func:R --> L:blob
  func:B --> T:api
  api:B --> T:order
  api:L --> T:staging
  staging:R --> L:order
  order:R --> L:post
```

## Architecture flowchart

Use for solution components when you need dotted arrows or more text per component than an icon label holds. Otherwise prefer the [icon-based architecture diagram](#icon-based-architecture-diagram).

### Conventions

- Name each component with a noun. Use a bold name and a short second line: `("<b>Logic Apps</b><br/>Intake flow")`. Keep each line under about 16 characters.
- Group components by platform or layer with `subgraph`. Nest groups one level deep at most.
- Use `-->` for the main flow and `-.->` for a secondary flow, and explain both in the legend. Use `<-->` sparingly.
- Leave arrows unlabeled where you can. Labels between columns need extra width.
- Give a group a class with `class <group> erp` to tint it. Do this only when the group as a whole has that meaning.
- When an article compares options, keep shared parts in the same cells in every diagram.

### Grid placement

Turn the grid on in the config block at the top of the diagram, then give each node and group a cell:

```text
flow("<b>Logic Apps</b><br/>Intake flow"):::custom
flow@{ row: 1, column: 2 }
```

- Define the node first and place it on a separate line. `:::custom` directly after `@{ }` is a syntax error.
- Put a space after each colon.
- Rows run top to bottom and columns run left to right. Number both from 1.
- Cells inside a group are counted within that group. Place the group itself in its parent's grid.
- A cell holds one item and can't span columns. Two items in the same cell stack vertically.
- Empty rows and columns collapse, so skipping a number adds no space.
- Place every item. Unplaced items land in the next free cell.
- Add `horizontalAlign: left` or `verticalAlign: top` to move an item within its cell.

### Arranging components

- Stack layers from top to bottom: sources and intake first, then the interface, then the ERP.
- Put connected components in neighboring cells. Arrows between neighbors are straight.
- Keep the components that connect two layers in the same column.
- An interface between two layers works well as one compact node in the middle.
- Four columns fit inside a group. With a nested group in that row, keep labels short.
- Stacked groups of similar width are widened to line up.
- Adjust `grid.rowGap` (default 44) and `grid.columnGap` (default 36) to make room for arrows or to save width.

### Template

```mermaid caption="Order intake from the web shop to Dynamics 365"
---
config:
  layout: grid
---
flowchart TB
  accTitle: Order intake architecture
  accDescr: Web shop orders flow through Logic Apps and a validation function into Dynamics 365. Failed orders wait in a staging table. The original file is kept in Blob Storage.

  %% legend erp: Standard F&O
  %% legend human+custom: Custom review screen
  %% legend solid: Order data
  %% legend dotted: Original file

  subgraph intake["Order intake"]
    shop("<b>Web shop</b><br/>JSON orders"):::external
    flow("<b>Logic Apps</b><br/>Intake flow"):::custom
    func("<b>Function app</b><br/>Validation"):::custom
    blob("<b>Blob Storage</b><br/>Original files"):::storage

    shop@{ row: 1, column: 1 }
    flow@{ row: 1, column: 2 }
    func@{ row: 1, column: 3 }
    blob@{ row: 2, column: 2 }
  end

  api("<b>Data entities</b><br/>OData"):::interface

  subgraph erp["Dynamics 365 Finance"]
    staging("<b>Staging table</b><br/>Failed orders"):::human
    order("<b>Sales order</b><br/>Header and lines"):::erp
    post("<b>Posting</b><br/>Batch job"):::erp

    staging@{ row: 1, column: 1 }
    order@{ row: 1, column: 2 }
    post@{ row: 1, column: 3 }
  end

  class staging custom
  class erp erp

  intake@{ row: 1, column: 1 }
  api@{ row: 2, column: 1 }
  erp@{ row: 3, column: 1 }

  shop --> flow --> func
  func --> api --> order --> post
  staging --> order
  flow -.-> blob -.-> api
```

## Sequence diagram

Use to show the order of messages between people and systems.

### Conventions

- Declare every participant at the top, from left to right in the order they first appear. Use `actor` for people.
- Use `->>` for requests and `-->>` for responses. Start labels with a verb.
- Use `+` and `-` to mark where a participant is busy, as in `a->>+b: Request` and `b-->>-a: Response`.
- Use `alt`, `opt`, and `loop` for branches and repetition. Keep nesting to one level.
- Add `autonumber` after the first line when the text refers to numbered messages.
- Four participants fit. For five, lower `sequence.width` to about 110 and `sequence.actorMargin` to about 30.

### Colors

Participants can't take a class directly. Color them through a group:

```text
box :::erp Dynamics 365
  participant api as OData
end

rect :::human
  flow->>clerk: Ask for review
end
```

- `box :::erp Title` tints the group and colors every participant in it. The title is optional.
- `rect :::human` highlights a range of messages.
- Combine classes with a plus sign: `box :::human+custom Title`.
- A `box` or `rect` without a class is neutral. If a title starts with a color word, write `box transparent Green team`.

### Template

```mermaid caption="How a web shop order reaches Dynamics 365"
sequenceDiagram
  accTitle: Order import sequence
  accDescr: The web shop sends an order to Logic Apps, which validates it and creates a sales order in Dynamics 365. Invalid orders go to a sales clerk.

  %% legend erp: Standard F&O
  %% legend human: Manual follow-up

  participant shop as Web shop
  actor clerk as Sales clerk
  box :::custom Azure
    participant flow as Logic Apps
  end
  box :::erp Dynamics 365
    participant erp as Sales order API
  end

  shop->>+flow: Send order
  alt Order is valid
    flow->>+erp: Create sales order
    erp-->>-flow: Order number
    flow-->>shop: Accepted
  else Order is invalid
    rect :::human
      flow->>clerk: Ask for review
      clerk-->>flow: Confirm rejection
    end
    flow-->>-shop: Rejected
  end
```

## Block diagram

Use for a layered overview in a strict grid. A block can span several columns, which suits a shared interface or platform bar.

### Conventions

- Write `%% accTitle:` and `%% accDescr:` as comments. Mermaid's block syntax has no other place for them.
- Set the number of columns with `columns 3`. Blocks fill each row from left to right. `a("Text"):2` spans two columns and `space` leaves a cell empty.
- Group blocks with `block:id["Title"]:3` ... `end` and give the group its own `columns`.
- Use `("text")` for boxes and `[("text")]` for storage. Break lines with `<br/>`, because labels don't wrap.
- Apply classes with `class a,b erp` lines at the end.
- Keep arrows few and connect neighbors. An arrow between blocks that share a column or row is straight. Others run diagonally and may cross blocks. `g --> h` connects two groups.

### Template

```mermaid caption="Order intake in layers"
block
  %% accTitle: Order intake layers
  %% accDescr: Logic Apps and a validation function in Azure send orders through data entities to Dynamics 365.

  %% legend erp: Standard F&O

  columns 1
  block:azure["Microsoft Azure"]
    columns 2
    flow("<b>Logic Apps</b><br/>Intake flow")
    func("<b>Function app</b><br/>Validation")
  end
  api("<b>Data entities</b><br/>OData")
  block:erp["Dynamics 365 Finance"]
    columns 2
    order("<b>Sales order</b><br/>Header and lines")
    post("<b>Posting</b><br/>Batch job")
  end

  class flow,func custom
  class api interface
  class erp,order,post erp

  flow --> func
  azure --> api
  api --> erp
  order --> post
```

## C4 diagram

Use when the reader expects C4 notation, with a technology and a description in each box.

### Conventions

- Start with `C4Container` or `C4Context`. Write elements as `Person(id, "Name", "Description")`, `System(id, "Name", "Description")`, and `Container(id, "Name", "Technology", "Description")`. `ContainerDb` draws a database, and the `_Ext` variants mark external elements.
- Group elements with `Boundary(id, "Name", "Type") { ... }` or `System_Boundary(id, "Name") { ... }`.
- Apply classes with `$tags="erp"` or `$tags="human+custom"`. Untagged elements get a default color and stay out of the legend.
- Mermaid places elements outside boundaries first, then fills rows of three in the order written. Put connected elements next to each other.
- Keep relationship labels to one or two words. `Rel(a, b, "Label", "Technology")` and `BiRel` are the usual forms.
- About six elements fit well. `UpdateElementStyle` and `UpdateRelStyle` are not allowed.

### Template

```mermaid caption="Order intake containers"
C4Container
  accTitle: Order intake containers
  accDescr: Customers place orders in the web shop. An intake flow stores them and creates sales orders in Dynamics 365.

  %% legend erp: Standard F&O

  Person(buyer, "Customer", "Places orders", $tags="human")
  System_Ext(shop, "Web shop", "Takes orders", $tags="external")
  System(erp, "Dynamics 365", "Fulfills orders", $tags="erp")

  Boundary(intake, "Order intake", "Azure") {
    ContainerDb(blob, "Order store", "Blob Storage", "Keeps original files", $tags="storage")
    Container(flow, "Intake flow", "Logic Apps", "Receives orders", $tags="custom")
    Container(func, "Import service", "Azure Functions", "Validates and imports", $tags="custom")
  }

  Rel(buyer, shop, "Orders")
  Rel(shop, flow, "Sends order")
  Rel(flow, blob, "Stores")
  Rel(flow, func, "Hands off")
  Rel(func, erp, "Creates order", "OData")
```

## State diagram

Use for the lifecycle of one record, such as an order or an approval.

### Conventions

- Name states with adjectives or nouns, such as "Approved" or "In review". Name transitions with verbs, such as "Approve".
- Use `state "In review" as Review` for names with spaces.
- Start with `[*] -->` and end with `--> [*]`.
- Add `direction LR` for a short chain of up to three states.
- Apply classes with `class` lines. A composite state, written `state Review { ... }`, can take a class too.

### Template

```mermaid caption="Lifecycle of a purchase order"
stateDiagram
  accTitle: Purchase order lifecycle
  accDescr: A purchase order moves from draft through review to approved and confirmed. Rejected orders return to draft, and orders in review can be cancelled.

  %% legend manual: Waiting for a person
  %% legend automated: Approved by the buyer

  state "In review" as Review

  [*] --> Draft
  Draft --> Review: Submit
  Review --> Draft: Reject
  Review --> Approved: Approve
  Review --> Cancelled: Cancel
  Approved --> Confirmed: Confirm
  Confirmed --> [*]
  Cancelled --> [*]

  class Draft, Review manual
  class Approved, Confirmed automated
```

## ER diagram

Use for data models.

### Conventions

- Show only the keys and the few attributes the article discusses.
- Mark keys with `PK`, `FK`, or `UK`.
- Use `||--o{` for one to zero or more, `||--|{` for one to one or more, and `||--||` for one to one. `||..o{` draws a dotted line.
- Name relationships with a verb and quote names that contain spaces.
- Give an entity a readable name in its definition: `PO["Purchase order"] {`. Use the short id in relationships.
- Two entities fit side by side. Add `direction LR` for a pair, or place entities with `grid.placements`.
- Entities are blue by default. Use `class` lines to set some apart.

### Template

```mermaid caption="Purchase order data model"
erDiagram
  accTitle: Purchase order data model
  accDescr: A vendor has many purchase orders. Each order has one or more lines, and each line refers to one product.

  VENDOR ||--o{ PURCHASE_ORDER : receives
  PURCHASE_ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : "is ordered on"

  VENDOR {
    string VendorAccount PK
    string Name
  }
  PURCHASE_ORDER {
    string OrderNumber PK
    string VendorAccount FK
    date OrderDate
  }
  ORDER_LINE {
    string OrderNumber PK, FK
    int LineNumber PK
    string ItemNumber FK
    decimal Quantity
  }
  PRODUCT {
    string ItemNumber PK
    string Name
  }
```

## Timeline

Use for a roadmap or history where the order matters more than exact dates.

### Conventions

- Write one period per line: `Q1 : First event : Second event`. Avoid colons inside the text.
- Group periods with `section`. Each section gets its own color.
- Up to five periods fit side by side. For more, use `timeline TD`.
- Timelines take no classes and have no legend.

### Template

```mermaid caption="Rollout roadmap for the first year"
timeline
  accTitle: Rollout roadmap
  accDescr: Finance goes live in the first quarter, procurement in the second, sales in the third, and a second country in the fourth.

  section Foundation
    Q1 : General ledger : Accounts payable
  section Expansion
    Q2 : Procurement : Inventory
    Q3 : Sales orders : Customer portal
  section Scale
    Q4 : Second country
```

## Gantt chart

Use for plans with dates, durations, and overlapping work.

### Conventions

- Always set `dateFormat YYYY-MM-DD`.
- Write tasks as `Task name :tag, id, start, duration`. The start is a date or `after id`. Durations look like `5d`, `3w`, or `2M`.
- Tag tasks with `done`, `active`, or `crit` to color them and add a legend entry. Use one tag per task.
- Use `milestone` with a duration of `0d` for key dates.
- Set `tickInterval`, such as `1week`, `2week`, or `1month`, to suit the time span. Change date labels with `axisFormat`, for example `%b %Y`.
- The chart fills the full 820px width. Keep task names short. A name that doesn't fit inside its bar goes beside it.

### Template

```mermaid caption="Implementation plan"
gantt
  accTitle: Implementation plan
  accDescr: Design runs in January, build in February and March, and testing in April and May before go-live.

  dateFormat YYYY-MM-DD
  tickInterval 2week

  section Design
    Workshops         :done, d1, 2027-01-04, 3w
    Blueprint         :done, d2, after d1, 3w
  section Build
    Configuration     :active, b1, after d2, 6w
    Integrations      :crit, b2, after d2, 8w
  section Deploy
    User acceptance   :t1, after b2, 4w
    Go-live           :milestone, m1, after t1, 0d
```

## Allowed settings

Put settings in a config block at the very top of the diagram:

```text
---
config:
  layout: grid
  grid:
    rowGap: 56
---
flowchart TB
```

| Type              | Settings                                                                                                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `flowchart`       | `flowchart.nodeSpacing`, `flowchart.rankSpacing`, `flowchart.wrappingWidth`, `flowchart.groupTitlePosition`, `flowchart.inheritDir`, grid settings                                  |
| `swimlane`        | `flowchart.nodeSpacing`, `flowchart.rankSpacing`, `flowchart.wrappingWidth`, `swimlane.ignoreCrossLaneEdges`, `swimlane.optimizeRanksByCrossings`, `swimlane.automaticLaneOrdering` |
| `sequenceDiagram` | `sequence.wrap`, `sequence.width`, `sequence.actorMargin`, `sequence.mirrorActors`, `sequence.showSequenceNumbers`, `sequence.hideUnusedParticipants`                               |
| `stateDiagram`    | `state.nodeSpacing`, `state.rankSpacing`, `state.wrappingWidth`, grid settings                                                                                                      |
| `erDiagram`       | `er.nodeSpacing`, `er.rankSpacing`, `er.wrappingWidth`, grid settings                                                                                                               |
| `timeline`        | `timeline.disableMulticolor`                                                                                                                                                        |
| `gantt`           | `gantt.displayMode` (`compact`), `gantt.axisFormat`, `gantt.tickInterval`, `gantt.topAxis`, `gantt.weekday`                                                                         |
| `block`           | None                                                                                                                                                                                |
| `architecture`    | `architecture.iconSize`, `groupTitlePosition` (`top-left`, `top-right`), and with `layout: grid`: `grid.placements`, `grid.columns`, `grid.rowGap`, `grid.columnGap`                |
| `C4Container`     | `c4.width`, `c4.c4ShapeMargin`, `c4.c4ShapeInRow`, `c4.c4BoundaryInRow`                                                                                                             |

Grid settings need `layout: grid`. They are `placements`, `columns`, `rowGap`, `columnGap`, `cellGap`, `containerPadding`, `titleGap`, `horizontalAlign`, `verticalAlign`, `curve`, `edgeCornerRadius`, and `lineHops`. State, ER, and icon-based architecture diagrams take their cells from `grid.placements`:

```text
---
config:
  layout: grid
  grid:
    placements:
      VENDOR: { row: 1, column: 1 }
      ORDER: { row: 1, column: 2 }
---
erDiagram
```
