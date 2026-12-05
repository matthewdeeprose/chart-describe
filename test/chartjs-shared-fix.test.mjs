// These tests pin three rules of the Chart.js adapter for bar, line and pie charts, each measured in Chart.js 4.5.1.
// 1. A series whose own `hidden` is truthy is hidden, whatever the value: `1` or "yes" hides it as `true` does.
// 2. The words name the series in place of an untitled y-axis only when the legend is known to draw the name.
// 3. `parsing: false` with plain numbers draws no bar and no line, so the chart is refused.
// Each test builds a config and checks the exact result.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const DAYS = ["Mon", "Tue", "Wed"];
const HIDDEN = { supported: false, reason: "hidden-series" };
const INVALID = { supported: false, reason: "invalid-config" };

// Two series, A and B; B carries the extra dataset fields.
const twoSeries = (type, extraB = {}, options) => ({
  type,
  data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5] }, { label: "B", data: [3, 4, 3.5], ...extraB }] },
  ...(options === undefined ? {} : { options }),
});
// One named series with no y-axis title: the shape whose words change with the legend.
const oneSeries = (type, options, extra = {}) => ({
  type,
  data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], ...extra }] },
  ...(options === undefined ? {} : { options }),
});
const pie = (extra = {}, options) => ({
  type: "pie",
  data: { labels: DAYS.slice(), datasets: [{ label: "Share", data: [3, 5, 4], ...extra }] },
  ...(options === undefined ? {} : { options }),
});
const legendOff = (type) => oneSeries(type, { plugins: { legend: { display: false } } });

const NAMED_SHORT = 'A bar chart showing "Sales" for three days. Values range from 3 to 5 with an average of 4.';
const UNNAMED_SHORT = "A bar chart for three days. Values range from 3 to 5 with an average of 4.";

// ---------------------------------------------------------------------
// 1. hidden
// ---------------------------------------------------------------------

test("a bar series with hidden 1 is hidden, not counted as drawn (CD-113p F5)", () => {
  assert.deepEqual(lib.chartjs.describe(twoSeries("bar", { hidden: 1 })), HIDDEN);
});

test("every truthy hidden value hides a bar, line or pie series, as hidden: true does", () => {
  for (const hidden of [1, "yes", "false", {}, [], -1, () => false]) {
    for (const type of ["bar", "line"]) {
      assert.deepEqual(lib.chartjs.describe(twoSeries(type, { hidden })), HIDDEN, `${type}, hidden ${String(hidden)}`);
    }
    assert.deepEqual(lib.chartjs.describe(pie({ hidden })), HIDDEN, `pie, hidden ${String(hidden)}`);
  }
});

test("a falsy hidden value draws the series, and the words are those of a chart with no hidden at all", () => {
  for (const type of ["bar", "line"]) {
    const plain = lib.chartjs.describe(twoSeries(type));
    assert.equal(plain.supported, true, type);
    for (const hidden of [false, 0, -0, "", null, undefined, NaN]) {
      assert.deepEqual(lib.chartjs.describe(twoSeries(type, { hidden })), plain, `${type}, hidden ${String(hidden)}`);
    }
  }
  const plainPie = lib.chartjs.describe(pie());
  assert.equal(plainPie.supported, true);
  assert.deepEqual(lib.chartjs.describe(pie({ hidden: 0 })), plainPie, "pie, hidden 0");
});

test("hidden is read from the dataset alone, as Chart.js reads it", () => {
  const plain = lib.chartjs.describe(twoSeries("bar"));
  assert.deepEqual(lib.chartjs.describe(twoSeries("bar", {}, { datasets: { bar: { hidden: true } } })), plain, "options.datasets.bar.hidden");
  assert.deepEqual(lib.chartjs.describe(twoSeries("bar", {}, { hidden: true })), plain, "options.hidden");
});

test("toModel marks a series with hidden 1 as not shown", () => {
  const model = lib.chartjs.toModel(twoSeries("bar", { hidden: 1 }));
  assert.deepEqual(model.series.map((s) => s.shown), [true, false]);
});

test("hidden is read once per describe", () => {
  let reads = 0;
  const dataset = { label: "B", data: [3, 4, 3.5] };
  Object.defineProperty(dataset, "hidden", { enumerable: true, get: () => ++reads > 1 });
  const config = { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5] }, dataset] } };
  lib.chartjs.describe(config);
  assert.equal(reads, 1);
});

// ---------------------------------------------------------------------
// 2. the legend
// ---------------------------------------------------------------------

test("the words differ with the legend on and off, so the legend tests below can fail", () => {
  assert.equal(lib.chartjs.describe(oneSeries("bar")).short, NAMED_SHORT);
  assert.equal(lib.chartjs.describe(legendOff("bar")).short, UNNAMED_SHORT);
});

