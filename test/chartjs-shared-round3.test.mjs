// These tests pin the shared rules of the Chart.js adapter for bar, line and pie charts that the owner ruled on (register 398) and that
// three reviews found (CD-115a F1 to F11 and the shared findings of CD-115d, CD-115p and CD-115r). Every drawn fact was measured in
// Chart.js 4.5.1 on a canvas (CD-117s). Each test builds a config and checks the exact result: the words of a named plain chart, or a refusal.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const DAYS = ["Mon", "Tue", "Wed"];
const INVALID = { supported: false, reason: "invalid-config" };
const CLEAR = "rgba(0,0,0,0)";
const RED = { backgroundColor: "rgb(200,0,0)", borderColor: "rgb(200,0,0)" };
const BLUE = { backgroundColor: "rgb(0,0,200)", borderColor: "rgb(0,0,200)" };

// One named series with no y-axis title: the shape whose words change with the legend, the title and the axis titles.
const one = (type, options, extra = {}, data = [3, 5, 4]) => ({
  type,
  data: { labels: DAYS.slice(), datasets: [{ label: type === "pie" ? "Share" : "Sales", data: data.slice(), ...extra }] },
  ...(options === undefined ? {} : { options }),
});
// Two series, A and B, each with a solid colour, so that a colour set on one does not leave the other in Chart.js's own faint grey.
const two = (type, extraB = {}, options, extraA = {}) => ({
  type,
  data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5], ...RED, ...extraA }, { label: "B", data: [3, 4, 3.5], ...BLUE, ...extraB }] },
  ...(options === undefined ? {} : { options }),
});
const legendOff = { plugins: { legend: { display: false } } };
const TYPES = ["bar", "line", "pie"];

const NAMED = 'A bar chart showing "Sales" for three days. Values range from 3 to 5 with an average of 4.';
const UNNAMED = "A bar chart for three days. Values range from 3 to 5 with an average of 4.";

test("the plain charts these tests compare with are described", () => {
  assert.equal(describe(one("bar")).short, NAMED);
  assert.equal(describe(one("bar", legendOff)).short, UNNAMED);
  for (const type of TYPES) assert.equal(describe(one(type)).supported, true, type);
  for (const type of ["bar", "line"]) assert.equal(describe(two(type)).supported, true, type);
});

// ---------------------------------------------------------------------
// parsing (CD-115a F1, F2)
// ---------------------------------------------------------------------

test("parsing false in the dataset's own datasets.<type> entry is refused: Chart.js reads it there and draws nothing (F1)", () => {
  for (const type of ["bar", "line"]) assert.deepEqual(describe(one(type, undefined, { datasets: { [type]: { parsing: false } } })), INVALID, type);
  const mixed = two("bar", { type: "line", datasets: { line: { parsing: false } } });
  assert.deepEqual(describe(mixed), INVALID);
});

test("parsing from a function is refused at every place: Chart.js calls it, and the config cannot say what it answers (F2)", () => {
  const off = () => false;
  for (const type of ["bar", "line"]) {
    assert.deepEqual(describe(one(type, { parsing: off })), INVALID, `${type}, options`);
    assert.deepEqual(describe(one(type, undefined, { parsing: off })), INVALID, `${type}, dataset`);
    assert.deepEqual(describe(one(type, { datasets: { [type]: { parsing: off } } })), INVALID, `${type}, options.datasets`);
  }
});

test("a parsing value nearer the dataset beats parsing false further out, as in Chart.js, and the chart is described", () => {
  for (const type of ["bar", "line"]) {
    const plain = describe(one(type));
    assert.deepEqual(describe(one(type, { parsing: false }, { parsing: true })), plain, `${type}, the dataset`);
    assert.deepEqual(describe(one(type, { parsing: false }, { datasets: { [type]: { parsing: true } } })), plain, `${type}, the dataset's own datasets entry`);
  }
});

// ---------------------------------------------------------------------
// options that make Chart.js throw (F3)
// ---------------------------------------------------------------------

test("an option Chart.js reads a property of, set to null, is refused for bar, line and pie: Chart.js throws and draws nothing (F3)", () => {
  const thrown = {
    "plugins null": { plugins: null },
    "layout null": { layout: null },
    "elements.bar null": { elements: { bar: null } },
    "elements.line null": { elements: { line: null } },
    "elements.point null": { elements: { point: null } },
    "elements.arc null": { elements: { arc: null } },
    "legend a list": { plugins: { legend: [] } },
    "legend labels null": { plugins: { legend: { labels: null } } },
    "legend title null": { plugins: { legend: { title: null } } },
    "y title null": { scales: { y: { title: null } } },
    "y ticks null": { scales: { y: { ticks: null } } },
    "y grid null": { scales: { y: { grid: null } } },
    "y border null": { scales: { y: { border: null } } },
    "x title null": { scales: { x: { title: null } } },
    "x ticks null": { scales: { x: { ticks: null } } },
    "x grid null": { scales: { x: { grid: null } } },
    "x border null": { scales: { x: { border: null } } },
  };
  for (const type of TYPES) for (const [name, options] of Object.entries(thrown)) assert.deepEqual(describe(one(type, options)), INVALID, `${type}, ${name}`);
});

