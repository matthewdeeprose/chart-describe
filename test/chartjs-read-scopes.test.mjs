// readOption reads one dataset or element option from every place Chart.js 4.5.1 reads it, in Chart.js's order. Each expected
// value below is the one Chart.js 4.5.1 resolved for the same config, measured in a browser (CD-116m, 2,140 configs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const { chartjsRead } = require("./load.cjs");
const { readOption } = chartjsRead;

const DATASET_CONTEXT = { index: 0, datasetIndex: 0, type: "dataset", mode: "default", active: false };
const itemContext = (index) => ({ index, dataIndex: index, datasetIndex: 0, type: "data", mode: "default", active: false });

function chart(type, dataset = {}, options = {}) {
  return { type, data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: [3, 5, 4], ...dataset }] }, options };
}

test("a dataset option is read from the dataset, its own datasets.<type> entry, options.datasets.<type>, then options", () => {
  assert.equal(readOption(chart("bar", {}, { clip: 4 }), 0, "clip").value, 4);
  assert.equal(readOption(chart("bar", {}, { clip: 4, datasets: { bar: { clip: 3 } } }), 0, "clip").place, "options.datasets.bar");
  assert.equal(readOption(chart("bar", { datasets: { bar: { clip: 2 } } }, { datasets: { bar: { clip: 3 } } }), 0, "clip").place, "dataset.datasets.bar");
  assert.equal(readOption(chart("bar", { clip: 1, datasets: { bar: { clip: 2 } } }), 0, "clip").place, "dataset");
});

test("the dataset itself is read before its own datasets.<type> entry (the radar order, register RR5)", () => {
  const config = chart("radar", { pointRadius: 0, datasets: { radar: { pointRadius: 5 } } });
  const answer = readOption(config, 0, "radius", { element: "point", context: itemContext(0) });
  assert.equal(answer.value, 0);
  assert.equal(answer.place, "dataset");
});

test("the dataset's own datasets.<type> entry is read (parsing: false inside a bar dataset, CD-115a F1)", () => {
  const answer = readOption(chart("bar", { datasets: { bar: { parsing: false } } }), 0, "parsing", { context: DATASET_CONTEXT });
  assert.equal(answer.value, false);
  assert.equal(answer.place, "dataset.datasets.bar");
});

test("the dataset's own elements.<element> entry is read (radius 0 inside a scatter dataset, CD-115p R1)", () => {
  const answer = readOption(chart("scatter", { elements: { point: { radius: 0 } } }), 0, "radius", { element: "point", context: itemContext(0) });
  assert.equal(answer.value, 0);
  assert.equal(answer.place, "dataset.elements.point");
});

test("an element option follows the eight places in order", () => {
  const places = [
    ["dataset", (c) => (c.data.datasets[0].borderWidth = 1)],
    ["dataset.datasets.line.elements.point", (c) => (c.data.datasets[0].datasets = { line: { elements: { point: { borderWidth: 2 } }, borderWidth: 3 } })],
    ["dataset.elements.point", (c) => (c.data.datasets[0].elements = { point: { borderWidth: 4 } })],
    ["options.datasets.line.elements.point", (c) => (c.options.datasets = { line: { elements: { point: { borderWidth: 5 } }, borderWidth: 6 } })],
    ["options.elements.point", (c) => (c.options.elements = { point: { borderWidth: 7 } })],
    ["options", (c) => (c.options.borderWidth = 8)],
  ];
  // Set every place, then take them away from the top: each time the next place down answers.
  for (let skip = 0; skip < places.length; skip += 1) {
    const config = chart("line");
    places.slice(skip).forEach(([, set]) => set(config));
    assert.equal(readOption(config, 0, "borderWidth", { element: "point", context: itemContext(0) }).place, places[skip][0]);
  }
  const between = chart("line", { datasets: { line: { borderWidth: 3 } } }, { datasets: { line: { borderWidth: 6 } } });
  assert.equal(readOption(between, 0, "borderWidth", { element: "point", context: itemContext(0) }).place, "dataset.datasets.line");
});

