# Known issues

These are the limits we know about, in two lists: one for the Chart.js descriptions and one for the Mermaid descriptions. The [README](../README.md) names the ones you are most likely to meet.

## Known issues in the Chart.js descriptions

These are behaviours we know about and have chosen to leave for now. Each entry has three parts:

- what you see
- a small input that shows it
- why it stays

We checked each example on version 0.1, with Chart.js 4.5.1.

Three terms help:

- The index scale is the one that carries the category names, usually the x-axis.
- A window is a `min` or `max` that hides some of the categories.
- A double is the number format JavaScript uses for every number.

### Cases an ordinary chart can meet

Ordinary decimal values, or a reversed index scale, are enough to meet these.

#### A reversed index scale is described in the order of the data

**What you see.** You can set `reverse: true` on the index scale of a bar or line chart. Chart.js draws the categories in the other direction. The words follow the order of the data, which is true of the data.

**Example.** A line chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { reverse: true } } }`. The library reads "A line chart showing "S" over five categories. The "S" series shows a consistently increasing trend, ranging from 10 to 50." The detailed text says "from "A" to "E"". Chart.js 4.5.1 draws A at the right-hand end and E at the left-hand end.

**Why it stays.** Nothing the description says is untrue. Saying which way the chart runs needs a check on `reverse` for every scale. We have not added it.

#### An average that prints rounded beside a percentage worked from the exact average

**What you see.** The sentence that gives the highest value works its percentage from the exact average. The average line below it prints the rounded average. The two can look as if they disagree.

**Example.** A bar chart of `[0.01, 0.04]` with the names A and B reads "The highest value, 0.04 at "B", is 60% above the average." beside "Average value: 0.03." The exact average is 0.025, and 0.04 is 60% above it. Worked from the printed 0.03, the figure would be 33%. A Mermaid xychart of the same two values reads the same pair, with "at the second point" in place of the name.

**Why it stays.** The percentage is right for the exact average, and the printed average is rounded. Changing either one changes wording that the tests pin. We have not made that change.

#### A median exactly a twentieth of the range from a shorter figure can print one more decimal

**What you see.** The median is correct, but it can carry one decimal more than the rounding rule needs.

**Example.** `[-12.2, -12.8, -12.9, -12.4, -12.9, -13, -12.6, -12.6, -12.7, -12]` reads "Median value: -12.65." The rounding rule would print -12.7. `[0.21, 0.19, 0.2, 0.11, 0.12, 0.16]` reads "Median value: 0.175" where the rounding rule would print 0.18.

**Why it stays.** The printed figure is the exact median, so nothing is wrong. It is only longer than it needs to be at an exact tie.

### Numbers very close together or very large

These need values that differ only in the last digits, or whole numbers from 2^53 up.

#### An average printed as an end of the range

**What you see.** Values can sit a few places apart in the last digit. The average can then print as the lowest or highest value. The exact mean lies between them.

**Example.** `[2, 2.0000000000000004]` reads "Values range from 2 to 2.0000000000000004 with an average of 2." The exact mean is 2.0000000000000002. Seven values of 2.71828182846 and one of 2.7182818284599986 read "with an average of 2.71828182846". That is the top end, although the mean is an eighth of the range below it.

**Why it stays.** A fix has to judge the average on exact digits. The search for a figure then goes beyond 17 figures. We measured it and chose not to build it yet. Values this close together are rare in real data.

#### A median half way between two adjacent doubles prints as one of them

**What you see.** The exact median can lie half way between two values. The median line then names one of them.

**Example.** Four values of 5 and four values of 5.000000000000001 read "Median value: 5." The exact median is 5.0000000000000005.

**Why it stays.** The exact-digit work that would cure the average above would cure this too. It stays for the same reason.

#### From 2^53 up, an average can print as an end

**What you see.** Take whole numbers at or above 2^53. The average can print as the highest value although the exact mean is slightly below it.

**Example.** Seven values of 1e18 and one value three doubles below read "Values range from 999999999999999600 to 1000000000000000000 with an average of 1000000000000000000."

**Why it stays.** A printed end is the shortest digits of its double, not the double's exact value. No figure is both near the exact mean and between the two printed ends, so no change in digits can name it.

### Settings on the index scale and the value scale

These depend on how the scales are set.

#### Text category names on a linear or logarithmic index scale

**What you see.** The index scale can be set to a linear or logarithmic type. The library still describes the text names as categories. Chart.js parses each name as a number, so it has no place to put a bar.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { type: "linear" } } }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 parses the five names to NaN on a linear scale and to null on a logarithmic one.

**Why it stays.** Text names on a number scale are a mistake in the chart's own settings, and the chart shows it. A refusal needs a check on the scale's type for every bar and line chart. We have not added it.

#### A window on a linear or logarithmic index scale still describes every category

**What you see.** Years and other numbers written as text can sit on a linear or logarithmic index scale. You can set `min` or `max` on that scale. Chart.js then shows only the categories inside the window. The library describes every category, and works the lowest value and the change over time from all of them. The same window on a category scale is refused.

**Example.** A line chart has `labels: ["2019", "2020", "2021", "2022", "2023"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { type: "linear", min: 2021 } } }`. The library reads "A line chart showing "S" over five years. The "S" series shows a consistently increasing trend, ranging from 10 to 50." The detailed text adds "from "2019" to "2023"", "reaches its lowest point at 10 ("2019")" and "Overall increase of 400.0% from start to end." Chart.js 4.5.1 shows the window 2021 to 2023, with the 2019 and 2020 points outside the drawn area. The same window on a category scale, `options: { scales: { x: { min: 2, max: 4 } } }`, is refused with the reason `invalid-config`.

**Why it stays.** A refusal needs a check for a window on every index scale. Today the library checks only the category scale. We have not added it.

#### An `indexAxis` other than "x" or "y" is read as "x"

**What you see.** `indexAxis` can hold another value, such as "Y" in capitals. The library then describes the chart as one drawn with its categories along the x-axis. Chart.js throws for such a chart on its own. Beside a dataset with a valid axis, it draws the other dataset with its values read as positions, not as the numbers you gave.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { indexAxis: "Y" }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 throws `Cannot read properties of undefined (reading 'axis')`. Now give one dataset `indexAxis: "x"` and the other `indexAxis: "z"`. The library reads "A bar chart for five categories. The "S" series shows the highest overall values." Chart.js 4.5.1 draws the second dataset's values of 5 to 45 as the positions 0 to 4.

**Why it stays.** A value other than "x" or "y" is a mistake in the chart's own settings, and on its own the chart does not draw. A refusal needs a check on the value in every place Chart.js reads it. We have not added it.

#### A value scale set to `type: "category"` is described by its values, where Chart.js draws positions

**What you see.** The scale that carries the values is the vertical scale of a vertical bar or line chart. You can set it to the category type. Chart.js then places each value at its position in the list, as 0, 1, 2 and so on. The bars or the line follow those positions, not the values. The library describes the values.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { y: { type: "category" } } }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 reads the five values as 0, 1, 2, 3 and 4.

**Why it stays.** A category scale for the values is a mistake in the chart's own settings, and the chart shows it. A refusal needs a check on the type of the value scale for every bar and line chart. We have not added it.

### A list given its own `map` method

Only an array that has lost or replaced its `map` method triggers these. Ordinary arrays never do.

#### A pie whose data or labels have lost their `map` method describes a chart where Chart.js throws

**What you see.** A pie chart can have a `data` array or a `labels` array with a null prototype. The library describes it. Chart.js 4.5.1 throws when it draws the same chart: `t.data.map is not a function` for `data`, and `e.labels.map is not a function` for `labels`. A `data` array throws only when no colours are set. A `labels` array throws whether colours are set or not.

**Example.** `{ type: "pie", data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: Object.setPrototypeOf([4, 1, 1], null) }] } }` reads "A pie chart showing the distribution of three categories. A is the largest segment at 66.7%, representing over half of the total." Put the null prototype on the names instead and you get the same sentence: `{ type: "pie", data: { labels: Object.setPrototypeOf(["A", "B", "C"], null), datasets: [{ label: "S", data: [4, 1, 1] }] } }`.

**Why it stays.** Only an array that has lost its `map` method triggers it. Ordinary arrays never do. For `data`, a refusal that matches Chart.js exactly needs a check on Chart.js's colour settings. We have not added that check, or a check for `labels`.

#### A `datasets` array with its own `map` is refused

**What you see.** The library refuses the chart as `hidden-series`. Chart.js draws it.

**Example.** A bar chart has a `datasets` array with its own `map` function that returns a different series. The library refuses it with the reason `hidden-series`. Chart.js draws the real dataset.

**Why it stays.** The library builds its series by calling `datasets.map`. The replaced `map` returns objects that carry no `shown` flag. A fix means reading `datasets` by index, as `labels` are now read. We have not made that change.

#### A list of category names on the scale with its own `map` names other categories than Chart.js draws

**What you see.** You can set the category names on the scale (`options.scales.x.labels`). If that list has its own `map` function, the library names the elements of the list. Chart.js copies the list with `map` and draws whatever `map` returns.

**Example.** A bar chart has `data: { labels: ["A", "B", "C", "D", "E"], datasets: [{ label: "S", data: [10, 20, 30, 40, 50] }] }`. Its `options.scales.x` is `{ type: "category", labels }`. The `labels` list is `["P", "Q", "R", "S", "T"]` with its own `map` that returns `["X", "Y", "Z", "U", "V"]`. The library reads "The highest value, 50 at "T", is 67% above the average." Chart.js 4.5.1 draws the categories X, Y, Z, U and V.

**Why it stays.** Nobody replaces `map` on an option array in ordinary use. A refusal needs a check that the list's `map` is the built-in one. That check would also refuse some lists Chart.js draws as written. We have not added it.

### Settings on `options.scale` (the singular spelling)

`options.scale` is meant for a radial scale. These three entries are about setting it on a bar or line chart.

#### A bar or line chart with a category list on `options.scale` is refused

**What you see.** You can set the names of the categories on `options.scale` (the singular spelling). Chart.js uses them for the category scale of a bar or line chart, before the names in the data. The library does not read them, so it gives no description for that chart. A chart whose scale entry (`options.scales.x`) carries its own list is refused too. Chart.js uses the entry's list there, not the one on `options.scale`.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scale: { labels: ["P", "Q", "R", "S", "T"] } }`. The library refuses it with the reason `invalid-config`. Chart.js 4.5.1 names the categories P, Q, R, S and T, where the data says A to E. Add `scales: { x: { type: "category", labels: ["V", "W", "X", "Y", "Z"] } }` and the library still refuses it, while Chart.js names the categories V, W, X, Y and Z.