test("a null Chart.js draws beside changes nothing", () => {
  const drawn = {
    "elements null": { elements: null },
    "layout a list": { layout: [] },
    "layout padding null": { layout: { padding: null } },
    "title a list": { plugins: { title: [] } },
    "subtitle null": { plugins: { subtitle: null } },
    "y ticks font null": { scales: { y: { ticks: { font: null } } } },
    "animations null": { animations: null },
  };
  for (const type of TYPES) {
    const plain = describe(one(type));
    for (const [name, options] of Object.entries(drawn)) assert.deepEqual(describe(one(type, options)), plain, `${type}, ${name}`);
  }
  // A legend that is not drawn never reads its labels or its title.
  const off = describe(one("bar", legendOff));
  assert.deepEqual(describe(one("bar", { plugins: { legend: { display: false, labels: null } } })), off);
  assert.deepEqual(describe(one("bar", { plugins: { legend: { display: false, title: null } } })), off);
});

// ---------------------------------------------------------------------
// axis titles (ruling 3; F4, F5)
// ---------------------------------------------------------------------

test("a y-axis title Chart.js does not draw is not used: the words are those of the chart with no title (F4)", () => {
  const undrawn = {
    "no display key": { title: { text: "Revenue" } },
    "display 0": { title: { text: "Revenue", display: 0 } },
    "display null": { title: { text: "Revenue", display: null } },
    'display ""': { title: { text: "Revenue", display: "" } },
    "the axis not shown": { title: { text: "Revenue", display: true }, display: false },
    "the axis display 0": { title: { text: "Revenue", display: true }, display: 0 },
    "a clear colour": { title: { text: "Revenue", display: true, color: CLEAR } },
    "a font of size 0": { title: { text: "Revenue", display: true, font: { size: 0 } } },
    "a font of size 5": { title: { text: "Revenue", display: true, font: { size: 5 } } },
    "display from a function": { title: { text: "Revenue", display: () => true } },
  };
  for (const type of ["bar", "line"]) {
    for (const [name, y] of Object.entries(undrawn)) {
      const expected = describe(one(type, { scales: { y: y.display === undefined ? {} : { display: y.display } } }));
      assert.equal(expected.supported, true);
      assert.deepEqual(describe(one(type, { scales: { y } })), expected, `${type}, ${name}`);
    }
  }
});

test("a y-axis title Chart.js draws is used", () => {
  const titled = 'A bar chart showing "Revenue" for three days. Values range from 3 to 5 with an average of 4.';
  for (const y of [{ title: { text: "Revenue", display: true } }, { title: { text: "Revenue", display: 1 }, display: "auto" }, { title: { text: "Revenue", display: true, font: { size: 6 } } }]) {
    assert.equal(describe(one("bar", { scales: { y } })).short, titled, JSON.stringify(y));
  }
  // `options.color` does not reach an axis title (measured: it stays Chart.js's grey), and the legend's name it does clear is not needed here.
  assert.equal(describe(one("bar", { color: CLEAR, scales: { y: { title: { text: "Revenue", display: true } } } })).short, titled);
});

test("an x-axis title Chart.js does not draw is not used, so three days stay three days (F5)", () => {
  for (const x of [{ title: { text: "Weekday" } }, { title: { text: "Weekday", display: 0 } }, { title: { text: "Weekday", display: true, color: "transparent" } }]) {
    assert.deepEqual(describe(one("bar", { scales: { x } })), describe(one("bar")), JSON.stringify(x));
  }
  assert.equal(describe(one("bar", { scales: { x: { title: { text: "Weekday", display: true } } } })).short, 'A bar chart showing "Sales" for three categories. Values range from 3 to 5 with an average of 4.');
});

test("toModel gives no title to an axis whose title is not drawn", () => {
  const model = lib.chartjs.toModel(one("bar", { scales: { x: { title: { text: "Weekday" } }, y: { title: { text: "Revenue" } } } }));
  assert.equal(model.domainAxis.title, null);
  assert.equal(model.valueAxis, null);
  const drawn = lib.chartjs.toModel(one("bar", { scales: { x: { title: { text: "Weekday", display: true } }, y: { title: { text: "Revenue", display: true } } } }));
  assert.equal(drawn.domainAxis.title, "Weekday");
  assert.equal(drawn.valueAxis.title, "Revenue");
});

// ---------------------------------------------------------------------
// the chart title (ruling 1; F6, CD-115p R10, CD-115r RR20)
// ---------------------------------------------------------------------

