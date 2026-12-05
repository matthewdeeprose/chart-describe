# chart-mermaid-describe

chart-mermaid-describe writes plain-language descriptions of Chart.js charts and Mermaid diagrams, for people who cannot see them. It reads the code you give Chart.js or Mermaid, and gives you a written description.

To see it work, open [examples/demo.html](examples/demo.html) in a browser. It has a Chart.js demo and a Mermaid demo. Both example pages are described under [Try the examples](#try-the-examples).

## What it works with

For Chart.js:

- Pass a bar, line or pie config to one call, `ChartDescribeChartJs.describe(config)`.
- You get the words back. See [Describe a Chart.js chart](#describe-a-chartjs-chart).

For Mermaid:

- Draw the diagram, then pass it to one call, `MermaidAccessibility.getDiagramDescriptions`.
- It describes 28 kinds: 25 diagram types and three charts (pie, radar and xychart). See [Mermaid diagrams](#mermaid-diagrams).

With no Chart.js and no Mermaid, pass your own data to one of the three chart builders. They cover bar and line charts (together called xychart), pie charts, and radar charts.

## What to know first

- The same chart always gets the same words.
- It does not use AI, and it sends nothing over the network.
- The library has no build step. The chart files need nothing else. The Mermaid modules need Mermaid on the page, because they read the diagram Mermaid has drawn.
- **Status.** Version 0.1. The wording is settled enough to test against. For the three chart kinds, the tests pin it. For the Mermaid diagram types, 1,538 reference pairs record it, and `npm test` does not run them. Expect it to change as more people read the descriptions. Tell us what helps by opening an issue at [github.com/matthewdeeprose/chart-mermaid-describe/issues](https://github.com/matthewdeeprose/chart-mermaid-describe/issues).

Read [docs/STANDARD.md](docs/STANDARD.md) to see every wording rule for the three chart kinds: pie, radar, and bar and line. A Mermaid pie, radar or xychart follows the same rules. The 25 Mermaid diagram types have no page like it yet. Their known limits are in [docs/KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md).

## What it does not do

- From Chart.js, it describes bar, line and pie charts. It refuses every other Chart.js type, and some bar, line and pie charts too, such as stacked ones. See [When the Chart.js call says no](#when-the-chartjs-call-says-no).
- From Mermaid, it describes 28 kinds: 25 diagram types and three charts. When it has no module for a Mermaid type, it writes no description and says so.
- It writes in English. It has no setting for another language.
- It writes the words. You place them in your page and connect them to the chart.
- In a chart, it does not describe colours, line styles or point shapes. In a Mermaid flowchart it does not describe link styles, and in a sequence diagram it does not describe colours.
- It has known issues. The ones you are most likely to meet are listed under [Known issues](#known-issues).

## Try the examples

[examples/demo.html](examples/demo.html) has both demos. Mermaid has a pie chart, a flowchart, a line chart, a Gantt chart and a sequence diagram. Chart.js has a bar chart and a pie chart. You can edit the values, and the descriptions update as you type.

- Open the file in a browser. It works from a local file and from a web server. We opened it both ways in a headless browser, and both showed the charts and their descriptions.
- You need a network connection. The page loads Chart.js 4.5.1 and Mermaid 11.17.2 from the jsDelivr CDN.

[examples/chartjs.html](examples/chartjs.html) is a smaller page. It draws one Chart.js line chart and shows the short and the detailed description. The three lines differ by colour, line style and point shape.

- Open the file in a browser. It works from a local file and from a web server.
- You need a network connection. The page loads Chart.js 4.5.1 from the jsDelivr CDN.
- The config and the wiring are in [examples/chartjs-example.js](examples/chartjs-example.js).

[chart-describe.css](chart-describe.css) is a stylesheet for the descriptions. It styles them under a `.chart-describe` wrapper, so it cannot touch the rest of your page. It has light, dark and forced-colours rules, and colours you can change with custom properties. The stylesheet and the CSS class keep the library's first name, `chart-describe`.

## Get the files

Clone or download this repository. The library is the `src/` folder. There is nothing to install and nothing to build.

Do not look for it on npm. `package.json` is marked `private`, so it cannot be published there.

## Use it in a browser

For charts, load these files with script tags, in this order:

```html
<script src="src/text.js"></script>
<script src="src/model.js"></script>
<script src="src/render.js"></script>
<script src="src/charts-shared.js"></script>
<script src="src/charts-xychart.js"></script>
<script src="src/charts-pie.js"></script>
<script src="src/charts-radar.js"></script>
<script src="src/charts.js"></script>
<script src="src/chartjs-read.js"></script>
<script src="src/chartjs-cartesian.js"></script>
<script src="src/chartjs-proportion.js"></script>
<script src="src/chartjs.js"></script>
```

Each file adds one object to `window`, such as `window.ChartDescribeCharts`. The last file, `chartjs.js`, is optional. It reads a Chart.js config for you, and it supports bar, line and pie charts.

Mermaid diagrams need more files: Mermaid itself, the 7 files of the Mermaid engine, the chart files, and the type modules. [test/mermaid/standalone.html](test/mermaid/standalone.html) lists them in order.

You need a current version of Chrome, Edge, Firefox or Safari. Older browsers fail, because the library uses a newer JavaScript feature (regular expression lookbehind).

## Use it in Node

Load the files in the same order with `require`. Each file also puts its object on `globalThis`, because the files find each other there.

```js
for (const file of [
  "text", "model", "render", "charts-shared",
  "charts-xychart", "charts-pie", "charts-radar", "charts", "chartjs",
]) {
  require(`./src/${file}.js`);
}

const {
  ChartDescribeCharts,
  ChartDescribeChartJs,
  ChartDescribeModel,
  ChartDescribeRender,
} = globalThis;
```

This is for the chart files. The Mermaid modules need a page, because they read the diagram Mermaid has drawn there.

## Describe a Chart.js chart

Pass the same config you give Chart.js:

```js
const result = ChartDescribeChartJs.describe(config);

if (result.supported) {
  canvas.setAttribute("aria-label", result.short);
  panel.innerHTML = result.detailed;
} else {
  console.warn(result.reason);
}
```

The result holds:

- `supported`: `true` when the library can describe the chart.
- `short`: the short description, as plain text.
- `shortHTML`: the short description, as HTML.
- `detailed`: the detailed description, as HTML.
- `reason`: why the library refused, when `supported` is `false`.

The call never throws. See [Safe output](#safe-output) before you put any of these in your page.

The words describe the chart's own settings. The page's colour, Chart.js defaults set for the whole page and plugins are outside what the library reads, and it assumes that a plugin does not hide or change the chart's marks.

### When the Chart.js call says no

The Chart.js call refuses a chart when it cannot describe it truthfully. It gives you `supported: false` and a `reason`, and it writes no description. Check `supported` each time. When it is `false`, give your reader another way to get the data.

These are the reasons:

- `no-config`: there is no config, or it has no `data`.
- `no-data`: the chart has no series, or a series with no values.
- `unsupported-type-doughnut`: the chart is a doughnut, or a pie with `cutout` set, which Chart.js draws as a ring.
- `unsupported-type-polarArea`, `unsupported-type-scatter`, `unsupported-type-bubble`, `unsupported-type-radar`: the chart is that type.
- `unsupported-type`: the chart is any other type that is not bar, line or pie.
- `unsupported-series-type`: a series has its own `type` that is not bar or line, or, in a pie, not pie.
- `multi-line-title`: the title runs over more than one line.
- `hidden-series`: a series is hidden (`hidden: true`, or any other value Chart.js reads as true, such as `1` or `"yes"`).
- `stacked`: the bars or lines are stacked.
- `named-stack-groups`: a dataset sets `stack`.
- `multiple-value-axes`: the chart has more than one value axis.
- `time-scale`: the category axis is a time axis.
- `point-data`: the data is a list of points, such as `{ x, y }`.
- `range-data`: the data is a list of `[low, high]` pairs, as in floating bars.
- `object-data`: the data is an object of named values, not a list.
- `missing-labels`: the category names are missing or empty.
- `non-string-label`: a category name is not text.
- `null-values`: a value is `null`.
- `non-numeric-values`: a value is not a finite number.
- `multi-dataset-pie`: a pie has more than one dataset.
- `pie-length-mismatch`: a pie has a different number of names and values.
- `partial-circle`: a pie does not draw a whole circle (`circumference` is not 360).
- `non-finite-total`: the values add up to more than a number can hold.
- `invalid-config`: the config is malformed, or it sets something that would make the words differ from the picture, such as a window on the category scale, `parsing: false` on a bar or line chart with plain numbers, or `options.plugins: null`.
- `builder-error`: the config passed the checks, but writing the words failed.

`invalid-config` also covers a bar, line or pie chart whose picture would not match the words. The library refuses a chart with:

- a series a reader could not see. That is a fill below 0.2 opacity with no border, a line, border or bar under 1 pixel wide, or a point under 1 pixel in radius. A series left in Chart.js's own faint grey (10% black) counts, which happens when its colours plugin is off or only some datasets set a colour.
- a bar series drawn behind another that is at least as wide (`grouped: false`).
- a pie whose values are all zero, or whose segments all have one colour with no border between them.
- a colour or a text size the library cannot read, such as `hwb()`, `lab()`, `color()`, `calc()`, or a value from a function.
- an option that makes Chart.js throw, such as `layout: null` or a scale's `ticks: null`.
- a size that can leave no room for the chart: padding over 25 pixels (layout, title and subtitle), title or subtitle text over 30 pixels, legend, axis title or tick text over 100 pixels, a legend box over 100 pixels wide or legend label padding over 50, a point radius or line width over 20, or a grid line over 20.
- an animation `delay` or `duration` over 10 seconds, an animation with an end value (`to`), an animation that loops (`loop: true`), or a `devicePixelRatio` below 0.5.
- a scale hook function such as `afterDataLimits`, a `ticks.count` over 1000, or a tick `callback` or `format` beside a `min` or `max` on the value axis.
- a series label that is a list.

The words leave out a title, an axis title or a legend name that Chart.js does not draw, or draws under 6 pixels or below 0.2 opacity. An axis title needs `display: true`, as it does in Chart.js.

## Mermaid diagrams

chart-mermaid-describe describes 25 types of Mermaid diagram.

- Each type has its own module in `src/mermaid/`, named `mermaid-accessibility-<type>.js`.
- A module gives a short and a detailed description for each diagram. Both follow what Mermaid draws.
- The manifest `MERMAID-EXPORT.json` names the Mermaid version these files were exported against: 11.17.2.

The 25 types are:

- architecture
- block
- c4
- class
- cynefin
- er
- flowchart
- gantt
- git
- info
- ishikawa
- kanban
- mindmap
- packet
- quadrant
- requirement
- sankey
- sequence
- state
- timeline
- treemap
- treeview
- user-journey
- venn
- wardley

The folder also holds modules for the Mermaid forms of the three chart kinds above (`pie`, `radar` and `xychart`). That makes 28 modules in all: the 25 types and the three charts.

For a Mermaid pie, radar or xychart, call `getDiagramDescriptions` as for any other type. Its module reads the data and passes it to the builder for you. Call a builder yourself only when you hold the data and have no Mermaid diagram. See the worked examples below.

### How to call a module

Start with the type name. Do not type it yourself. Ask the library:

```js
const diagramType = window.MermaidDiagramDetection.detectDiagramType(code);
```

The names it gives are those the modules register under, such as `flowchart`, `stateDiagram`, `userJourney` and `pieChart`. Some differ from the file-name forms in the list above: `state` is `stateDiagram`, `user-journey` is `userJourney` and `pie` is `pieChart`. A wrong name gives a fallback sentence, not a description.

Then draw the diagram, and pass the drawn SVG element, the source and the type name to `window.MermaidAccessibility.getDiagramDescriptions(svgElement, code, diagramType)`. You get back a promise of `{ short, shortHTML, detailed }`.

Here is the whole call, as one function:

```js
mermaid.initialize({ startOnLoad: false });

let counter = 0;

async function describeDiagram(code, holder) {
  // Use a new id for every call.
  const id = "diagram" + ++counter;
  let svg;

  try {
    ({ svg } = await mermaid.render(id, code));
  } catch (error) {
    // A failed render leaves a stray element in the page. Remove it.
    for (const stray of [id, "d" + id]) document.getElementById(stray)?.remove();
    throw error;
  }

  holder.innerHTML = svg;

  // Let the library find the type name. Do not type it yourself.
  const diagramType = MermaidDiagramDetection.detectDiagramType(code);

  return MermaidAccessibility.getDiagramDescriptions(
    holder.querySelector("svg"),
    code,
    diagramType,
  );
}
```

Four points about it:

- `mermaid.render` rejects when the source has a mistake, so catch the error.
- A failed render leaves one element behind, with the id `d` plus the id you gave. The function removes it.
- Call `getDiagramDescriptions` only after the render has worked. On a half-written diagram it can still describe the half it can read, although Mermaid drew nothing.
- Pass the type name from `detectDiagramType`.

Put the words in your page like this:

```js
const words = await describeDiagram(code, holder);

shortElement.innerHTML = words.shortHTML;

if (words.detailedIsAuthorText) {
  detailedElement.textContent = words.detailed;
} else {
  detailedElement.innerHTML = words.detailed;
}
```

The safety rule: when the author wrote `accTitle:` or `accDescr:`, the library does not escape that text. Show `shortHTML` with `innerHTML`, never `short`. Show `detailed` with `textContent` whenever `detailedIsAuthorText` is true. Never pass author text to `innerHTML`.

Load the files in the order `test/mermaid/standalone.html` lists them.

### When there is no Mermaid description

A Mermaid result has no `supported` field.

- When the library has no module for the type, `short` ends "No generated description is available for this diagram type."
- When a module fails, `short` ends "A description could not be generated for this diagram."
- In both cases, `detailed` has the heading "Description not available".

The result carries no flag for these cases. When the author wrote `accTitle:` or `accDescr:`, that text replaces the message.

### The standalone page

[test/mermaid/standalone.html](test/mermaid/standalone.html) shows which files to load, and in what order. It loads:

- Mermaid 11.17.2 from the jsDelivr CDN
- the 7 files of the Mermaid engine
- the 8 chart files
- the 28 type modules (the 25 types and the three charts)

The page has no input box and no button, and it describes nothing by itself. You need a network connection for Mermaid.

### How the Mermaid part is tested

`npm test` does not test the Mermaid modules. It runs the chart tests: the three builders and the Chart.js reader. A Mermaid pie, radar or xychart uses the same builders, so its wording is tested. The way its module reads the Mermaid source is not. This library holds no runner for the fixture pairs.

The 1,538 fixture pairs in `test/mermaid/fixtures/` are reference pairs, in 158 folders. Each pair has two files:

- a diagram source (`.mmd`)
- the description the engine gave for it (`.expected.json`)

`npm test` does not run them.

## What you get back

For a chart, you ask for a description in two steps:

1. Build a model from the chart's facts, with a builder such as `buildPieModel`. The model holds the words and marks which ones the chart's author wrote.
2. Turn the model into the form you need, with `renderText`, `renderMarkdown` or `renderHtml`.

The Chart.js call above does both steps for you. So does the module for a Mermaid pie, radar or xychart. The 25 Mermaid diagram modules use no model. They give you the words directly.

### The short and detailed descriptions

Every chart and every diagram gets two descriptions:

- **Short.** One or two sentences. Use it as an `aria-label` or a caption.
- **Detailed.** Headed sections. For a chart: how the chart is built, the main facts, and every value in a table. For a Mermaid diagram, the sections fit the type of diagram.

## Describe a chart from your own data: worked examples

Use a builder when you hold the data and have no Chart.js config and no Mermaid diagram. The worked examples use the calls from the steps above.

### A pie chart

Describe a pie chart:

```js
const model = ChartDescribeCharts.buildPieModel("Browser share", [
  { name: "Firefox", value: 40 },
  { name: "Chrome", value: 60 },
]);

// The short description, as plain text
ChartDescribeModel.flatten(model.short);

// The short description, as HTML
ChartDescribeRender.renderHtml(model, ChartDescribeRender.PROFILES.lines).shortHTML;
```

Both calls give this sentence. In HTML, the quotation marks come out as `&quot;`.

> A pie chart titled "Browser share" showing the distribution of two categories. Chrome is the largest segment at 60.0%, representing over half of the total.

`buildPieModel` sorts the array you pass in, so pass a copy if you need the original order.

### A bar chart

A bar chart works the same way. You pass `buildXychartModel` a chart in this shape:

```js
const model = ChartDescribeCharts.buildXychartModel({
  type: "xychart",
  title: "Sales",
  accTitle: "",
  accDescr: "",
  orientation: "vertical",
  xAxis: { kind: "band", title: null, categories: ["jan", "feb", "mar"] },
  yAxis: null,
  series: [{ kind: "bar", name: null, values: [40, 60, 80] }],
});

ChartDescribeModel.flatten(model.short);
```

> A bar chart titled "Sales" for three months. Values range from 40 to 80 with an average of 60.

The library saw that the labels are month names, so it says "three months". With labels it does not recognise, such as `north`, `south` and `east`, it says "three categories".

### A radar chart

For a radar chart, call `buildRadarModel`. It takes the title, the axes, the curves and some options. The best way to see the shape is in `test/goldens/`. That folder holds three files: `pie.json`, `radar.json` and `xychart.json`. Each file holds many entries. Each entry records an input and the exact words the library gave for it. The inputs are stored in the test's own format, so you cannot paste them straight into code.

## Plain text, Markdown and HTML

This section is about charts. For a Mermaid diagram, `getDiagramDescriptions` gives `short` as plain text, and `shortHTML` and `detailed` as HTML. It gives no Markdown.

Every model turns into plain text and Markdown. Each call gives you `{ short, detailed }`:

```js
ChartDescribeRender.renderText(model);
ChartDescribeRender.renderMarkdown(model);
```

`renderHtml` gives you `{ shortHTML, detailed }`. The short HTML is named `shortHTML`, so you cannot mix it up with the plain `short`.

`renderHtml` needs a profile. A profile says how to lay out the HTML and which class names to use.

- Use the built-in profile, `ChartDescribeRender.PROFILES.lines`, unless your page needs its own class names. It writes plain headings, paragraphs, lists and tables.
- A page that wants its own class names can pass its own profile.
- `chartjs.js` shows one for pie charts: `composePie` writes the pie detailed description with section wrappers and class names.

### What a detailed description looks like

This is `renderMarkdown(model).detailed` for the pie chart above:

```markdown
#### Chart Construction

This pie chart titled "**Browser share**" shows the distribution of categories.

The chart shows two categories:

* Chrome
* Firefox

#### Key Insights

* **Chrome is the largest segment at 60.0%, representing over half of the total.**
* Total: 100
* Largest segment: Chrome (60, 60.0%)
* Smallest segment: Firefox (40, 40.0%)

#### Complete Data Points

* Chrome: 60 (60.0%)
* Firefox: 40 (40.0%)
```

## Safe output

For a chart from a Chart.js config or from your own data, the library escapes the author's words in its HTML and Markdown outputs. A title such as `<script>` comes out safe.

- `shortHTML` and `detailed` are escaped for HTML. You can set them with `innerHTML`.
- The Markdown output is escaped for Markdown.
- `short` is plain text and is not escaped. Set it with `textContent`, or as an attribute such as `aria-label`. Never set it with `innerHTML`.

Mermaid is different. When a diagram carries its own `accTitle:` or `accDescr:`, the library gives that text back as the author typed it. See [the first row of the Mermaid known issues for all types](docs/KNOWN-ISSUES.md#all-types).

## Tests

```
npm test
```

This runs Node's built-in test runner. There is nothing to install.

- The test files are named in `scripts.test` in `package.json`. Add a new test file to that list.
- Each of the 181 goldens in `test/goldens/` is a chart input with the exact output the library gave for it. If any word changes, a test fails.
- Further tests check that markup in a title or a label cannot get through.

## Why it describes charts and diagrams in words

We give you a written description, not an interactive chart or another alternative. A screen reader reads written words without any new controls to learn, and the words still work in print and in a document you share.

The descriptions follow the practice educators recommend for describing diagrams. The detailed description uses the structure that screen reader users and many neurodivergent readers value: headings to move between sections, lists for the facts, and a data table wherever the data allows one.

Our Mermaid descriptions follow the same principles, and apply them in the way each type of diagram needs. A Gantt chart and a mindmap, for example, are described in different ways.

Many descriptions have a Key Insights section. It gives you, at a glance, what a sighted reader takes from the picture in its first 10 to 20 seconds. For a chart, that is the largest and smallest values and the total.

## How it differs from other tools

Other projects also help people who cannot see a chart. We know of these three, and we describe them as we understand them:

- **chart2text** writes summaries of charts with trained language models. chart-mermaid-describe uses fixed rules, so its output is the same every time, and you can read the rule behind any sentence.
- **Olli** builds a tree that a screen reader user can move through, from a chart specification. chart-mermaid-describe makes no interface. It writes words, and you place them in your own page.
- **Apple's `AXChartDescriptor`** lets an app describe a chart to VoiceOver on Apple devices. chart-mermaid-describe works on the web and in Node, and it can write HTML and Markdown.

chart-mermaid-describe covers three kinds of chart, fewer than a general chart tool would. It also describes 25 types of Mermaid diagram, such as flowcharts, Gantt charts and sequence diagrams.

## Known issues

Most known issues in the chart descriptions need an unusual chart. These are the ones an ordinary chart can meet:

- A category axis set to run backwards (`reverse: true`) is described in the order of the data, not the order drawn.
- A rounded average can sit beside a percentage worked from the exact average, so the two can look as if they disagree.
- A median can print with one more decimal than the rounding rule needs.

The Mermaid descriptions have their own list, by diagram type. Rows marked "Rare" need an unusual diagram. Other rows can affect an ordinary diagram. For example:

- **Flowchart.** A link label that is not a condition still reads as one: `-->|go on|` reads "If go on", and a label that starts with "if" reads "If if approved".
- **State diagram.** The description sorts states into completion, error and operational groups by the words in their names. It can misfile a state: `Published` reads as operational, and `Fail2Ban` or `NotDone` can land in the wrong group.
- For Mermaid, when a diagram carries its own `accTitle:` or `accDescr:`, the library uses that text as typed and does not escape it. See [the first row for all types](docs/KNOWN-ISSUES.md#all-types).

The full lists are in [docs/KNOWN-ISSUES.md](docs/KNOWN-ISSUES.md). Each Chart.js entry has an example.

## Licence

MIT. See [LICENSE](LICENSE).