**Why it stays.** `options.scale` is meant for a radial scale. Chart.js falls back to it for a bar's scale only when a scale entry leaves a setting unset. Reading the list the way Chart.js does would mean following that fallback and the entry's own list. Few people write this for a bar chart, and a refusal is safer than a description with the wrong names.

#### A window set on `options.scale` still describes every category

**What you see.** You can set `min` or `max` on `options.scale` (the singular spelling) of a bar or line chart. Chart.js then shows only the categories between them. The library describes every category. A window set on `options.scales.x` (the plural spelling) is refused instead.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scale: { min: 1, max: 3 } }`. The library reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 shows the window 1 to 3, which is the categories B, C and D. The same window on the plural spelling, `options: { scales: { x: { min: 1, max: 3 } } }`, is refused with the reason `invalid-config`.

**Why it stays.** Few people set a window on `options.scale` for a bar chart. A refusal here would have to tell that case apart from charts whose own scale entries carry a window. We have not built that change.

#### `stacked` on `options.scale` stacks in Chart.js and is described as unstacked

**What you see.** You can set `stacked` on `options.scale` (the singular spelling) of a bar or line chart with more than one dataset. Chart.js stacks the datasets. The library describes them as separate series. `stacked` on `options.scales.x` or `options.scales.y` (the plural spelling) is refused instead.

**Example.** A bar chart has `labels: ["A", "B", "C", "D", "E"]`, a dataset "S" of `[10, 20, 30, 40, 50]`, a dataset "T" of `[5, 15, 25, 35, 45]` and `options: { scale: { stacked: true } }`. The library reads "A bar chart for five categories. The "S" series shows the highest overall values." Chart.js 4.5.1 stacks the two datasets. The value scale runs from 0 to 100, where the same chart without `stacked` runs from 0 to 50. With `options: { scales: { x: { stacked: true }, y: { stacked: true } } }` the library refuses the chart with the reason `stacked`.

**Why it stays.** Few people set `stacked` on the singular spelling. A refusal means following the way Chart.js falls back to `options.scale`, as the two entries above describe. We have not added it.

## Known issues in the Mermaid descriptions

We compared each description with the picture Mermaid draws, type by type, and fixed every sentence we found to be false on an ordinary diagram. The limits below remain. Some of them can mislead. Two labels help you read them:

- "Rare" marks a case that needs an unusual diagram.
- "Cause in Mermaid" marks a limit that comes from how Mermaid itself reads or draws the diagram.

### All types

- When a diagram carries the author's own `accTitle:` or `accDescr:`, the library uses that text as the description, as the author typed it, and does not escape it. `short` can then hold the `accTitle:` text and `detailed` the `accDescr:` text, with any HTML the author wrote. The return object flags each case with `shortIsAuthorText: true` or `detailedIsAuthorText: true`. `shortHTML` is always escaped. To stay safe, show `shortHTML` with `innerHTML`, or `short` with `textContent`. Show `detailed` with `textContent` whenever `detailedIsAuthorText` is true. Never pass author text to `innerHTML`.
- When an author's label contains quotation marks, the description puts its own quotation marks around it, so a listener cannot tell where the label ends (`"Say "hi" now"`).
- When an author's label already ends in a full stop, the description can add a second one (`"Done.".`).
- When two things in a diagram have the same name, the description names both the same way and does not say which is which.
- Where several items tie for "most" or "longest", the description names them all, however many there are.
- A `#` after a space in a frontmatter `title:` starts a YAML comment. Mermaid draws only the text before it, and the description follows the picture. For example, `title: Order #5` reads "Order". To keep the `#`, put the title in quotes.
- These types draw a frontmatter `title:` but do not read it: flowchart, sequence, user journey, gantt, quadrant, entity relationship, class, git graph, xychart and radar.
- Rare: in the frontmatter title reader used by state, requirement, packet, treemap, venn, treeView, wardley and cynefin, some forms read differently from the picture. A title with no space after the colon (`title:Cost`) is read although Mermaid draws no title. A YAML anchor or tag (`&x`, `!!str`) is read as part of the title. `title: 0` and `title: false` are read although Mermaid draws no title (cause partly in Mermaid). A title made only of a braille blank is read as a title.
- Rare. Cause in Mermaid: `title: a < b > c` is drawn by Mermaid as `a &lt; b &gt; c`. The description gives the characters the author typed, except on requirement diagrams, which read the title as drawn.
- An `accTitle:` line replaces the short description on every type that accepts it. On kanban, ishikawa and mindmap diagrams, Mermaid also draws that line as a column or a node, so the detailed description counts it as one.
- When a drawn diagram's describer fails, the fallback message suggests `accTitle` and `accDescr`. On block and venn diagrams these are parse errors, and on kanban, ishikawa and mindmap diagrams Mermaid draws them as nodes or columns. Rare: only a diagram that draws but whose describer fails reaches this message.
- The tests ran on a standalone page that loads only the public files. Parts of the full toolkit, such as theming, full screen and the copy and download buttons, were not tested there.

