# chart-describe

chart-describe writes plain-language descriptions of charts, for people who cannot see them. You give it the facts of a chart. It gives you words.

It works with **Chart.js**. Pass a bar, line or pie config to one call, `ChartDescribeChartJs.describe(config)`, and you get the words back. It also takes the data behind Mermaid's pie, radar and xychart diagrams: the builders below accept that shape.

It describes three kinds of chart: bar and line charts (together called xychart), pie charts, and radar charts. Every chart gets two descriptions:

- **Short.** One or two sentences. Use it as an `aria-label` or a caption.
- **Detailed.** Headed sections: how the chart is built, the main facts, and every value in a table.

The rules are fixed. The same chart always gets the same words. There is no model to train and no service to call. The library has no dependencies and no build step. Read [docs/STANDARD.md](docs/STANDARD.md) to see every wording rule.

## Try the example

[examples/chartjs.html](examples/chartjs.html) draws one Chart.js line chart and shows both descriptions. The three lines differ by colour, line style and point shape. Open the file in a browser. It works from a local file and from a web server. It loads Chart.js 4.5.1 from the jsDelivr CDN, so you need a network connection. The config and the wiring are in [examples/chartjs-example.js](examples/chartjs-example.js).

## What you get back

You ask for a description in three steps. First, build a model from the chart's facts. The model holds the words and marks which ones the chart's author wrote. Second, turn the model into the form you need: HTML, plain text or Markdown. Third, use the result.

The library escapes the author's words for you. A title such as `<script>` comes out safe in HTML, and safe in Markdown.

## Use it in a browser

Load the files with script tags, in this order:

```html
<script src="src/text.js"></script>
<script src="src/model.js"></script>
<script src="src/render.js"></script>
<script src="src/charts-shared.js"></script>
<script src="src/charts-xychart.js"></script>
<script src="src/charts-pie.js"></script>
<script src="src/charts-radar.js"></script>
<script src="src/charts.js"></script>
<script src="src/chartjs.js"></script>
```

Each file adds one object to `window`, such as `window.ChartDescribeCharts`. The last file, `chartjs.js`, is optional. It reads a Chart.js config for you. It supports bar, line and pie charts.

The renderer uses regular expression lookbehind. You need a modern browser: current Chrome, Edge, Firefox or Safari.

## Use it in Node

Load the files in the same order with `require`. Each file also puts its object on `globalThis`, because the files find each other there.

```js
for (const file of [
  "text", "model", "render", "charts-shared",
  "charts-xychart", "charts-pie", "charts-radar", "charts", "chartjs",
]) {
  require(`./src/${file}.js`);
}

const { ChartDescribeCharts, ChartDescribeModel, ChartDescribeRender } = globalThis;
```

## A worked example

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

For a radar chart, call `buildRadarModel` with a facts object. The files in `test/goldens/` hold a working input and output for every family.

### The other forms

Every model also turns into plain text and Markdown. Each call gives you `{ short, detailed }`:

```js
ChartDescribeRender.renderText(model);
ChartDescribeRender.renderMarkdown(model);
```

`renderHtml` gives you `{ shortHTML, detailed }`. The `lines` profile writes plain headings, paragraphs, lists and tables. A page that wants its own class names can pass its own profile. `chartjs.js` shows one for pie charts: `composePie` writes the pie detailed description with section wrappers and class names.

## Tests

```
npm test
```

This runs Node's built-in test runner. There is nothing to install. The test files are named in `scripts.test` in `package.json`, so add a new test file to that list. Each of the 181 goldens in `test/goldens/` is a chart input with the exact output the library gave for it. A change to any word turns a test red. Further tests check that markup in a title or a label cannot get through.

## How it differs from other tools

Other projects also help people who cannot see a chart. We know of these three, and we describe them as we understand them:

- **chart2text** writes summaries of charts with trained language models. chart-describe uses fixed rules, so its output is the same every time, and you can read the rule behind any sentence.
- **Olli** builds a tree that a screen reader user can move through, from a chart specification. chart-describe makes no interface. It writes words, and you place them in your own page.
- **Apple's `AXChartDescriptor`** lets an app describe a chart to VoiceOver on Apple devices. chart-describe works on the web and in Node, and it can write HTML and Markdown.