test("every form that draws no legend, or no series name in it, gives the words of a legend turned off (CD-113r R1, R2; CD-113p F7)", () => {
  const forms = {
    "legend false": { plugins: { legend: false } },
    "legend null": { plugins: { legend: null } },
    "plugins false": { plugins: false },
    "display 0": { plugins: { legend: { display: 0 } } },
    "display null": { plugins: { legend: { display: null } } },
    'display ""': { plugins: { legend: { display: "" } } },
    "display NaN": { plugins: { legend: { display: NaN } } },
    "display a function": { plugins: { legend: { display: () => false } } },
    "a labels filter": { plugins: { legend: { labels: { filter: () => false } } } },
    "generateLabels": { plugins: { legend: { labels: { generateLabels: () => [{ text: "Something else" }] } } } },
    "font size 0": { plugins: { legend: { labels: { font: { size: 0 } } } } },
    'font size "0"': { plugins: { legend: { labels: { font: { size: "0" } } } } },
    "font a function": { plugins: { legend: { labels: { font: () => ({ size: 0 }) } } } },
  };
  // Two of the forms are refused since CD-117s (owner rulings 1 and 10, register 398). With `plugins: false` the colours plugin does not run,
  // so the series is drawn in Chart.js's own 10 per cent black, below the opacity floor. A font from a function cannot be read, so its size
  // cannot be held to the text limit.
  const refused = ["plugins false", "font a function"];
  for (const type of ["bar", "line"]) {
    const off = lib.chartjs.describe(legendOff(type));
    assert.equal(off.supported, true, type);
    for (const [name, options] of Object.entries(forms)) {
      const expected = refused.includes(name) ? { supported: false, reason: "invalid-config" } : off;
      assert.deepEqual(lib.chartjs.describe(oneSeries(type, options)), expected, `${type}, ${name}`);
    }
  }
});

test("a legend Chart.js draws with the series name keeps the name", () => {
  const forms = {
    "no options": undefined,
    "plugins undefined": { plugins: undefined },
    "legend true": { plugins: { legend: true } },
    "display undefined": { plugins: { legend: { display: undefined } } },
    "display 1": { plugins: { legend: { display: 1 } } },
    "font size 12": { plugins: { legend: { labels: { font: { size: 12 } } } } },
    'font size "12px"': { plugins: { legend: { labels: { font: { size: "12px" } } } } },
    "a chart-wide font of size 0": { font: { size: 0 } },
  };
  for (const [name, options] of Object.entries(forms)) {
    assert.equal(lib.chartjs.describe(oneSeries("bar", options)).short, NAMED_SHORT, name);
  }
});

test("options.plugins null is refused for bar, line and pie: Chart.js throws and draws nothing", () => {
  assert.deepEqual(lib.chartjs.describe(oneSeries("bar", { plugins: null })), INVALID, "bar");
  assert.deepEqual(lib.chartjs.describe(oneSeries("line", { plugins: null })), INVALID, "line");
  assert.deepEqual(lib.chartjs.describe(pie({}, { plugins: null })), INVALID, "pie");
});

// ---------------------------------------------------------------------
// 3. parsing
// ---------------------------------------------------------------------

test("parsing false with plain numbers is refused at every place Chart.js reads it (CD-113r R7)", () => {
  for (const type of ["bar", "line"]) {
    assert.deepEqual(lib.chartjs.describe(oneSeries(type, { parsing: false })), INVALID, `${type}, options.parsing`);
    assert.deepEqual(lib.chartjs.describe(oneSeries(type, undefined, { parsing: false })), INVALID, `${type}, dataset parsing`);
    assert.deepEqual(lib.chartjs.describe(oneSeries(type, { datasets: { [type]: { parsing: false } } })), INVALID, `${type}, options.datasets.${type}.parsing`);
  }
  const mixed = { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5] }, { type: "line", label: "B", data: [3, 4, 3.5] }] }, options: { datasets: { line: { parsing: false } } } };
  assert.deepEqual(lib.chartjs.describe(mixed), INVALID, "a line dataset in a bar chart, options.datasets.line.parsing");
});

test("a parsing value Chart.js reads as parsing on, or does not read, changes nothing", () => {
  const plain = lib.chartjs.describe(oneSeries("bar"));
  assert.equal(plain.supported, true);
  assert.deepEqual(lib.chartjs.describe(oneSeries("bar", { parsing: false }, { parsing: true })), plain, "the dataset's true beats options false");
  assert.deepEqual(lib.chartjs.describe(oneSeries("bar", undefined, { parsing: null })), plain, "dataset parsing null");
  assert.deepEqual(lib.chartjs.describe(oneSeries("bar", { parsing: { yAxisKey: "v" } })), plain, "a parsing object");
  assert.deepEqual(lib.chartjs.describe(oneSeries("bar", { parsing: 0 })), plain, "parsing 0");
  assert.deepEqual(lib.chartjs.describe(oneSeries("bar", { datasets: { line: { parsing: false } } })), plain, "options.datasets of another type");
});

test("a pie with parsing false is drawn as a pie and described as before", () => {
  const plain = lib.chartjs.describe(pie());
  assert.equal(plain.supported, true);
  assert.deepEqual(lib.chartjs.describe(pie({}, { parsing: false })), plain, "options.parsing");
  assert.deepEqual(lib.chartjs.describe(pie({ parsing: false })), plain, "dataset parsing");
});