### Flowchart

- When some steps sit inside a group and some do not, the short description can say "N steps in one group" for all of them. The overview gives the right picture.
- When two plain arrows leave a group, the description reads them as two "Go to" lines and does not say that the flow splits.
- A link label that is not a condition still reads as one: `-->|go on|` reads "If go on", and a label that starts with "if" reads "If if approved".
- Where a split inside a split rejoins at one step, the join sentence names only some of the paths that meet there.
- Markdown emphasis in a label or group title (`**bold**`, `_italic_`) is read with its markers.
- One group whose steps fall into two separate flows is read under two headings, and nothing says they are the same group.
- A node made into a link with `click ... href` is not said to be a link, and its address is not given.
- Rare: an invisible link (`~~~`) or a link hidden with `linkStyle` can still be told as a connection or a loop. A step list whose names hold commas is not quoted, so "Smith, J" sounds like two names.
- Rare: a loop or a split that passes through an empty group is said step by step, not named as a loop or a rejoin.
- Rare: several arrows to one target each count as a separate way.
- Rare: a loop on a step can switch off its "splits" sentence.
- Rare: a link from a group to itself is not said.
- Rare: a step whose only way on is a loop to itself is listed as an end.
- Rare: in "including one decision point, one of which is not connected", the "one of which" can be heard as the decision point.
- Rare: a decision whose "No" branch loops to itself is not called a decision.
- Rare: steps joined only by open links are called "threads".
- Rare: a group nested in another is said as its sibling.
- Rare: an unlabelled exit beside a labelled one is not said to be the "otherwise". A step labelled `1` is said as "1.".