chart-describe covers fewer chart types than a general tool would. It aims to cover three well.

## Status

Version 0.1. The wording is settled enough to test against, and the tests pin it. Expect it to change as more people read the descriptions and tell us what helps.

## Known issues

These are behaviours we know about and have chosen to leave for now. Each entry says what you see, gives a small input that shows it, and explains why it stays. We checked each example on this version.

### A pie whose data or labels have lost their `map` method speaks where Chart.js throws

**What you see.** A pie chart whose `data` array or `labels` array has a null prototype gets a description. Chart.js 4.5.1 throws when it draws the same chart: `t.data.map is not a function` for `data`, and `e.labels.map is not a function` for `labels`. A `data` array throws only when no colours are set. A `labels` array throws whether colours are set or not.

**Example.** `{ type: "pie", data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: Object.setPrototypeOf([4, 1, 1], null) }] } }` reads "A pie chart showing the distribution of three categories. A is the largest segment at 66.7%, representing over half of the total." The same chart with the null prototype on the names instead, `{ type: "pie", data: { labels: Object.setPrototypeOf(["A", "B", "C"], null), datasets: [{ label: "S", data: [4, 1, 1] }] } }`, reads the same sentence.

**Why it stays.** Only an array that has lost its `map` method triggers it, and ordinary arrays never do. For `data`, a refusal that matches Chart.js exactly needs a check on Chart.js's colour settings. We have not added that check, or a check for `labels`.

### A `datasets` array with its own `map` is refused

**What you see.** The library refuses the chart as `hidden-series`. Chart.js draws it.

**Example.** A bar chart whose `datasets` array has its own `map` function that returns a different series is refused with the reason `hidden-series`. Chart.js draws the real dataset.

**Why it stays.** The library builds its series by calling `datasets.map`, and the replaced `map` returns objects that carry no `shown` flag. A fix means reading `datasets` by index, as `labels` are now read. We have not made that change.

### A list of category names on the scale with its own `map` names other categories than Chart.js draws

**What you see.** When you set the category names on the scale (`options.scales.x.labels`) and that list has its own `map` function, the library names the elements of the list. Chart.js copies the list with `map` and draws whatever `map` returns.

**Example.** A bar chart with `data: { labels: ["A", "B", "C", "D", "E"], datasets: [{ label: "S", data: [10, 20, 30, 40, 50] }] }`, where `options.scales.x` is `{ type: "category", labels }` and `labels` is `["P", "Q", "R", "S", "T"]` with its own `map` that returns `["X", "Y", "Z", "U", "V"]`, reads "The highest value, 50 at "T", is 67% above the average." Chart.js 4.5.1 draws the categories X, Y, Z, U and V.

**Why it stays.** Nobody replaces `map` on an option array in ordinary use. A refusal needs a check that the list's `map` is the built-in one, and that check would also refuse some lists Chart.js draws as written. We have not added it.

### Text category names on a linear or logarithmic index scale

**What you see.** When the index scale is set to a linear or logarithmic type, the library still describes the text names as categories. Chart.js parses each name as a number, so it has no place to put a bar.

**Example.** A bar chart with `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { type: "linear" } } }` reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 parses the five names to NaN on a linear scale and to null on a logarithmic one.

**Why it stays.** Text names on a number scale are a mistake in the chart's own settings, and the chart shows it. A refusal needs a check on the scale's type for every bar and line chart. We have not added it.

### A window on a linear or logarithmic index scale still describes every category

**What you see.** Years and other numbers written as text can sit on a linear or logarithmic index scale, and you can set `min` or `max` on that scale. Chart.js then shows only the categories inside the window. The library describes every category, and works the lowest value and the change over time from all of them. The same window on a category scale is refused.

**Example.** A line chart with `labels: ["2019", "2020", "2021", "2022", "2023"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { type: "linear", min: 2021 } } }` reads "A line chart showing "S" over five years. The "S" series shows a consistently increasing trend, ranging from 10 to 50." The detailed text adds "from "2019" to "2023"", "reaches its lowest point at 10 ("2019")" and "Overall increase of 400.0% from start to end." Chart.js 4.5.1 shows the window 2021 to 2023, with the 2019 and 2020 points outside the drawn area. The same window on a category scale, `options: { scales: { x: { min: 2, max: 4 } } }`, is refused with the reason `invalid-config`.