test("the prefixed name is tried in every place before the plain name", () => {
  const config = chart("line", { borderWidth: 1 }, { pointBorderWidth: 9 });
  const answer = readOption(config, 0, "borderWidth", { element: "point", context: itemContext(0) });
  assert.deepEqual([answer.value, answer.key, answer.place], [9, "pointBorderWidth", "options"]);
  // The line element takes the plain name, which the point's prefix does not shadow.
  assert.equal(readOption(config, 0, "borderWidth", { element: "line", context: DATASET_CONTEXT }).value, 1);
});

test("undefined holds nothing; null is a value and stops the search", () => {
  assert.equal(readOption(chart("bar", { clip: undefined }, { clip: 4 }), 0, "clip").value, 4);
  const answer = readOption(chart("bar", { clip: null }, { clip: 4 }), 0, "clip");
  assert.deepEqual([answer.found, answer.value, answer.place], [true, null, "dataset"]);
});

test("a place that is not an object holds nothing, and another type's entry is never read", () => {
  const config = chart("bar", { datasets: null }, { clip: 4, datasets: { bar: "not an object", line: { clip: 9 } } });
  assert.equal(readOption(config, 0, "clip").value, 4);
  assert.equal(readOption(chart("bar", { datasets: { line: { clip: 9 } } }), 0, "clip").found, false);
});

test("a dataset's type comes from the dataset first, so a line dataset in a bar chart reads datasets.line", () => {
  const config = chart("bar", { type: "line" }, { datasets: { line: { borderWidth: 7 }, bar: { borderWidth: 9 } } });
  assert.equal(readOption(config, 0, "borderWidth", { element: "point", context: itemContext(0) }).value, 7);
});

test("nothing set anywhere is not found, so Chart.js's own default applies", () => {
  const answer = readOption(chart("line"), 0, "radius", { element: "point", context: itemContext(0) });
  assert.deepEqual([answer.found, answer.value, answer.place], [false, undefined, null]);
});

test("a scriptable function is called with the context, and its result is used even when it is undefined", () => {
  const config = chart("line", { pointRadius: (ctx) => 200 + ctx.index }, { radius: 4 });
  assert.equal(readOption(config, 0, "radius", { element: "point", context: itemContext(2) }).value, 202);
  const silent = readOption(chart("line", { radius: () => undefined }, { radius: 4 }), 0, "radius", { element: "point", context: itemContext(0) });
  assert.deepEqual([silent.found, silent.value, silent.place], [true, undefined, "dataset"]);
  assert.equal(readOption(chart("bar", { parsing: () => false }), 0, "parsing", { context: DATASET_CONTEXT }).value, false);
});

test("without a context a function or an indexable list is returned as written, marked unresolved", () => {
  const fn = () => 3;
  const answer = readOption(chart("bar", { clip: fn }), 0, "clip");
  assert.deepEqual([answer.value, answer.resolved], [fn, false]);
  assert.equal(readOption(chart("bar", { clip: [1, 2] }), 0, "clip").resolved, false);
});

test("a list is indexed by the item's index for an element and by the dataset's index for a dataset option", () => {
  assert.equal(readOption(chart("line", { radius: [12, 13, 14] }), 0, "radius", { element: "point", context: itemContext(1) }).value, 13);
  const two = chart("bar", {}, { datasets: { bar: { barThickness: [7, 8] } } });
  two.data.datasets.push({ label: "S2", data: [1, 2, 3] });
  assert.equal(readOption(two, 1, "barThickness", { context: { ...DATASET_CONTEXT, index: 1, datasetIndex: 1 } }).value, 8);
  assert.equal(readOption(chart("bar", { clip: Float64Array.from([5, 6]) }), 0, "clip", { context: DATASET_CONTEXT }).value, 5);
  // An empty list is kept as it is.
  assert.deepEqual(readOption(chart("bar", { clip: [] }, { clip: 4 }), 0, "clip", { context: DATASET_CONTEXT }).value, []);
});