### State

- The description sorts states into completion, error and operational groups by the words in their names. It can misfile a state: `Published` reads as operational, and `Fail2Ban` or `NotDone` can land in the wrong group.
- The "Main flow" line can repeat a loop many times, stop before the end of a long chain, or follow only one of several exits.
- Fork and join pseudo-states are counted as states. Two regions of a composite separated by `--` are not mentioned. Notes and state descriptions (`s1 : text`) are not read.
- A self-transition can be told as the way on, or as a return to the start. A composite's own inner start, end and cycle are not tied to the composite.
- A number inside a transition label can be read as a clause ("when the 2 jobs").
- Rare: a composite that holds only bare states is counted as one state. A quoted name containing `:::` is cut. A composite whose `{` sits on the next line is miscounted. A doubled start arrow lists the start state twice.

### Gantt

Some limits below show only in some time zones, because Mermaid draws some bars from UTC while the description keeps the author's dates. A chart written with dates only, with no clock times and no `excludes`, avoids most of them.

- Cause in Mermaid: under `excludes weekends`, a duration in hours that runs into a weekend is read from Mermaid's data, which skips the weekend, while Mermaid draws the bar for the elapsed hours. A 40-hour task from Friday 20:00 reads as ending on Monday at 12:00, while its bar ends on Sunday at 12:00.
- Cause in Mermaid: under a `dateFormat` with a time, a bare date is read as the author's midnight, while Mermaid draws it from midnight UTC. A task chained after a whole-day task carries the same offset into its clock time.
- Cause in Mermaid: under `dateFormat X`, Mermaid reads the number as milliseconds, and the description gives the date Mermaid holds.
- Rare: under `dateFormat X`, a duration written as a bare number (`3600`) can give an end before the start.
- A task that runs `until` a task starting at the same moment reads "lasting one calendar day", while Mermaid draws no bar.
- A task chained after a task that does not exist reads from today's date.
- These limits also remain:
  - The takeaway names only the first critical task.
  - A repeated section name is counted as a new section.
  - A `vert` marker is read as a task.
  - `weekend friday` is not reflected in the dates.
  - `includes` is dropped.
  - Undated tasks count in the short description.
  - A list of names keeps a serial comma.
  - Tag-like text in a title is altered before it is read.