**Why it stays.** A refusal needs a check for a window on every index scale, where today the library checks only the category scale. We have not added it.

### A bar or line chart with a category list on `options.scale` is refused

**What you see.** When you set the names of the categories on `options.scale` (the singular spelling), Chart.js uses them for the category scale of a bar or line chart, before the names in the data. The library does not read them, so it gives no description for that chart. A chart whose scale entry (`options.scales.x`) carries its own list is refused too, although Chart.js uses the entry's list there and not the one on `options.scale`.

**Example.** A bar chart with `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scale: { labels: ["P", "Q", "R", "S", "T"] } }` is refused with the reason `invalid-config`. Chart.js 4.5.1 names the categories P, Q, R, S and T, where the data says A to E. Add `scales: { x: { type: "category", labels: ["V", "W", "X", "Y", "Z"] } }` and the library still refuses it, while Chart.js names the categories V, W, X, Y and Z.

**Why it stays.** `options.scale` is meant for a radial scale, and Chart.js falls back to it for a bar's scale only when a scale entry leaves a setting unset. Reading the list the way Chart.js does would mean following that fallback and the entry's own list. Few people write this for a bar chart, and a refusal is safer than a description with the wrong names.

### A window set on `options.scale` still describes every category

**What you see.** When you set `min` or `max` on `options.scale` (the singular spelling) of a bar or line chart, Chart.js shows only the categories between them. The library describes every category. A window set on `options.scales.x` (the plural spelling) is refused instead.

**Example.** A bar chart with `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scale: { min: 1, max: 3 } }` reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 shows the window 1 to 3, which is the categories B, C and D. The same window on the plural spelling, `options: { scales: { x: { min: 1, max: 3 } } }`, is refused with the reason `invalid-config`.

**Why it stays.** Few people set a window on `options.scale` for a bar chart. A refusal here would have to tell that case apart from charts whose own scale entries carry a window. We have not built that change.

### `stacked` on `options.scale` stacks in Chart.js and is described as unstacked

**What you see.** When you set `stacked` on `options.scale` (the singular spelling) of a bar or line chart with more than one dataset, Chart.js stacks the datasets. The library describes them as separate series. `stacked` on `options.scales.x` or `options.scales.y` (the plural spelling) is refused instead.

**Example.** A bar chart with `labels: ["A", "B", "C", "D", "E"]`, a dataset "S" of `[10, 20, 30, 40, 50]`, a dataset "T" of `[5, 15, 25, 35, 45]` and `options: { scale: { stacked: true } }` reads "A bar chart for five categories. The "S" series shows the highest overall values." Chart.js 4.5.1 stacks the two datasets, and the value scale runs from 0 to 100, where the same chart without `stacked` runs from 0 to 50. With `options: { scales: { x: { stacked: true }, y: { stacked: true } } }` the library refuses the chart with the reason `stacked`.

**Why it stays.** Few people set `stacked` on the singular spelling. A refusal means following the way Chart.js falls back to `options.scale`, as the two entries above describe. We have not added it.

### An `indexAxis` other than "x" or "y" is read as "x"

**What you see.** When `indexAxis` holds any other value, such as "Y" in capitals, the library describes the chart as one drawn with its categories along the x-axis. Chart.js throws for such a chart on its own. Beside a dataset with a valid axis, it draws the other dataset with its values read as positions, not as the numbers you gave.

**Example.** A bar chart with `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { indexAxis: "Y" }` reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 throws `Cannot read properties of undefined (reading 'axis')`. With two datasets, one carrying `indexAxis: "x"` and the other `indexAxis: "z"`, the library reads "A bar chart for five categories. The "S" series shows the highest overall values." Chart.js 4.5.1 draws the second dataset's values of 5 to 45 as the positions 0 to 4.

**Why it stays.** A value other than "x" or "y" is a mistake in the chart's own settings, and on its own the chart does not draw. A refusal needs a check on the value in every place Chart.js reads it. We have not added it.

### A value scale set to `type: "category"` is described by its values, where Chart.js draws positions