test("a chart title Chart.js does not draw, or draws too small or too faint to see, leaves the words (F6, R10, RR20)", () => {
  const unseen = {
    "display from a function": { display: () => false, text: "Takings" },
    "a clear colour": { display: true, text: "Takings", color: CLEAR },
    "the word transparent": { display: true, text: "Takings", color: "transparent" },
    "opacity 0.19": { display: true, text: "Takings", color: "rgba(0,0,0,0.19)" },
    "a font of size 0": { display: true, text: "Takings", font: { size: 0 } },
    "a font of size 5.9": { display: true, text: "Takings", font: { size: 5.9 } },
    'a font of size "5"': { display: true, text: "Takings", font: { size: "5" } },
  };
  for (const type of TYPES) {
    const plain = describe(one(type));
    for (const [name, title] of Object.entries(unseen)) assert.deepEqual(describe(one(type, { plugins: { title } })), plain, `${type}, ${name}`);
  }
});

test("a chart title at the floors is used, and options.color does not hide it", () => {
  const titled = 'A bar chart titled "Takings" showing "Sales" for three days. Values range from 3 to 5 with an average of 4.';
  for (const title of [{ display: true, text: "Takings" }, { display: true, text: "Takings", color: "rgba(0,0,0,0.2)", font: { size: 6 } }, { display: true, text: "Takings", font: { size: "6" } }]) {
    assert.equal(describe(one("bar", { plugins: { title } })).short, titled, JSON.stringify(title));
  }
  // `options.color` clears the legend's name and not the title (measured).
  assert.equal(describe(one("bar", { color: CLEAR, plugins: { title: { display: true, text: "Takings" } } })).short, 'A bar chart titled "Takings" for three days. Values range from 3 to 5 with an average of 4.');
});

test("a title that is a list is still refused when it is drawn, and is not when it is not", () => {
  assert.deepEqual(describe(one("bar", { plugins: { title: { display: true, text: ["a", "b"] } } })), { supported: false, reason: "multi-line-title" });
  assert.deepEqual(describe(one("bar", { plugins: { title: { display: true, text: ["a", "b"], color: CLEAR } } })), describe(one("bar")));
});

// ---------------------------------------------------------------------
// the legend's series name (rulings 1 and 10; F7, F8, F9)
// ---------------------------------------------------------------------

test("legend text a reader cannot see gives the words of a legend turned off (F7, F8, F9)", () => {
  const unseen = {
    "labels.color clear": { plugins: { legend: { labels: { color: CLEAR } } } },
    "labels.color transparent": { plugins: { legend: { labels: { color: "transparent" } } } },
    "labels.color #00000000": { plugins: { legend: { labels: { color: "#00000000" } } } },
    "labels.color at 0.19": { plugins: { legend: { labels: { color: "rgba(0,0,0,0.19)" } } } },
    "options.color clear": { color: CLEAR },
    "font size Number.MIN_VALUE": { plugins: { legend: { labels: { font: { size: Number.MIN_VALUE } } } } },
    "font size 0.4": { plugins: { legend: { labels: { font: { size: 0.4 } } } } },
    "font size 1": { plugins: { legend: { labels: { font: { size: 1 } } } } },
    'font size "1e3"': { plugins: { legend: { labels: { font: { size: "1e3" } } } } },
    "font size 5": { plugins: { legend: { labels: { font: { size: 5 } } } } },
    "maxHeight 1": { plugins: { legend: { maxHeight: 1 } } },
    "maxHeight 14": { plugins: { legend: { maxHeight: 14 } } },
    "maxWidth 30 on the right": { plugins: { legend: { position: "right", maxWidth: 30 } } },
    "a position Chart.js does not know": { plugins: { legend: { position: "middle" } } },
  };
  for (const type of ["bar", "line"]) {
    const off = describe(one(type, legendOff));
    for (const [name, options] of Object.entries(unseen)) assert.deepEqual(describe(one(type, options)), off, `${type}, ${name}`);
  }
});

test("legend text at the floors keeps the series name", () => {
  for (const options of [{ plugins: { legend: { labels: { color: "rgba(0,0,0,0.2)", font: { size: 6 } } } } }, { plugins: { legend: { labels: { font: null } } } }, { plugins: { legend: { maxHeight: 0 } } }, { plugins: { legend: { position: "bottom" } } }]) {
    assert.equal(describe(one("bar", options)).short, NAMED, JSON.stringify(options));
  }
});

// ---------------------------------------------------------------------
// size limits (ruling 10; F9, CD-115p R11, CD-115d E13)
// ---------------------------------------------------------------------

