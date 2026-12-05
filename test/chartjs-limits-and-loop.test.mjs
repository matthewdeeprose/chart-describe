// CD-117t: owner rulings B and D of register 401. Ruling B: the padding limit is 25 (layout, title and subtitle), and the chart title and
// subtitle text limit is 30; the legend, axis title and tick text limits stay 100. Ruling D: a truthy `loop` in an animation is refused.
// Every drawn fact was measured in Chart.js 4.5.1 on a canvas (CD-117t): at each new limit a 300 by 150 canvas keeps a plot, and each place
// listed below was drawn and read for whether the animator was still running two seconds on.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");
const describe = (config) => lib.chartjs.describe(config);

const DAYS = ["Mon", "Tue", "Wed"];
const INVALID = { supported: false, reason: "invalid-config" };
const TYPES = ["bar", "line", "pie"];
const one = (type, options, extra = {}) => ({
  type,
  data: { labels: DAYS.slice(), datasets: [{ label: type === "pie" ? "Share" : "Sales", data: [3, 5, 4], ...extra }] },
  ...(options === undefined ? {} : { options }),
});
const title = (t) => ({ plugins: { title: { display: true, text: "T", ...t } } });
const subtitle = (s) => ({ plugins: { subtitle: { display: true, text: "S", ...s } } });

// ---------------------------------------------------------------------
// ruling B: padding 25, title and subtitle text 30
// ---------------------------------------------------------------------

test("padding is held to 25 for the layout, the title and the subtitle, on every chart type", () => {
  const pairs = {
    "layout padding": [{ layout: { padding: 25 } }, { layout: { padding: 26 } }],
    "layout padding, widest side": [{ layout: { padding: { top: 25, x: 10 } } }, { layout: { padding: { top: 5, y: 26 } } }],
    "title padding": [title({ padding: 25 }), title({ padding: 26 })],
    "title padding, one side": [title({ padding: { bottom: 25 } }), title({ padding: { bottom: 26 } })],
    "subtitle padding": [subtitle({ padding: 25 }), subtitle({ padding: 26 })],
    "subtitle padding, one side": [subtitle({ padding: { top: 25 } }), subtitle({ padding: { top: 26 } })],
  };
  for (const type of TYPES) {
    for (const [name, [atLimit, over]] of Object.entries(pairs)) {
      assert.equal(describe(one(type, atLimit)).supported, true, `${type}, ${name}, at 25`);
      assert.deepEqual(describe(one(type, over)), INVALID, `${type}, ${name}, at 26`);
    }
  }
});

test("the old padding limit of 50 now refuses, and a title that is not drawn is still not tested", () => {
  for (const type of TYPES) {
    assert.deepEqual(describe(one(type, { layout: { padding: 50 } })), INVALID, type);
    assert.deepEqual(describe(one(type, title({ padding: 50 }))), INVALID, type);
    const off = { plugins: { title: { display: false, text: "T", padding: 50, font: { size: 100 } }, subtitle: { text: "S", padding: 50, font: { size: 100 } } } };
    assert.deepEqual(describe(one(type, off)), describe(one(type)), `${type}, title and subtitle off`);
  }
});

test("the chart title and subtitle text is held to 30, and the old limit of 100 refuses", () => {
  for (const type of TYPES) {
    for (const make of [title, subtitle]) {
      assert.equal(describe(one(type, make({ font: { size: 30 } }))).supported, true, `${type}, ${make.name}, 30`);
      assert.equal(describe(one(type, make({ font: { size: "30px" } }))).supported, true, `${type}, ${make.name}, "30px"`);
      for (const size of [31, 50, 100, 101]) assert.deepEqual(describe(one(type, make({ font: { size } }))), INVALID, `${type}, ${make.name}, ${size}`);
    }
  }
});

test("the legend, axis title and tick text limits did not move: 100 passes and 101 is refused", () => {
  const pairs = {
    "legend text": [{ plugins: { legend: { labels: { font: { size: 100 } } } } }, { plugins: { legend: { labels: { font: { size: 101 } } } } }],
    "axis title text": [{ scales: { y: { title: { display: true, text: "R", font: { size: 100 } } } } }, { scales: { y: { title: { display: true, text: "R", font: { size: 101 } } } } }],
    "tick text": [{ scales: { y: { ticks: { font: { size: 100 } } } } }, { scales: { y: { ticks: { font: { size: 101 } } } } }],
  };
  for (const type of ["bar", "line"]) {
    for (const [name, [atLimit, over]] of Object.entries(pairs)) {
      assert.equal(describe(one(type, atLimit)).supported, true, `${type}, ${name}, 100`);
      assert.deepEqual(describe(one(type, over)), INVALID, `${type}, ${name}, 101`);
    }
  }
  assert.equal(describe(one("pie", pairs["legend text"][0])).supported, true, "pie, legend text, 100");
  assert.deepEqual(describe(one("pie", pairs["legend text"][1])), INVALID, "pie, legend text, 101");
});