- Rare: a zero-length task reads "lasting 0 days". A typed time that a clock change skips or repeats reads a different time. Upper-case units (`2D`, `3H`, `1W`), which Mermaid does not read, give "one calendar day". A date-only end under a timed start reads "09:00 to 09:00". Fractional `M` and `y` durations drop the fraction. A night shift that ends on an excluded day is not checked against its bar.

### C4

- A boundary that Mermaid draws with nothing in it has no outline, only its name, but the description says "The picture draws one boundary".
- A drawn boundary inside another reads as two empty sibling boundaries.
- In a deployment diagram, some sentences say "boundary" where the diagram's word is "deployment node".
- "One of them external" is said even when there is only one. A deployment node with no technology reads "using "node"", which is the word the picture prints. "Four elements in four boundaries" does not say how the boundaries nest.
- Rare: when an alias is reused, so that Mermaid draws less than the code holds, the sentence about what is not drawn can start with a numeral, name only the first reused alias, or fail to name a lost element. An element written before a boundary with the same alias is listed though it is not drawn.
- Cause in Mermaid: Mermaid throws an error for a relationship into a part it does not draw, and for a global boundary with any relationship. `Boundary("", ...)` can stop Mermaid's parser from returning. Two empty boundaries are drawn on top of each other.

### Timeline