test("an option over a size limit is refused for bar, line and pie, and the same option at the limit is not (ruling 10)", () => {
  const pairs = {
    "layout padding": [{ layout: { padding: 50 } }, { layout: { padding: 51 } }],
    "layout padding, one side": [{ layout: { padding: { left: 50 } } }, { layout: { padding: { left: 300, right: 300 } } }],
    "title padding": [{ plugins: { title: { display: true, text: "T", padding: 50 } } }, { plugins: { title: { display: true, text: "T", padding: 200 } } }],
    "title padding, one side": [{ plugins: { title: { display: true, text: "T", padding: { top: 50 } } } }, { plugins: { title: { display: true, text: "T", padding: { top: 51 } } } }],
    "title text": [{ plugins: { title: { display: true, text: "T", font: { size: 100 } } } }, { plugins: { title: { display: true, text: "T", font: { size: 400 } } } }],
    "subtitle padding": [{ plugins: { subtitle: { display: true, text: "S", padding: 50 } } }, { plugins: { subtitle: { display: true, text: "S", padding: 200 } } }],
    "subtitle text": [{ plugins: { subtitle: { display: true, text: "S", font: { size: 100 } } } }, { plugins: { subtitle: { display: true, text: "S", font: { size: 101 } } } }],
    "legend text": [{ plugins: { legend: { labels: { font: { size: 100 } } } } }, { plugins: { legend: { labels: { font: { size: 5000 } } } } }],
    "legend box width": [{ plugins: { legend: { labels: { boxWidth: 100 } } } }, { plugins: { legend: { labels: { boxWidth: 5000 } } } }],
    "legend label padding": [{ plugins: { legend: { labels: { padding: 50 } } } }, { plugins: { legend: { labels: { padding: 51 } } } }],
  };
  for (const type of TYPES) {
    for (const [name, [atLimit, over]] of Object.entries(pairs)) {
      assert.equal(describe(one(type, atLimit)).supported, true, `${type}, ${name}, at the limit`);
      assert.deepEqual(describe(one(type, over)), INVALID, `${type}, ${name}, over the limit`);
    }
  }
});

test("a scale's text and grid lines have limits too, and a title or subtitle that is off is not tested", () => {
  const pairs = {
    "axis title text": [{ scales: { y: { title: { display: true, text: "R", font: { size: 100 } } } } }, { scales: { y: { title: { display: true, text: "R", font: { size: 101 } } } } }],
    "tick text": [{ scales: { y: { ticks: { font: { size: 100 } } } } }, { scales: { y: { ticks: { font: { size: 101 } } } } }],
    "grid line width": [{ scales: { x: { grid: { lineWidth: 20 } } } }, { scales: { x: { grid: { lineWidth: 21 } } } }],
    "grid line widths in a list": [{ scales: { x: { grid: { lineWidth: [1, 20] } } } }, { scales: { x: { grid: { lineWidth: [1, 21] } } } }],
  };
  for (const type of ["bar", "line"]) {
    for (const [name, [atLimit, over]] of Object.entries(pairs)) {
      assert.equal(describe(one(type, atLimit)).supported, true, `${type}, ${name}, at the limit`);
      assert.deepEqual(describe(one(type, over)), INVALID, `${type}, ${name}, over the limit`);
    }
    assert.deepEqual(describe(one(type, { scales: { x: { grid: { lineWidth: () => 1 } } } })), INVALID, `${type}, a grid width from a function`);
  }
  const plain = describe(one("bar"));
  assert.deepEqual(describe(one("bar", { plugins: { title: { display: false, text: "T", padding: 200, font: { size: 400 } } } })), plain);
  assert.deepEqual(describe(one("bar", { plugins: { subtitle: { text: "S", padding: 200 } } })), plain);
});

test("a line series' point radius or line width over 20 is refused, and 20 is not", () => {
  assert.equal(describe(two("line", { pointRadius: 20, borderWidth: 20 })).supported, true);
  assert.deepEqual(describe(two("line", { pointRadius: 21 })), INVALID);
  assert.deepEqual(describe(two("line", { borderWidth: 21 })), INVALID);
  assert.deepEqual(describe(two("line", {}, { elements: { point: { radius: 21 } } })), INVALID);
  assert.deepEqual(describe(two("line", { pointRadius: [3, 21, 3] })), INVALID);
});

// ---------------------------------------------------------------------
// a font or a colour that cannot be read (ruling 1)
// ---------------------------------------------------------------------

test("a text size or colour the library cannot read is refused, never trusted", () => {
  const unread = {
    "a title font from a function": { plugins: { title: { display: true, text: "T", font: () => ({ size: 3 }) } } },
    "a title size from a function": { plugins: { title: { display: true, text: "T", font: { size: () => 3 } } } },
    "a title colour from a function": { plugins: { title: { display: true, text: "T", color: () => CLEAR } } },
    "a title colour in hwb": { plugins: { title: { display: true, text: "T", color: "hwb(0 0% 0% / 0)" } } },
    "a legend colour in oklch": { plugins: { legend: { labels: { color: "oklch(60% 0.15 50 / 0)" } } } },
    "a chart colour in color()": { color: "color(srgb 1 0 0 / 0)" },
    "a legend font from a function": { plugins: { legend: { labels: { font: () => ({ size: 0 }) } } } },
    "an axis title colour in lab": { scales: { y: { title: { display: true, text: "R", color: "lab(50% 40 59.5 / 0)" } } } },
  };
  for (const [name, options] of Object.entries(unread)) assert.deepEqual(describe(one("bar", options)), INVALID, name);
});