test("the title text limit is its own constant and its own test, used only for the title and subtitle", () => {
  const read = lib.chartjsRead;
  assert.equal(read.LIMITS.TITLE_TEXT_SIZE, 30);
  assert.equal(read.LIMITS.TEXT_SIZE, 100);
  assert.equal(read.titleTextIsOverLimit(30), false);
  assert.equal(read.titleTextIsOverLimit(31), true);
  assert.equal(read.textIsOverLimit(31), false);
  // readTextVisibility holds a text to the limit it is given, and to the general one when it is given none.
  assert.equal(read.readTextVisibility({ size: 50 }, undefined), read.TEXT.SHOWN);
  assert.equal(read.readTextVisibility({ size: 50 }, undefined, read.titleTextIsOverLimit), read.TEXT.REFUSED);
});

// ---------------------------------------------------------------------
// ruling D: a truthy `loop` is refused
// ---------------------------------------------------------------------

test("a truthy loop on the chart's animation is refused for bar, line and pie, and a falsy one is not", () => {
  for (const type of TYPES) {
    for (const loop of [true, 1, "yes", {}]) assert.deepEqual(describe(one(type, { animation: { loop } })), INVALID, `${type}, loop ${JSON.stringify(loop)}`);
    for (const loop of [false, 0, "", null, undefined]) assert.equal(describe(one(type, { animation: { loop } })).supported, true, `${type}, loop ${JSON.stringify(loop)}`);
    assert.deepEqual(describe(one(type, { animation: { loop: true, duration: 200 } })), INVALID, `${type}, loop with a short duration`);
  }
});

test("a loop in every place Chart.js 4.5.1 was measured to loop from is refused, on bar, line and pie", () => {
  for (const type of TYPES) {
    const loop = { loop: true };
    const places = {
      "options.animations.numbers": one(type, { animations: { numbers: loop } }),
      "options.datasets.T.animation": one(type, { datasets: { [type]: { animation: loop } } }),
      "options.datasets.T.animations.numbers": one(type, { datasets: { [type]: { animations: { numbers: loop } } } }),
      "dataset.animation": one(type, undefined, { animation: loop }),
      "dataset.animations.numbers": one(type, undefined, { animations: { numbers: loop } }),
      "dataset.datasets.T.animation": one(type, undefined, { datasets: { [type]: { animation: loop } } }),
      "dataset.datasets.T.animations.numbers": one(type, undefined, { datasets: { [type]: { animations: { numbers: loop } } } }),
      "options.transitions.default.animation": one(type, { transitions: { default: { animation: loop } } }),
      "options.transitions.default.animations.numbers": one(type, { transitions: { default: { animations: { numbers: loop } } } }),
      "options.datasets.T.transitions.default.animation": one(type, { datasets: { [type]: { transitions: { default: { animation: loop } } } } }),
      "dataset.transitions.default.animation": one(type, undefined, { transitions: { default: { animation: loop } } }),
      "dataset.datasets.T.transitions.default.animation": one(type, undefined, { datasets: { [type]: { transitions: { default: { animation: loop } } } } }),
    };
    for (const [place, config] of Object.entries(places)) assert.deepEqual(describe(config), INVALID, `${type}, ${place}`);
  }
});

test("a loop on a bar's own entries of animations is refused whichever entry it is on (measured: y, height and a custom name loop; x and colors settled)", () => {
  for (const entry of ["numbers", "colors", "x", "y", "height", "mine"]) {
    assert.deepEqual(describe(one("bar", { animations: { [entry]: { loop: true } } })), INVALID, entry);
    assert.equal(describe(one("bar", { animations: { [entry]: { loop: false } } })).supported, true, `${entry}, loop false`);
  }
  // A dataset of another type reads that type's own place: a line dataset in a bar chart.
  const mixed = {
    type: "bar",
    data: { labels: DAYS.slice(), datasets: [{ label: "A", data: [1, 2, 3] }, { label: "B", type: "line", data: [3, 2, 1], datasets: { line: { animation: { loop: true } } } }] },
  };
  assert.deepEqual(describe(mixed), INVALID);
});

test("the transitions that only run on a hover, a resize or a show are not refused for a loop (measured: the first draw settled)", () => {
  for (const mode of ["active", "resize", "show"]) {
    assert.equal(describe(one("bar", { transitions: { [mode]: { animation: { loop: true } } } })).supported, true, mode);
  }
});

test("a loop beside the other animation refusals changes none of them: a long delay, a duration and an end value are still refused", () => {
  assert.deepEqual(describe(one("bar", { animation: { delay: 60000 } })), INVALID);
  assert.deepEqual(describe(one("bar", { animation: { duration: 1e9 } })), INVALID);
  assert.deepEqual(describe(one("bar", { animations: { numbers: { to: 0 } } })), INVALID);
  assert.equal(describe(one("bar", { animation: { delay: 100, duration: 500 } })).supported, true);
  assert.equal(describe(one("bar", { animation: false })).supported, true);
});