test("Chart.js's descriptors: a line's fill is never indexed; a pie's or doughnut's spacing is neither called nor indexed", () => {
  assert.deepEqual(readOption(chart("line", { fill: ["origin", "end"] }), 0, "fill", { element: "line", context: DATASET_CONTEXT }).value, ["origin", "end"]);
  const fn = () => 5;
  assert.equal(readOption(chart("doughnut", { spacing: fn }), 0, "spacing", { context: DATASET_CONTEXT }).value, fn);
  assert.deepEqual(readOption(chart("pie", { spacing: [1, 2] }), 0, "spacing", { element: "arc", context: itemContext(1) }).value, [1, 2]);
  assert.equal(readOption(chart("doughnut", { cutout: (ctx) => 10 + ctx.index }), 0, "cutout", { context: DATASET_CONTEXT }).value, 10);
});

test("hidden is read from the dataset alone, as written", () => {
  assert.equal(readOption(chart("bar", {}, { hidden: true, datasets: { bar: { hidden: true } } }), 0, "hidden").found, false);
  assert.equal(readOption(chart("bar", { datasets: { bar: { hidden: true } } }), 0, "hidden").found, false);
  const fn = () => false;
  assert.equal(readOption(chart("bar", { hidden: fn }), 0, "hidden").value, fn);
});

test("an option the element does not have is never read for it", () => {
  const answer = readOption(chart("line", { fill: "origin" }), 0, "fill", { element: "point", context: itemContext(0) });
  assert.deepEqual([answer.found, answer.notRead], [false, true]);
});

test("the colours plugin's palette is read where it writes it, and only when it writes", () => {
  const bar = readOption(chart("bar", {}, { datasets: { bar: { backgroundColor: "rgb(4, 5, 6)" } } }), 0, "backgroundColor", { element: "bar", context: itemContext(0) });
  assert.deepEqual([bar.value, bar.place], ["rgba(54, 162, 235, 0.5)", "colors plugin"]);
  const line = chart("line");
  line.data.datasets.unshift({ label: "S0", data: [2, 2, 2] });
  assert.equal(readOption(line, 1, "borderColor", { element: "point", context: itemContext(0) }).value, "rgb(255, 99, 132)");
  assert.equal(readOption(chart("doughnut"), 0, "backgroundColor", { element: "arc", context: itemContext(2) }).value, "rgb(255, 159, 64)");
  assert.equal(readOption(chart("doughnut"), 0, "borderColor", { element: "arc", context: itemContext(0) }).found, false);
  assert.equal(readOption(chart("bar", { backgroundColor: null }), 0, "backgroundColor", { element: "bar", context: itemContext(0) }).place, "colors plugin");
  for (const options of [{ plugins: false }, { plugins: { colors: false } }, { plugins: { colors: null } }, { plugins: { colors: { enabled: false } } }, { borderColor: "red" }, { elements: { point: { borderColor: "red" } } }]) {
    assert.equal(readOption(chart("bar", {}, options), 0, "backgroundColor", { element: "bar", context: itemContext(0) }).found, false, JSON.stringify(options));
  }
  for (const options of [{ plugins: { colors: 0 } }, { plugins: { colors: { enabled: "0" } } }, { plugins: { colors: { enabled: () => false } } }]) {
    assert.equal(readOption(chart("bar", {}, options), 0, "backgroundColor", { element: "bar", context: itemContext(0) }).place, "colors plugin", JSON.stringify(options));
  }
  const forced = readOption(chart("bar", { backgroundColor: "rgb(1, 2, 3)" }, { plugins: { colors: { forceOverride: true } } }), 0, "backgroundColor", { element: "bar", context: itemContext(0) });
  assert.equal(forced.place, "colors plugin");
});

// Until CD-117s this test held that no rule called readOption. It is its opposite on purpose now: every rule that reads a dataset or element
// option goes through it (readOption itself, or readPlainOption, which calls it), and these are the files that do.
test("the rules read dataset and element options through readOption: the front door, the bar and line rules and the pie rules name it", () => {
  const dir = new URL("../src/", import.meta.url);
  const names = (name) => /\bread(?:Plain)?Option\b/.test(readFileSync(new URL(name, dir), "utf8"));
  const callers = readdirSync(dir).filter((name) => name.endsWith(".js") && name !== "chartjs-read.js" && names(name));
  assert.deepEqual(callers.sort(), ["chartjs-cartesian.js", "chartjs-proportion.js", "chartjs.js"]);
});