test("a series colour the library cannot read is refused, whatever it would draw", () => {
  for (const colour of ["hwb(0 0% 0%)", "hwb(0 0% 0% / 0)", "color-mix(in srgb, red, blue)", "rgb(calc(100 + 100) 0 0)", "currentcolor", () => "red"]) {
    assert.deepEqual(describe(two("bar", { backgroundColor: colour })), INVALID, `bar, ${String(colour)}`);
    assert.deepEqual(describe(two("line", { borderColor: colour })), INVALID, `line, ${String(colour)}`);
    assert.deepEqual(describe(one("pie", undefined, { backgroundColor: colour })), INVALID, `pie, ${String(colour)}`);
  }
  // A null colour is a value Chart.js uses, and a canvas does not read it, where another dataset's colour keeps the colours plugin from writing.
  assert.deepEqual(describe(two("bar", { backgroundColor: null })), INVALID);
  // On its own the plugin paints over it with the palette (CD-116m), so the chart is the plain one.
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: null })), describe(one("pie")));
});

// ---------------------------------------------------------------------
// animation, pixel ratio, scale hooks and ticks (ruling 2; RR16, RR18, E10 to E12, E14)
// ---------------------------------------------------------------------

test("an animation delay or duration over 10 seconds is refused, at every place Chart.js reads it (RR16, E12)", () => {
  for (const type of TYPES) {
    assert.deepEqual(describe(one(type, { animation: { delay: 10001 } })), INVALID, `${type}, delay`);
    assert.deepEqual(describe(one(type, { animation: { duration: 1e9 } })), INVALID, `${type}, duration`);
    assert.deepEqual(describe(one(type, { animation: { delay: () => 0 } })), INVALID, `${type}, a delay from a function`);
    assert.deepEqual(describe(one(type, undefined, { animation: { delay: 60000 } })), INVALID, `${type}, the dataset`);
    assert.deepEqual(describe(one(type, { datasets: { [type]: { animation: { duration: 60000 } } } })), INVALID, `${type}, options.datasets`);
    assert.deepEqual(describe(one(type, undefined, { datasets: { [type]: { animation: { duration: 60000 } } } })), INVALID, `${type}, the dataset's own datasets entry`);
    assert.deepEqual(describe(one(type, { animations: { numbers: { duration: 1e9 } } })), INVALID, `${type}, one property's duration`);
    const plain = describe(one(type));
    for (const animation of [false, {}, { delay: 10000, duration: 10000 }, { duration: 0 }, { easing: "linear" }]) {
      assert.deepEqual(describe(one(type, { animation })), plain, `${type}, ${JSON.stringify(animation)}`);
    }
  }
});

test("an animation with an end value is refused: Chart.js finishes on a picture that is not the data's (E10, E11)", () => {
  for (const type of TYPES) {
    assert.deepEqual(describe(one(type, { animations: { numbers: { to: 0 } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { animations: { hole: { type: "number", properties: ["innerRadius"], to: 60 } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { animations: { y: { from: 0 } } })), describe(one(type)), `${type}, a start value only`);
  }
});

test("a devicePixelRatio below 0.5 is refused, and one Chart.js does not use is not (E14)", () => {
  for (const type of TYPES) {
    const plain = describe(one(type));
    for (const ratio of [0.49, 0.1, 0.01, "0.01", -1, () => 0.01, "x"]) assert.deepEqual(describe(one(type, { devicePixelRatio: ratio })), INVALID, `${type}, ${String(ratio)}`);
    for (const ratio of [0.5, 1, 2, "2", 0, "", null, undefined]) assert.deepEqual(describe(one(type, { devicePixelRatio: ratio })), plain, `${type}, ${String(ratio)}`);
  }
});

test("a scale hook function is refused: it can move the axis after the config was read (ruling 2)", () => {
  for (const type of ["bar", "line"]) {
    for (const hook of ["afterDataLimits", "beforeFit", "afterBuildTicks", "beforeUpdate"]) {
      assert.deepEqual(describe(one(type, { scales: { y: { [hook]: () => {} } } })), INVALID, `${type}, ${hook}`);
    }
    assert.deepEqual(describe(one(type, { scales: { y: { afterDataLimits: undefined, beforeFit: null } } })), describe(one(type)), `${type}, hooks that are not functions`);
  }
});

test("a tick count over 1000 is refused, and a tick count Chart.js draws in milliseconds is not (RR18)", () => {
  for (const type of ["bar", "line"]) {
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { count: 1001 } } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { count: 1e6 } } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { count: () => 5 } } } })), INVALID, type);
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { count: 1000 } } } })), describe(one(type)), type);
  }
});