- A timeline whose first and last labels are the same reads "from 2020 to 2020" or "from Mar to Mar".
- Months written as `Sept`, in lower case, or in other languages are not recognised, so the periods are read "in the order listed" with no date span.
- A `#` inside a period label (`C# : released`) is read in full, while Mermaid draws `C` and drops the period's events.
- Rare: a period written with no events is not counted. A stray `%{ ... }` line, or a `}` inside an `accDescr { }` block, draws a label that the description does not read.

### Mindmap

- "Sub-topics" means two different things in one section: all the concepts below a branch in one sentence, and the direct children in another. So the figures can seem to disagree.
- A root with no branches reads "0 main branches" and "relatively balanced". A root alone reads "1 concepts organised into 1 levels".
- A markdown-string node is said to use "the markdown shape". Ties in "deepest path" or "most sub-topics" name only one branch.
- Rare: a `%%` comment after an icon line, or after a `:::` with no class name, is read as a node and raises the counts. An icon or a class with a comment written on a node's own line gives the node a different name from the picture.
- Rare: `accTitle:` written inside a node's brackets, or followed by a comment, is taken as the title with the bracket or comment included.

### User journey

- Mermaid draws a task for any line with a colon and a character after it, but the description counts only tasks whose score it can read as a number. Mermaid draws a neutral face where it cannot read a score (`slow`, `3/5`, or a score followed by an entity code), and a sad face, score 0, where the score is blank. Some forms draw a real face that the description does not read as a score: `.5`, `5.`, `1e1`, `0x3`, `+3` and a negative score. Every such task is drawn and not counted.
- Because of that, "most steps" counts only scored tasks. A section whose tasks have no readable score is listed with nothing under it. When no task has a readable score, the description says "0 tasks" and lists empty sections. The actors of an unscored task are not listed.
- Rare: a task line with a colon in its name (`Step 1: part 2: 3: Me`) is read differently from the picture. A score typed `03` is read as "03".
- The "highest" and "lowest" score sentences use the chart's own range, so in a chart scored only 1 and 2, "2" is called the highest. In a tie for "most steps", only one section is named.
- An entity code such as `#35;` in a name is read as typed, while the picture prints the character.
- Rare: a task or a title written on the `journey` line itself is not read.
- Rare: a frontmatter line that starts with `journey` is mistaken for the header.
- Rare: an empty `section` after the tasks is counted.
- Rare: a journey with no tasks leaves its headings empty.
- Rare: an actor named like a JavaScript property (`constructor`) can be missed or added.