**What you see.** When the scale that carries the values (the vertical scale of a vertical bar or line chart) is set to the category type, Chart.js places each value at its position in the list, as 0, 1, 2 and so on. The bars or the line then follow those positions, not the values. The library describes the values.

**Example.** A bar chart with `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { y: { type: "category" } } }` reads "The highest value, 50 at "E", is 67% above the average." Chart.js 4.5.1 reads the five values as 0, 1, 2, 3 and 4.

**Why it stays.** A category scale for the values is a mistake in the chart's own settings, and the chart shows it. A refusal needs a check on the type of the value scale for every bar and line chart. We have not added it.

### A reversed index scale is described in the order of the data

**What you see.** When you set `reverse: true` on the index scale of a bar or line chart, Chart.js draws the categories in the other direction, and the words follow the order of the data, which is true of the data.

**Example.** A line chart with `labels: ["A", "B", "C", "D", "E"]`, one dataset of `[10, 20, 30, 40, 50]` and `options: { scales: { x: { reverse: true } } }` reads "A line chart showing "S" over five categories. The "S" series shows a consistently increasing trend, ranging from 10 to 50." The detailed text says "from "A" to "E"". Chart.js 4.5.1 draws A at the right-hand end and E at the left-hand end.

**Why it stays.** Nothing the description says is untrue. Saying which way the chart runs needs a check on `reverse` for every scale. We have not added it.

### An average printed as an end of the range

**What you see.** When values sit a few places apart in the last digit, the average can print as the lowest or highest value. The exact mean lies between them.

**Example.** `[2, 2.0000000000000004]` reads "Values range from 2 to 2.0000000000000004 with an average of 2." The exact mean is 2.0000000000000002. Seven values of 2.71828182846 and one of 2.7182818284599986 read "with an average of 2.71828182846", which is the top end, although the mean is an eighth of the range below it.

**Why it stays.** A fix has to judge the average on exact digits, and the search for a figure then goes beyond 17 figures. We measured it and chose not to build it yet. Values this close together are rare in real data.

### An average that prints rounded beside a percentage worked from the exact average

**What you see.** The sentence that gives the highest value works its percentage from the exact average. The average line below it prints the rounded average. The two can look as if they disagree.

**Example.** A bar chart of `[0.01, 0.04]` with the names A and B reads "The highest value, 0.04 at "B", is 60% above the average." beside "Average value: 0.03." The exact average is 0.025, and 0.04 is 60% above it. Worked from the printed 0.03, the figure would be 33%. A Mermaid xychart of the same two values reads the same pair, with "at the second point" in place of the name.

**Why it stays.** The percentage is right for the exact average, and the printed average is rounded. Changing either one changes wording that the tests pin. We have not made that change.

### A median half way between two adjacent doubles prints as one of them

**What you see.** The median line names one of the two values when the exact median is half way between them.

**Example.** Four values of 5 and four values of 5.000000000000001 read "Median value: 5." The exact median is 5.0000000000000005.

**Why it stays.** The exact-digit work that would cure the average above would cure this too. It stays for the same reason.

### A median exactly a twentieth of the range from a shorter figure can print one more decimal

**What you see.** The median is correct, but it can carry one decimal more than the band needs.

**Example.** `[-12.2, -12.8, -12.9, -12.4, -12.9, -13, -12.6, -12.6, -12.7, -12]` reads "Median value: -12.65." The band would print -12.7. `[0.21, 0.19, 0.2, 0.11, 0.12, 0.16]` reads "Median value: 0.175" where the band would print 0.18.

**Why it stays.** The printed figure is the exact median, so nothing is wrong. It is only longer than it needs to be at an exact tie.

### From 2^53 up, an average can print as an end

**What you see.** For whole numbers at or above 2^53, the average can print as the highest value although the exact mean is slightly below it.

**Example.** Seven values of 1e18 and one value three doubles below read "Values range from 999999999999999600 to 1000000000000000000 with an average of 1000000000000000000."

**Why it stays.** A printed end is the shortest digits of its double, not the double's exact value. No figure is both near the exact mean and between the two printed ends, so no change in digits can name it.

## Licence

MIT. See [LICENSE](LICENSE).