test("a tick callback or format is refused only beside a min or max, because only then do the words state the axis's ends (ruling 2)", () => {
  const callback = (value) => String(value * 2);
  for (const type of ["bar", "line"]) {
    assert.deepEqual(describe(one(type, { scales: { y: { min: 0, max: 100, ticks: { callback } } } })), INVALID, `${type}, both ends`);
    assert.deepEqual(describe(one(type, { scales: { y: { max: 100, ticks: { callback } } } })), INVALID, `${type}, one end`);
    assert.deepEqual(describe(one(type, { scales: { y: { min: 0, ticks: { format: { style: "percent" } } } } })), INVALID, `${type}, a format`);
    assert.deepEqual(describe(one(type, { scales: { y: { ticks: { callback } } } })), describe(one(type)), `${type}, no end set`);
    assert.deepEqual(describe(one(type, { scales: { y: { min: 0, max: 100 }, x: { ticks: { callback } } } })), describe(one(type, { scales: { y: { min: 0, max: 100 } } })), `${type}, a callback on the other axis`);
  }
  assert.match(describe(one("bar", { scales: { y: { min: 0, max: 100 } } })).detailed, /the y-axis runs from 0 to 100/);
});

// ---------------------------------------------------------------------
// a series drawn with nothing, or below a floor (rulings 1 and 4; F10)
// ---------------------------------------------------------------------

test("a bar series drawn with nothing is refused (F10)", () => {
  const unseen = {
    "a clear fill": { backgroundColor: CLEAR },
    "the word transparent": { backgroundColor: "transparent" },
    "a fill at 0.19": { backgroundColor: "rgba(0,0,200,0.19)" },
    "a clear fill and a clear border": { backgroundColor: CLEAR, borderWidth: 3, borderColor: CLEAR },
    "a clear fill and a border of half a pixel": { backgroundColor: CLEAR, borderWidth: 0.5 },
    "one bar of three clear": { backgroundColor: ["red", CLEAR, "blue"] },
    "a thickness of 0": { barThickness: 0 },
    "a thickness of half a pixel": { barThickness: 0.5 },
    "a largest thickness of 0": { maxBarThickness: 0 },
    "a bar percentage of 0": { barPercentage: 0 },
    "a category percentage of 0": { categoryPercentage: 0 },
    "a thickness from a function": { barThickness: () => 10 },
  };
  for (const [name, extraB] of Object.entries(unseen)) assert.deepEqual(describe(two("bar", extraB)), INVALID, name);
  assert.deepEqual(describe(two("bar", {}, { elements: { bar: { backgroundColor: CLEAR } } }, { backgroundColor: undefined })), INVALID, "options.elements.bar");
});

test("a bar series at the floors is described", () => {
  const plain = describe(two("bar"));
  const seen = {
    "a fill at 0.2": { backgroundColor: "rgba(0,0,200,0.2)" },
    "a clear fill and a border of one pixel": { backgroundColor: CLEAR, borderWidth: 1 },
    "a thickness of one pixel": { barThickness: 1 },
    "a flex thickness": { barThickness: "flex" },
    "a fill for each bar": { backgroundColor: ["red", "green", "blue"] },
  };
  for (const [name, extraB] of Object.entries(seen)) assert.deepEqual(describe(two("bar", extraB)), plain, name);
});

test("a line series drawn with nothing is refused (F10)", () => {
  const unseen = {
    "no line and no points": { showLine: false, pointRadius: 0 },
    "a clear line and no points": { borderColor: CLEAR, pointRadius: 0 },
    "a line of width 0 and no points": { borderWidth: 0, pointRadius: 0 },
    "a line of half a pixel and no points": { borderWidth: 0.5, pointRadius: 0 },
    "a line at 0.1 and no points": { borderColor: "rgba(0,0,0,0.1)", pointRadius: 0 },
    "every colour clear": { borderColor: CLEAR, backgroundColor: CLEAR, pointBorderColor: CLEAR, pointBackgroundColor: CLEAR },
    "no line and points of half a pixel": { showLine: false, pointRadius: 0.5 },
    "no line and pointStyle false": { showLine: false, pointStyle: false },
    "no line and one point of three with no radius": { showLine: false, pointRadius: [3, 0, 3] },
    "no line and a clear point with no border": { showLine: false, pointBackgroundColor: CLEAR, pointBorderWidth: 0 },
    "no line and a radius from a function": { showLine: false, pointRadius: () => 3 },
  };
  for (const [name, extraB] of Object.entries(unseen)) assert.deepEqual(describe(two("line", extraB)), INVALID, name);
  assert.deepEqual(describe(two("line", {}, { datasets: { line: { showLine: false } }, elements: { point: { radius: 0 } } })), INVALID, "options");
  // One value has no line to draw, so its point is all there is.
  const single = (extra) => ({ type: "line", data: { labels: ["Mon"], datasets: [{ label: "Sales", data: [3], ...extra }] } });
  assert.deepEqual(describe(single({ pointRadius: 0 })), INVALID);
  assert.equal(describe(single({})).supported, true);
});