### Sequence

- Participant icons other than `actor` (database, queue, control, entity, boundary) are not mentioned.
- Rare: a second `autonumber`, or one after the last message, reads "Only some messages are numbered" although every message is numbered. An `autonumber` in a diagram with no messages still gets a numbering sentence.
- Rare: a declared participant that no message touches is named in the short description. Notes in a diagram with no messages are not mentioned.
- A one-participant diagram reads "between one participant". "Which becomes active" after a decorated arrow does not say which participant becomes active. Unlabelled nested loops read "The loop ends. The loop ends." A participant exchanging with itself reads "A and A exchange".

### Quadrant

- Quoted axis and quadrant labels get a second pair of quotation marks, although Mermaid draws them without quotes.
- When every quadrant ties for the most points, all four are named. The short description names a quadrant by its label without its position, so two quadrants with one label, or a label that is a number, cannot be told apart.
- Tag-like text in a title is altered before it is read.
- Rare: statements joined with `;` on one line keep only the first. Markdown-string labels keep their backticks.

### Class

- A namespace lists its classes by id, not by their labels.
- Enumeration values are called attributes.
- Lollipop interface circles are not counted.
- A return type written with a leading colon reads "returns : void". The list of unrelated classes drops a class's generic type.
- Rare: a bracket label with two tildes (`~5 to ~10`) is read as a generic. A two-headed dependency reads "are linked". A self-association with multiplicities repeats its clause. Unusual multiplicity words are spoken as written. A label holding `&` and a tag gains a space before its colon.
- Rare. Cause partly in Mermaid: nested generics (`Map~K, List~int~~`) are garbled by Mermaid, and the description garbles them too.

### Entity relationship

- A self-relationship reads its reverse clause in the same words as the forward one (by design).
- Rare: an entity whose label matches another entity's name reads as one entity related to itself. A key repeated in a column (`PK, PK`) is read twice.

### Sankey

- Rare: a very small or negative value is read as 0, so two flows can read 0 and 0 beside a total that is not 0.
- Rare: a very large value is read in exponent form, and digits past what a double holds change.
- Rare: a doubled quotation mark inside a quoted name is read with the outer quotes kept.

### Git graph

- A commit written with `msg:` only is read by its message, while the picture draws an automatic id.
- Rare: a comment above `gitGraph` that spells `mainBranchName` renames the main branch in the words but not in the picture.
- Rare: an empty tag reads `Tagged ""`. Branches named `and` or `or` read like list words. A branch named "unlabelled branch 1" reads like the description's own words for a blank branch. A sentence about 10 or more empty branches starts with digits.

### Block

- "To the right" under a block that spans several columns can mean a block in the row below, under its right half.
- Cause in Mermaid: a block arrow with two directions (`<["x"]>(right, down)`) reads "an arrow pointing right and down", while Mermaid draws a triangle with no head.
- A repeated direction reads "up and up".

### Requirement

- A count joined to a relationship verb reads "two satisfies" or "10 traces".
- Rare: Font Awesome icon text (`fa:fa-car Car`) is read as written, while the picture draws an icon and the word.
- Rare: a name that looks like the description's own words ("unlabelled requirement 2") is told apart only by quotation marks. A requirement not drawn because an element shares its name is disclosed, but the reason is not given.

### Kanban

- A one-column board reads "one card in one column", then names the column.
- Rare: Font Awesome icon text in a column or card is read as written.
- Rare. Cause in Mermaid: when a ticket holds a `$` pattern, the description's link uses the ticket as typed, while Mermaid's link differs. A `mailto:` ticket base gives no link in the description.
- Rare: a priority typed with an entity code reads as "not drawn". A label that looks like the description's own words can be mistaken for them.

