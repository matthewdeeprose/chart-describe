# Mermaid type primers: "About this diagram type"

Register item 145. VERSION 1, FROZEN 4 November 2026 on Matthew's review
of 4 November 2026 and his answers A1 to A3. Texts are Matthew's own
words.
Rules PR1 to PR14 enact the measurement readings in
docs/mermaid-item-145-measurement-1-2026-11-03.md (commit 9615e43).
The texts below are Matthew's own words. His own words win.
Not frozen. No gold and no fixture moves.

## Rulings (PR1 to PR14)

PR1 Placement. The primer is a `<section class="mermaid-primer-section">`
holding one `<details>`, appended to the container AFTER the detailed
description section and BEFORE the export controls. It is a sibling of
the detailed section, not a child, so a reader who opens only the short
description can still reach it. The disclaimer sentence stays where it
is, last inside the detailed section. (Matthew may move it; see Q3.)

PR2 Open state. The export clean clone removes the `open` attribute from
the primer's `<details>`, so an export taken with the primer open is
byte for byte the export taken with it closed (the RX principle: a
reader's screen state is not content).

PR3 Summary text. Each primer carries its own summary text in the primer
file, written per type (for example "About pie charts", "About Cynefin
framework diagrams"), never built from the core's label map. The summary
holds that text alone: no heading element inside it, no icon.

PR4 Body shape. Three short paragraphs in a fixed order, each a `<p>`,
no sub-headings and no lists: what the diagram is for; how to read the
picture; what the description covers. The third paragraph ends with the
sentence "The description does not give advice." where the type's gold
forbids advice (all types).
Amended 4 November 2026: the body is Matthew's own text, three or four
short paragraphs: what the diagram is for and its concepts, how the
picture shows them, what the description covers; every primer ends with
the two sentences 'The description explains the <type> as shown. It does
not add advice or interpretation.' The reading-age-nine target of
VERSION 0 is withdrawn in favour of his words.

PR5 Markdown export. Both converters read the primer as a level-4
heading of the summary text, followed by the three paragraphs with a
blank line between each. Turndown gets a rule for `details` and
`summary`; the fallback converter gets block separation for `summary`,
`p` and `li` inside a `details` (the measurement found it runs them
together, a defect in its own right).

PR6 Plain-text export. The summary text on its own line, a blank line,
then each paragraph on its own line with a blank line between.

PR7 Nothing hidden from an export. The clone keeps the primer's content
whatever the details state; the HTML export keeps `<details>` and
`<summary>` as written, minus `open`.

PR8 File route. One JS file, md-scripts/mermaid/mermaid-type-primers.js,
setting `window.MermaidTypePrimers`, an object keyed by the 28 generator
keys of MERMAID_TYPE_TO_KEY, each value `{ summary, paragraphs: an array of
three or four strings }` (journey has four). Loaded by one script tag before the core. The shell resolves it
off window at call time (utils loads before common). No fetch: the
Turndown reading shows what a network dependency costs an offline
reader. The file carries the standard logging block. Amended 4 November
2026: the keys are the generator key strings MERMAID_TYPE_TO_KEY returns
(sequenceDiagram, stateDiagram, entityRelationshipDiagram, userJourney,
pieChart, quadrantChart, classDiagram, architecture-beta, and the
twenty whose key equals the short name); the document's headings keep
the short names, and the table below maps them.

PR9 Type key. The shell derives the key as it does today. c4's five
kinds share one primer. The honest-unsupported path and the
generation-failed path get NO primer. The author-override path (accTitle
or accDescr written) DOES get the primer.

PR10 Missing text. If the file has no entry for a key, the shell adds no
primer and logs WARN once. It never writes a placeholder.

PR11 Styling. The app's global `details` and `summary` rules are kept
(3 px dotted ring, 15.26:1 measured). Layout only in
mermaid-description-styles.css: spacing to match a `.mermaid-section`
card, `summary { cursor: pointer }`. No colour in that file.

PR12 Static whole-page export. The primer nests inside the export's
`details.long-description-details` wrapper as a closed inner details.
Nested details is valid HTML; the build session measures it once.

PR13 Guard. render-guard rows: PM1 primer present with the type's summary
text on the production path for three types; PM2 absent on the
honest-unsupported path, with the detectType stub kept in place through
the whole build (M4's finding); PM3 the six exports carry the primer and
closed equals open byte for byte. Each with its own inversion on a
served copy.

PR14 Listen. Before the build closes, Matthew opens and closes one primer
with NVDA in Chrome and reports what is spoken, because the panel is
`aria-live="polite"` and no instrument can say whether opening it
announces the content.

Heading to key (PR8, amended 4 November 2026):

| Heading | Generator key |
| --- | --- |
| sequence | sequenceDiagram |
| state | stateDiagram |
| er | entityRelationshipDiagram |
| journey | userJourney |
| pie | pieChart |
| quadrant | quadrantChart |
| class | classDiagram |
| architecture | architecture-beta |

## Questions for Matthew

Q1 Author-override path: YES, answered 4 November 2026.
Q2 Honest-unsupported path: NO, answered 4 November 2026.
Q3 Placement: after the detailed section, before the export
   buttons, answered 4 November 2026.
Q4 ANSWERED 4 November 2026, KEEP: the cynefin description carries one
   sentence saying why the cliff is called the cliff (gold CN, MQ4 of
   31 October 2026). The primer's closing sentence says the description
   adds no interpretation. Decision: keep the gold as frozen; the
   cynefin primer's last paragraph carries, before its two closing
   sentences, the sentence "It also gives the one reason the picture is
   read with: why the cliff is called the cliff." Answer: KEEP.

## The texts

Matthew's own words from his review of 4 November 2026, copied as he wrote
them. Each type: summary, then his paragraphs. info is kept as written in
VERSION 0.1. Paragraphs are wrapped at 72 columns only.

### flowchart
Summary: About flowcharts
1. A flowchart shows steps and the order they happen in. Boxes hold the
   steps. Arrows connect them and show which step comes next.
2. Start at the beginning and follow the arrows. The flow may run from
   top to bottom or from left to right. A diamond is a decision where
   the flow can take different paths. Words on an arrow tell you when to
   follow that path.
3. The description lists every box and its words. It identifies diamonds
   as decisions and describes every arrow, including where it starts,
   where it ends, and any words on it. It also groups boxes that appear
   inside a named area. The description explains the flowchart as shown.
   It does not add advice or interpretation.

### sequence
Summary: About sequence diagrams
1. A sequence diagram shows who communicates with whom and the order in
   which things happen. Each person or system has its own column. Time
   runs from top to bottom, so things near the top happen before things
   lower down.
2. Each arrow shows a message from one participant to another. Read the
   arrows from top to bottom. The direction of the arrow shows who sends
   the message and who receives it. Different types of lines and
   arrowheads can show different kinds of messages, such as a request or
   a reply. A box across several columns can group messages that repeat,
   happen only in certain circumstances, or represent different choices.
3. The description names every participant, then describes each message
   in order, including who sends it, who receives it, and the words on
   the message. It also describes notes and grouped sections, including
   what they contain and any conditions or choices shown. The
   description explains the sequence diagram as shown. It does not add
   advice or interpretation.

### class
Summary: About class diagrams
1. A class diagram shows the different kinds of things in a computer
   program and how they relate to each other. Each box represents a
   class: a kind of thing the program works with.
2. A class box can have up to three parts. The first gives its name. The
   other parts can show information it holds and things it can do. Lines
   between boxes show relationships between classes. Different types of
   lines and arrowheads show different kinds of relationships. For
   example, a hollow arrow can show that one class is a more specific
   kind of another.
3. The description names every class and gives the information and
   actions shown for it. It then describes each relationship, including
   the classes it connects and the kind of relationship shown. The
   description explains the class diagram as shown. It does not add
   advice or interpretation.

### state
Summary: About state diagrams
1. A state diagram shows the different conditions something can be in
   and how it can change from one condition to another. Each rounded box
   represents a state: the condition something is in at that point. A
   filled dot can show where the process starts.
2. Start at the filled dot and follow the arrows. Each arrow shows a
   change from one state to another. Words on an arrow can explain what
   causes the change or when it happens. A state can contain smaller
   states when it has several stages of its own.
3. The description names every state and describes every change in
   order, including where it starts, where it ends, and any cause or
   condition shown. It also explains states that contain smaller states.
   The description explains the state diagram as shown. It does not add
   advice or interpretation

### er
Summary: About entity relationship diagrams
1. An entity relationship diagram shows the kinds of information a
   database keeps and how they relate to each other. Each box represents
   a type of record, such as a Customer or an Order.
2. A box can also list the information stored about that type of record,
   called fields. Lines between boxes show relationships between record
   types. Marks at each end of a line show how many records can take
   part in the relationship, such as one or many, and whether the
   relationship is optional. Words on the line can explain what the
   relationship means.
3. The description names every record type and lists the fields shown
   for it. It then describes every relationship, including the record
   types it connects, how many records can take part on each side,
   whether either side is optional, and any words shown for the
   relationship. The description explains the entity relationship
   diagram as shown. It does not add advice or interpretation.

### journey
Summary: About user journey diagrams
1. A user journey shows the steps a person takes to reach a goal and how
   they feel at each step.
2. Follow the steps in the order given. In the visual diagram, the steps
   are arranged from left to right.
3. Steps can be grouped into named stages. Each step can have a score
   from one to five showing how the person feels at that point. A face
   may also show this visually. Names associated with a step show who is
   involved.
4. The description names each stage and describes its steps in order.
   For each step, it gives the person's score and who is involved. The
   description explains the user journey as shown. It does not add
   advice or interpretation.

### gantt
Summary: About Gantt charts
1. A Gantt chart shows tasks and when they are planned to happen. Each
   task has a start date and an end date, and may be shown as a bar
   covering that period.
2. Tasks can be grouped into named sections. The chart arranges dates in
   time order. The position and length of a task's bar show when it
   starts, when it ends, and how long it lasts. Colour, pattern or other
   markers can show information about a task, such as whether it is
   complete, in progress, or on the critical path. The chart can also
   mark important dates or milestones.
3. The description names each section and describes its tasks, including
   their start and end dates, duration, and any status shown. It also
   identifies important dates or milestones. The description explains
   the Gantt chart as shown. It does not add advice or interpretation.

### pie
Summary: About pie charts
1. A pie chart shows how a whole is divided into parts. Each part is
   represented by a slice. The size of a slice shows its share of the
   whole, so a larger share is shown by a larger slice.
2. Each slice has a name and a value. The legend can identify the slices
   shown in the chart. The slices together represent the whole.
3. The description names every part and gives its value and share of the
   whole. It lists the parts from largest to smallest and identifies the
   largest. The description explains the pie chart as shown. It does not
   add advice or interpretation.

### quadrant
Summary: About quadrant charts
1. A quadrant chart compares items using two measures at the same time.
   Each item has a value for each measure. For example, an item might be
   compared by how difficult it is and how much value it provides.
2. The chart has two labelled axes, one for each measure. An item's two
   values determine its position on the chart. The chart is divided into
   four areas, called quadrants, which can have names that explain what
   they represent. Each item is usually shown as a point or dot.
3. The description names both measures and explains the four quadrants.
   It then describes each item, giving its value for both measures and
   the quadrant it belongs to. The description explains the quadrant
   chart as shown. It does not add advice or interpretation.

### requirement
Summary: About requirement diagrams
1. A requirement diagram shows what a system needs to do and how parts
   of the system relate to those needs. A requirement describes
   something the system must do or achieve. An element represents a part
   of the system.
2. Each requirement can include information such as its name, what is
   required, its level of risk, and how it will be checked.
   Relationships connect requirements and elements. Words on a
   relationship explain what the connection means, such as whether an
   element satisfies or verifies a requirement, or whether one
   requirement refines another.
3. The description names every requirement and gives all the information
   shown for it. It also names each element and describes every
   relationship, including what it connects and the type of
   relationship. An overview gives the number of requirements and
   elements, and a summary gives the risk levels, how each is checked,
   and the kinds of relationship shown. The description explains the
   requirement diagram as shown. It does not add advice or
   interpretation.

### gitGraph
Summary: About Git graphs
1. A Git graph shows the history of changes to a set of files. Each
   saved change is called a commit and is usually shown as a point on
   the graph.
2. Commits are connected in the order they belong to the history. A
   branch is a named line of work that can develop separately from other
   work. Branches can later be brought together in a merge. The lines
   between commits show how the commits and branches are connected.
3. The description names each branch and describes its commits in order.
   For each commit, it gives the information shown in the diagram and
   explains which branch it belongs to. It also describes where branches
   merge. The description explains the Git graph as shown.
   It does not add advice or interpretation.

### c4
Summary: About C4 diagrams
1. A C4 diagram shows the people and software involved in a system and
   how they relate to each other. It can show the whole system or focus
   on the smaller parts inside it.
2. The diagram can include people, software systems, containers and
   components. Containers and components represent different levels of
   detail within a software system. Elements can be grouped inside named
   boundaries to show that they belong together. Relationships connect
   elements and can describe what they communicate, the direction of the
   communication, and how they communicate.
3. The description names every element and explains what kind of element
   it is and what it does. It describes each named group and the
   elements it contains. It also describes every relationship, including
   what it connects, the direction of the relationship, and any words or
   technology shown. The description explains the C4 diagram as shown.
   It does not add advice or interpretation.

### mindmap
Summary: About mind maps
1. A mind map shows how ideas relate to one main idea. It starts with
   the main idea and divides it into related topics and smaller
   subtopics.
2. The main idea is the starting point of the mind map. Branches connect
   it to related topics. These branches can divide again to show more
   detailed ideas. Each level shows how an idea belongs to or develops
   from the level before it.
3. The description gives the main idea first. It then describes each
   topic and its subtopics, level by level, so that the relationship
   between the ideas is clear. The description explains the mind map as
   shown. It does not add advice or interpretation.

### timeline
Summary: About timelines
1. A timeline shows events in chronological order, from earlier events
   to later ones. Each event is linked to a date or period of time.
2. A date or period can have one or more events associated with it.
   Events can also be grouped into named sections to show that they
   belong together.
3. The description names each section and describes its events in
   chronological order. It gives the date or period associated with each
   event and includes the information shown for it. The description
   explains the timeline as shown. It does not add advice or
   interpretation.

### sankey
Summary: About Sankey diagrams
1. A Sankey diagram shows how amounts move between different sources and
   destinations. For example, it can show how energy moves from where it
   comes from to where it is used.
2. Each source or destination is connected by flows. Each flow has an
   amount, and a larger amount is shown by a wider band. A flow can pass
   through several stages before reaching its final destination.
3. The description identifies each source and destination and describes
   every flow, including where it comes from, where it goes, and its
   amount. It also gives the totals shown for each source or
   destination. The description explains the Sankey diagram as shown. It
   does not add advice or interpretation.

### xychart
Summary: About XY charts
1. An XY chart compares values across categories or points. It can show
   the values using bars, lines, or both.
2. The chart has two axes. One represents the categories or points being
   compared, and the other represents their values. Each bar or point on
   a line represents a value. When the chart shows more than one set of
   values, called a series, a legend can identify each series.
3. The description names both axes and each series. It gives the value
   for every category or point and identifies the highest and lowest
   values. The description explains the XY chart as shown. It does not
   add advice or interpretation.

### block
Summary: About block diagrams
1. A block diagram shows the parts of a system and how they connect or
   work together. Each block represents a part of the system.
2. Blocks can contain smaller blocks to show that those parts belong
   together. Connections between blocks show how the parts relate.
   Arrows can show the direction of a connection or flow. The way blocks
   are arranged can help organise the diagram, but their connections
   show how the parts relate.
3. The description names every block and describes any smaller blocks it
   contains. It then describes every connection, including the blocks it
   connects, its direction, and any words shown for it. The description
   explains the block diagram as shown. It does not add advice or
   interpretation.

### packet
Summary: About packet diagrams
1. A packet diagram shows how data is organised inside a network
   message. The data is divided into fields, with each field using a set
   number of bits.
2. Each field has a name and occupies a particular range of bits. The
   fields appear in the order they occur in the message. Their size can
   also be shown by the amount of space they take up in the diagram. The
   diagram can divide the data into rows to make the packet easier to
   display.
3. The description lists every field in order, including its name, start
   bit, end bit, and size. A summary gives the overall information about
   the packet shown in the diagram. The description explains the packet
   diagram as shown. It does not add advice or interpretation.

### kanban
Summary: About kanban boards
1. A Kanban board shows work items and the stage of work each one has
   reached. Each work item is represented by a card. Stages can include
   things such as To do, Doing and Done.
2. Work is grouped by stage, with each stage usually shown as a column.
   A card can include details such as the work item's name, ticket
   number, who is responsible for it, and its priority. The position of
   a card within a stage may show its order or priority when the board
   uses position in this way.
3. The description names each stage and lists the work items in it. For
   each work item, it gives the details shown, including who is
   responsible, its ticket number, and its priority where these are
   provided. If the order of work items has meaning, the description
   preserves that order. The description explains the Kanban board as
   shown. It does not add advice or interpretation.

### architecture
Summary: About architecture diagrams
1. An architecture diagram shows the parts or services that make up a
   system and how they work together. These might include things such as
   a web server, an application, or a database.
2. Each service is represented by an element in the diagram. Services
   can be grouped to show that they belong together or are part of the
   same area of the system. Connections between services show how they
   relate or communicate. A connection can also show its direction and
   include words that explain what is communicated or how the connection
   works.
3. The description names every service and describes any groups they
   belong to. It then describes every connection, including the services
   it connects, its direction, and any words or other information shown
   for it. The description explains the architecture diagram as shown.
   It does not add advice or interpretation.

### radar
Summary: About radar charts
1. A radar chart compares one or more things using the same set of
   measures. This can make it easier to compare their values across
   several measures at once.
2. Each measure has its own scale. Each thing being compared has a value
   for every measure. These values are shown as points joined together
   to make a shape, sometimes making the chart look like a spider's web.
   Higher values are shown further along each scale.
3. The description names every measure and each thing being compared. It
   gives the value for every measure and identifies the highest and
   lowest values for each thing. The description explains the radar
   chart as shown. It does not add advice or interpretation.

### info
Summary: About info diagrams
1. An info diagram shows which version of Mermaid drew the diagram, and
   nothing else.
2. The picture is one line of text with the version number.
3. The description gives the version number as drawn.

### treemap
Summary: About treemaps
1. A treemap shows how a total is divided between groups and the items
   within them. Each item has a value, and items can belong to a group.
2. Each item is represented by an area in the chart. A larger value is
   shown by a larger area. Items that belong to the same group are shown
   together within a larger area representing that group.
3. The description names each group and the items that belong to it. It
   gives the value of each item and the total for each group, and
   identifies the largest item. The description explains the treemap as
   shown. It does not add advice or interpretation.

### venn
Summary: About Venn diagrams
1. A Venn diagram shows how groups of things relate to each other and
   what they have in common. Each group is called a set.
2. Each set contains the items that belong to it and is shown as a
   circle. An item can belong to one set or to more than one set. When
   an item belongs to more than one set, it appears in the overlapping
   area of those sets.
3. The description names every set and lists the items that belong only
   to that set. It then describes each overlap and lists the items
   shared by those sets. A summary gives the main totals shown in the
   diagram. The description explains the Venn diagram as shown. It does
   not add advice or interpretation.

### treeView
Summary: About tree view diagrams
1. A tree view shows information arranged in levels. It can show files
   and folders, or any other information where items belong inside or
   underneath other items.
2. An item can contain other items. An item that contains something is
   called a parent, and the items it contains are its children. These
   relationships can continue through several levels. The visual layout
   uses indentation to help show these levels.
3. The description names every item and explains which items belong
   within others, level by level. It preserves the order shown and
   states how many levels the tree contains. The description explains
   the tree view as shown. It does not add advice or interpretation.

### ishikawa
Summary: About Ishikawa diagrams
1. An Ishikawa diagram, also called a fishbone diagram, shows possible
   causes of a problem. It groups the possible causes into categories to
   help show how they relate to the problem.
2. The problem is the main focus of the diagram. Each category groups
   related possible causes. A cause can also have more detailed causes
   linked to it, creating several levels. These relationships are
   arranged visually in a shape that resembles the bones of a fish.
3. The description names the problem first. It then describes each
   category and the possible causes that belong to it, level by level.
   The description explains the Ishikawa diagram as shown. It does not
   add advice or interpretation.

### wardley
Summary: About Wardley maps
1. A Wardley map shows the parts of a business, service, or system and
   how they relate to each other. Each part, called a component, is
   shown by how visible it is to the user and how developed or
   established it is.
2. Each component has a level of visibility and a stage of evolution.
   Evolution can range from something new and uncertain to something
   standard and widely available. Components can depend on other
   components, and these dependencies are shown as connections. The map
   can also show that a component is expected to change its stage of
   evolution.
3. The description names every component and gives its visibility and
   stage of evolution. It then describes each dependency, including
   which components are linked to which, and any expected changes in
   evolution. The description explains the Wardley map as shown. It does
   not add advice or interpretation.

### cynefin
Summary: About Cynefin framework diagrams
1. A Cynefin diagram groups situations into five domains: Clear,
   Complicated, Complex, Chaotic and Confusion. Each domain represents a
   different kind of situation and can include guidance about how to
   respond to it.
2. Situations are placed in the domain that represents them. A situation
   can move from one domain to another, and the diagram can show this
   change. The boundary between Clear and Chaotic can be marked as the
   cliff, showing a particular relationship between those two domains.
3. The description names each domain and lists the situations shown
   within it. It describes any movement from one domain to another and
   includes any guidance written in the diagram. It also identifies the
   boundary marked as the cliff. It also gives the one reason the
   picture is read with: why the cliff is called the cliff. The
   description explains the Cynefin diagram as shown. It does not add
   advice or interpretation.

## Amendments (4 November 2026)

PA1 PR1 amended. The primer is a `<section class="mermaid-section
    mermaid-primer-section">` holding an `<h4
    class="mermaid-details-heading">SUMMARY TEXT</h4>` and the paragraphs
    as `<p>`, appended INSIDE the detailed description, LAST, before the
    disclaimer section ("Description generated automatically."), which
    stays the panel's final words.

PA2 PR2, PR5, PR6, PR7 and PR12 WITHDRAWN: there is no `<details>`, so no
    open state, no Turndown rule, no fallback fix for summary, no nested
    disclosure in the static export. Their numbers are not reused.

PA3 PR9 amended on build 1's measurement: the generation-failed path
    KEEPS the primer; the shell receives the same arguments as a
    healthy render and the type is known. The honest-unsupported path
    gets none, by the table miss (measured, no flag).

PA4 PR11 amended: no new CSS. The existing .mermaid-section and
    h4.mermaid-details-heading rules style the primer; build 1's
    layout block in mermaid-description-styles.css is REMOVED.

PA5 PR13 amended: render-guard rows PM1 (primer present with the file's
    heading text and paragraph count on the production path, three
    types), PM2 (absent on the honest-unsupported path, detectType stub
    kept through the build), PM3 (the six exports carry the heading and
    every paragraph; HTML exports identical at 320 and 1280 px).

PA6 PR14 answered: Matthew's NVDA reading of the disclosure form is
    recorded; the plain form needs one more listen, after this session.

PA7 The primer's heading text is the file's summary text unchanged
    ("About flowcharts"), so the texts Matthew approved move nowhere.

## Dated notes

3 November 2026: the item 145 measurement session ran sed -i once on its
own new scratch file. No tracked file was touched. Recorded as a breach of
the no-sed-i rule; nothing rewritten.

4 November 2026, draft revision 1: four paragraph-3 claims and one
paragraph-2 claim the review-1 verification read NOT SUPPORTED are
rewritten (flowchart shapes, gitGraph branch starts, kanban "urgent",
gantt "late", quadrant names). PR8 amended to name the key spellings. No
other text moved.

4 November 2026, draft revision 2: 27 primers replaced by Matthew's own
text from his review; info kept; PR4 amended; Q1-Q3 answered as
recommended; Q4 opened and answered KEEP the same day (the cliff sentence
added to the cynefin primer).

4 November 2026, draft revision 3 and freeze: three claims the review-3
verification read NOT SUPPORTED reworded on Matthew's answers A1-A3
(requirement summary, gitGraph branch starts, wardley links); frozen
VERSION 1. Register items minted for the gitGraph branch-start gap, the
wardley link verb question, the timeline accTitle-as-period reading and
the state composite prose.

4 November 2026, build 2: Matthew's ruling of 15:53 that the primer is a
plain section, not a disclosure, after his NVDA listen of the disclosure
form ("About flowcharts button collapsed", then the whole text, then
"expanded"). PA1-PA7 enacted. VERSION 1 texts unchanged.

4 November 2026, build 2, placement: "inside the detailed description" is
built as the last child of `div.mermaid-detailed-description`, not as a
sibling of that div in `section.long-description-section`. The card rules
(light.css, dark.css and mermaid-description-styles.css) are all scoped to
`.mermaid-detailed-description .mermaid-section`, so a sibling measured a
different card (padding 16px, background rgb(225, 232, 236)) from its
neighbours (20px, rgb(243, 249, 255)); inside the div the two are equal and
PA4's "no new CSS" holds. The disclaimer is still the panel's last element.