test("a line series with its line or its points in the picture is described", () => {
  const plain = describe(two("line"));
  const seen = {
    "points off alone": { pointRadius: 0 },
    "the line off alone": { showLine: false },
    "no line and points of one pixel": { showLine: false, pointRadius: 1 },
    "a line of one pixel and no points": { borderWidth: 1, pointRadius: 0 },
    "a line at 0.2 and no points": { borderColor: "rgba(0,0,200,0.2)", pointRadius: 0 },
    "no line and a clear point with a border": { showLine: false, pointBackgroundColor: CLEAR, pointBorderWidth: 1 },
  };
  for (const [name, extraB] of Object.entries(seen)) assert.deepEqual(describe(two("line", extraB)), plain, name);
});

test("a series left in Chart.js's own 10 per cent black is below the opacity floor, and is refused", () => {
  // The colours plugin gives every series a palette colour unless it is off or a colour is set somewhere it looks.
  const plain = (type, extraB, options) => ({ type, data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5] }, { label: "B", data: [3, 4, 3.5], ...extraB }] }, ...(options ? { options } : {}) });
  for (const type of ["bar", "line"]) {
    assert.equal(describe(plain(type, {})).supported, true, `${type}, the palette`);
    assert.deepEqual(describe(plain(type, {}, { plugins: { colors: { enabled: false } } })), INVALID, `${type}, the plugin off`);
    assert.deepEqual(describe(plain(type, {}, { plugins: false })), INVALID, `${type}, every plugin off`);
    assert.deepEqual(describe(plain(type, { backgroundColor: "rgb(0,0,200)", borderColor: "rgb(0,0,200)" })), INVALID, `${type}, a colour on B alone`);
  }
});

test("a colour set where the colours plugin does not look is painted over by the palette, so the series is drawn (CD-116m)", () => {
  const plain = { type: "bar", data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 1.5] }, { label: "B", data: [3, 4, 3.5] }] } };
  const painted = { ...plain, options: { datasets: { bar: { backgroundColor: CLEAR } } } };
  assert.deepEqual(describe(painted), describe(plain));
});

// ---------------------------------------------------------------------
// bars drawn on top of each other (ruling 4; F11)
// ---------------------------------------------------------------------

test("a bar series behind another that is at least as wide is refused (F11)", () => {
  const ungrouped = { datasets: { bar: { grouped: false } } };
  assert.deepEqual(describe(two("bar", {}, ungrouped)), INVALID, "the same width");
  assert.deepEqual(describe(two("bar", {}, { grouped: false })), INVALID, "options.grouped");
  assert.deepEqual(describe(two("bar", { barPercentage: 0.5 }, ungrouped)), INVALID, "the one behind is narrower");
  assert.deepEqual(describe(two("bar", { order: 0 }, ungrouped, { order: 1 })), INVALID, "B drawn on top by its order, the same width");
  assert.deepEqual(describe(two("bar", { grouped: false })), INVALID, "B alone not grouped: A takes the whole category");
  assert.deepEqual(describe(two("bar", {}, undefined, { grouped: false })), INVALID, "A alone not grouped");
  assert.deepEqual(describe(two("bar", { barThickness: 10 }, ungrouped, { barThickness: 20 })), INVALID, "in pixels");
  assert.deepEqual(describe(two("bar", { barThickness: 10 }, ungrouped)), INVALID, "one in pixels and one in shares cannot be compared");
});

test("a bar series behind a narrower one shows at its sides, and is described", () => {
  const ungrouped = { datasets: { bar: { grouped: false } } };
  const plain = describe(two("bar"));
  assert.deepEqual(describe(two("bar", {}, ungrouped, { barPercentage: 0.5 })), plain, "the one on top is narrower");
  assert.deepEqual(describe(two("bar", { barThickness: 20 }, ungrouped, { barThickness: 10 })), plain, "in pixels");
  assert.deepEqual(describe(two("bar", {}, { datasets: { bar: { grouped: true } } })), plain, "grouped");
  // A line and a bar are different marks, and one bar series has nothing behind it.
  assert.equal(describe(two("bar", { type: "line" }, ungrouped)).supported, true);
  assert.equal(describe(one("bar", ungrouped)).supported, true);
});

// ---------------------------------------------------------------------
// a series label that is a list (CD-115r RR21)
// ---------------------------------------------------------------------

test("a series label that is a list is refused for a bar or line: Chart.js draws it on two lines of the legend (RR21)", () => {
  for (const type of ["bar", "line"]) assert.deepEqual(describe(one(type, undefined, { label: ["a", "b"] })), INVALID, type);
  assert.equal(describe(one("pie", undefined, { label: ["a", "b"] })).supported, true, "a pie's words never use the dataset's label");
});

// ---------------------------------------------------------------------
// pie (rulings 1, 6 and 7, and the places readOption reads)
// ---------------------------------------------------------------------

test("a pie whose values are all zero is refused: Chart.js draws no segment (ruling 6)", () => {
  assert.deepEqual(describe(one("pie", undefined, {}, [0, 0, 0])), INVALID);
  assert.deepEqual(describe(one("pie", undefined, {}, [0, -0, 0])), INVALID);
  assert.equal(describe(one("pie", undefined, {}, [0, 0, 1])).supported, true);
});