### Packet

- Several fields with one name read as one name repeated in "Widest field" and "Narrowest field".
- A field wider than one row is listed once on each row it covers.
- Rare: an empty name beside a field named like the description's "Unnamed field 2" is told apart only by quotation marks. Text-direction control characters in a name are read as written.

### Treemap

- The short description counts an item or group with value 0, which the picture draws with no area. The detailed description discloses it. When the only group has value 0, "Largest group" names it with no disclosure.
- Two items or groups with one name read as one, so one item can sound both largest and smallest.
- Rare: values are read as typed, while a `valueFormat` such as `.0%` makes the picture show percentages. A share that falls exactly on a half can round down.

### TreeView

- TreeView diagrams draw no title, but the short description names a frontmatter `title:` as if it were drawn.
- Two files with one name in different folders read as `"index.js" and "index.js"` in "Deepest level".
- Rare: a folder name with a trailing space is read with the space, as Mermaid draws it.

### Venn

- The short description counts a set of size 0, which Mermaid does not draw.
- Rare: a set or union declared twice is listed twice, and an item can be listed under both copies. A repeated id in an item's set list is read twice.

### Ishikawa

- "Most causes" counts causes under one category, but it can sound like the total.
- A very long effect makes the short description very long.
- Rare: a label that is only a quotation mark reads `"""`.
- Cause in Mermaid: Mermaid draws `A & B <br/> C` as `A &amp; B C`. The description reads `A & B C`.

### Wardley

- An `evolve` to the component's own position reads as a move.
- A heading "Components" is followed by a table with the caption "Components", so a screen reader says the word twice.
- "Spans its variants from evolution 20 to evolution 20" is said when all variants sit at one point.
- "Two more links are written in the code, not drawn" is said when no drawn link is counted.
- A very long title makes the short description very long.
- Rare: an evolved anchor reads "One component evolves". A pipeline variant with its parent's name, or two pipelines each with a variant of one name, read the same name twice.

### Cynefin

- The short description and the Summary count every item written in a domain. Mermaid draws at most three items in Confusion, and many items in one domain can spill into a neighbouring region. The overview discloses items that are not drawn.
- A very long title makes the short description very long. When all five domains tie for "most items", all five are named.
- An arrow from a domain to itself is not narrated, and Mermaid draws none.

### Architecture

- In a diagram with a junction, only the junction's own connections are listed. Direct connections between services are counted but not listed, and their labels are lost.
- An edge label is not read on a path through a junction. A line break (`<br/>`) inside an edge label is read as the tag.
- A connection between two services in groups (`{group}`) is counted but not listed.
- A service with no title is named by its id, while the picture draws only its icon.
- Some summary sentences are not supported by the picture:
  - A chain of junctions is called "hub-and-spoke".
  - Junctions count toward a "centralised pattern".
  - One arrow is called "a clear directional flow".
  - A tie names one "most common service type".
  - Services with no icons are said to be "represented by icons".
  - Three nested groups are called "a complex hierarchical organisation".
  - A service outside an empty group is said to be "organised into 1 group".
- Side wording such as "from the top to the bottom" can be heard as a direction of travel. Icon names are given in several forms, some with slashes. A junction whose only connections are to other junctions has an empty list. Arrowheads on junction edges are not read.
- Rare: a service connected to itself reads "A connects with A". Markdown in an edge label is read with its markers, and an entity code in an edge label is read as typed. Mermaid prints `&#35;` for one such code (cause in Mermaid).

### Wording we may change

These are choices of wording, not mistakes. We may change them.

- State: every state diagram is called "a lifecycle", and small counts are written in digits ("3 states").
- Wardley: a plain link is said as "is joined to". "Depends on" may suit Wardley maps better.
- Info: the short description says "Mermaid" twice.
- Architecture: small counts are written in digits.