test("a pie of one colour with no border between its segments is refused (ruling 7)", () => {
  const flat = {
    "one fill, border 0": { backgroundColor: "rgb(200,0,0)", borderWidth: 0 },
    "one fill, a border of that colour": { backgroundColor: "rgb(200,0,0)", borderColor: "RGB(200, 0, 0)" },
    "one fill in a list, border 0": { backgroundColor: ["red", "red", "red"], borderWidth: 0 },
    "one fill, a border of half a pixel": { backgroundColor: "rgb(200,0,0)", borderWidth: 0.5 },
  };
  for (const [name, extra] of Object.entries(flat)) assert.deepEqual(describe(one("pie", undefined, extra)), INVALID, name);
  assert.deepEqual(describe(one("pie", { elements: { arc: { backgroundColor: "rgb(200,0,0)", borderWidth: 0 } } })), INVALID, "options.elements.arc");
  const plain = describe(one("pie"));
  const told = {
    "one fill, Chart.js's own white border": { backgroundColor: "rgb(200,0,0)" },
    "two fills, border 0": { backgroundColor: ["red", "red", "blue"], borderWidth: 0 },
    "the palette, border 0": { borderWidth: 0 },
  };
  for (const [name, extra] of Object.entries(told)) assert.deepEqual(describe(one("pie", undefined, extra)), plain, name);
  // One segment has nothing to be told apart from.
  assert.equal(describe({ type: "pie", data: { labels: ["Mon"], datasets: [{ data: [3], backgroundColor: "red", borderWidth: 0 }] } }).supported, true);
});

test("a pie segment drawn with nothing is refused (ruling 1)", () => {
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: CLEAR, borderWidth: 0 })), INVALID);
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: ["red", CLEAR, "blue"], borderWidth: 0 })), INVALID);
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: ["rgba(200,0,0,0.1)", "rgba(0,200,0,0.1)", "rgba(0,0,200,0.1)"], borderWidth: 0 })), INVALID);
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: ["red", "green", CLEAR], borderColor: CLEAR })), INVALID);
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: ["red", "green", "blue"], borderWidth: () => 2 })), INVALID);
  assert.deepEqual(describe(one("pie", undefined, { backgroundColor: ["red", CLEAR, "blue"], borderColor: "black" })), describe(one("pie")), "a clear segment with a border is still outlined");
});

test("a pie's cutout or circumference is read from every place Chart.js reads it", () => {
  const ring = { supported: false, reason: "unsupported-type-doughnut" };
  const part = { supported: false, reason: "partial-circle" };
  assert.deepEqual(describe(one("pie", { datasets: { pie: { cutout: "50%" } } })), ring);
  assert.deepEqual(describe(one("pie", undefined, { datasets: { pie: { cutout: "50%" } } })), ring);
  assert.deepEqual(describe(one("pie", { datasets: { pie: { circumference: 180 } } })), part);
  assert.deepEqual(describe(one("pie", undefined, { datasets: { pie: { circumference: 180 } } })), part);
  // The nearer place wins, as in Chart.js.
  assert.deepEqual(describe(one("pie", { cutout: "50%" }, { cutout: 0 })), describe(one("pie")));
  assert.deepEqual(describe(one("pie", { cutout: "50%" }, { datasets: { pie: { cutout: 0 } } })), describe(one("pie")));
});

test("an empty pie is the empty pie it was", () => {
  const empty = { type: "pie", data: { labels: [], datasets: [{ data: [] }] } };
  assert.equal(describe(empty).supported, true);
});

// ---------------------------------------------------------------------
// ordinary charts
// ---------------------------------------------------------------------

test("ordinary bar, line and pie charts read as they did", () => {
  assert.equal(
    describe({
      type: "bar",
      data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], backgroundColor: "rgba(54, 162, 235, 0.5)", borderColor: "rgb(54, 162, 235)", borderWidth: 1 }] },
      options: { responsive: true, plugins: { title: { display: true, text: "Takings" }, legend: { position: "right" } }, scales: { y: { beginAtZero: true, title: { display: true, text: "Revenue" } } } },
    }).short,
    'A bar chart titled "Takings" showing "Revenue" for three days. Values range from 3 to 5 with an average of 4.',
  );
  assert.equal(
    describe({ type: "line", data: { labels: DAYS.slice(), datasets: [{ label: "Sales", data: [3, 5, 4], borderColor: "rgb(75, 192, 192)", tension: 0.3, fill: false }] } }).short,
    'A line chart showing "Sales" over three days. The "Sales" series rises to a peak at "Tue", then falls, with values between 3 and 5.',
  );
  assert.equal(describe({ type: "pie", data: { labels: DAYS.slice(), datasets: [{ data: [3, 5, 4], backgroundColor: ["#ff6384", "#36a2eb", "#ffce56"], borderWidth: 1 }] } }).supported, true);
});
