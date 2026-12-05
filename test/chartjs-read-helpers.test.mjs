// The shared helpers in chartjs-read.js that every Chart.js chart type's rules use: the colour reader, the floors and limits with one
// function per test, and the readers for a font, a padding, a title, an axis title and the legend. Each expected value was measured in
// Chart.js 4.5.1 on a canvas (CD-117s), or is an owner ruling (register 398).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chartjsRead: read } = require("./load.cjs");

// ---------------------------------------------------------------------
// The colour reader
// ---------------------------------------------------------------------

// Each colour as a bar's fill in Chart.js 4.5.1, with the alpha (0 to 255) of the pixel the canvas drew.
const MEASURED_ALPHA = {
  "rgb(200, 0, 0)": 255,
  "rgb(200 0 0)": 255,
  "rgba(200, 0, 0, 0.5)": 128,
  "rgba(200,0,0,0)": 0,
  "rgb(200 0 0 / 0.5)": 128,
  "rgb(200 0 0 / 50%)": 128,
  "rgba(200 0 0 / 0.1)": 26,
  "rgb(200, 0, 0, 0.3)": 77,
  "rgb(100%, 0%, 0%)": 255,
  "rgb(100% 0% 0% / 25%)": 64,
  "rgba(200, 0, 0, 30%)": 77,
  "rgba(200, 0, 0, .25)": 64,
  "rgba(200, 0, 0, 1e-1)": 26,
  "rgba(200, 0, 0, 2)": 255,
  "rgba(200, 0, 0, -1)": 0,
  "RGBA(200, 0, 0, 0.5)": 128,
  " rgba(200, 0, 0, 0.5) ": 128,
  "rgba( 200 , 0 , 0 , 0.5 )": 128,
  "rgb(200.5, 0, 0)": 255,
  "rgb(300, -5, 0)": 255,
  "hsl(120, 100%, 25%)": 255,
  "hsl(120 100% 25%)": 255,
  "hsla(120, 100%, 25%, 0.5)": 128,
  "hsl(120 100% 25% / 0.5)": 128,
  "hsl(120deg 100% 25% / 50%)": 128,
  "hsl(0.5turn 100% 25%)": 255,
  "hsla(120, 100%, 25%, 0)": 0,
  "#c00": 255,
  "#c008": 136,
  "#cc0000": 255,
  "#cc000080": 128,
  "#CC0000": 255,
  "#00000000": 0,
  "#c000": 0,
  "#cc00": 0,
  red: 255,
  Red: 255,
  transparent: 0,
  TRANSPARENT: 0,
  rebeccapurple: 255,
  grey: 255,
  gray: 255,
  darkslategrey: 255,
};

// Strings the reader must answer "cannot read" for. Chart.js 4.5.1 draws most of them, some of them clear (measured), which is why a rule
// that meets one refuses the chart and does not take the colour as opaque.
const NOT_READ = [
  "hwb(0 0% 0%)",
  "hwb(0 0% 0% / 0)",
  "lab(50% 40 59.5)",
  "lab(50% 40 59.5 / 0)",
  "lch(52.2% 72.2 50)",
  "oklab(59% 0.1 0.1)",
  "oklab(59% 0.1 0.1 / 0)",
  "oklch(60% 0.15 50)",
  "oklch(60% 0.15 50 / 0)",
  "color(srgb 1 0 0)",
  "color(srgb 1 0 0 / 0)",
  "color(display-p3 1 0 0)",
  "color-mix(in srgb, red, blue)",
  "color-mix(in srgb, red 0%, transparent)",
  "rgb(calc(100 + 100) 0 0)",
  "rgba(200, 0, 0, calc(0.1 * 0))",
  "rgb(200 0 0 / none)",
  "rgb(none 0 0)",
  "rgb(from red r g b / 0)",
  "rgba(200, 0, 0, /* note */ 0.5)",
  "/* note */ red",
  "red /* note */",
  "rgb(200, 0, 0",
  "rgb 200 0 0",
  "hsl(120 100 25)",
  "rgb(100%, 0, 0)",
  "#cc00000",
  "#gg0000",
  "currentcolor",
  "currentColor",
  "canvastext",
  "light-dark(red, blue)",
  "var(--x)",
  "inherit",
  "initial",
  "none",
  "notacolour",
  "",
];

test("the colour reader gives the alpha a canvas draws, for every spelling it reads (measured in Chart.js 4.5.1)", () => {
  for (const [colour, alpha] of Object.entries(MEASURED_ALPHA)) {
    const got = read.readColourAlpha(colour);
    assert.notEqual(got, null, colour);
    assert.equal(Math.round(got * 255), alpha, colour);
  }
});

test("the colour reader answers null, never opaque, for a colour it does not read", () => {
  for (const colour of NOT_READ) assert.equal(read.readColourAlpha(colour), null, JSON.stringify(colour));
  for (const value of [undefined, null, 0, 1, true, {}, [], ["red"], () => "red", Symbol("red")]) assert.equal(read.readColourAlpha(value), null, String(value));
});

test("the colour reader holds an alpha between 0 and 1", () => {
  assert.equal(read.readColourAlpha("rgba(0, 0, 0, 7)"), 1);
  assert.equal(read.readColourAlpha("rgba(0, 0, 0, -7)"), 0);
  assert.equal(read.readColourAlpha("rgb(0 0 0 / 250%)"), 1);
});

test("every CSS colour name is read as opaque, and there are 148 of them", () => {
  assert.equal(read.NAMED_COLOURS.length, 148);
  assert.equal(new Set(read.NAMED_COLOURS).size, 148);
  assert.equal(Object.isFrozen(read.NAMED_COLOURS), true);
  for (const name of read.NAMED_COLOURS) assert.equal(read.readColourAlpha(name), 1, name);
});

test("two colours are the same text when only letter case and spaces differ", () => {
  assert.equal(read.sameColourText("rgb(200, 0, 0)", "RGB(200,0,0)"), true);
  assert.equal(read.sameColourText("red", "#f00"), false);
  assert.equal(read.sameColourText("red", undefined), false);
});

// ---------------------------------------------------------------------
// The floors and limits
// ---------------------------------------------------------------------

test("the floors are the owner's (register 398, ruling 1), frozen", () => {
  assert.deepEqual({ ...read.FLOORS }, { TEXT_SIZE: 6, POINT_RADIUS: 1, LINE_WIDTH: 1, OPACITY: 0.2, PIXEL_RATIO: 0.5 });
  assert.equal(Object.isFrozen(read.FLOORS), true);
});

test("the limits are the owner's (rulings 2 and 10, then ruling B of register 401), with the legend label padding at 50, frozen", () => {
  assert.deepEqual(
    { ...read.LIMITS },
    { PADDING: 25, TEXT_SIZE: 100, TITLE_TEXT_SIZE: 30, LEGEND_BOX_WIDTH: 100, LEGEND_LABEL_PADDING: 50, POINT_RADIUS: 20, LINE_WIDTH: 20, GRID_LINE_WIDTH: 20, ANIMATION_MS: 10000, TICK_COUNT: 1000 },
  );
  assert.equal(Object.isFrozen(read.LIMITS), true);
});

test("each floor has its own test: a value at the floor passes and one just below does not", () => {
  const floors = [
    [read.textIsBelowFloor, 6],
    [read.pointIsBelowFloor, 1],
    [read.lineIsBelowFloor, 1],
    [read.opacityIsBelowFloor, 0.2],
    [read.pixelRatioIsBelowFloor, 0.5],
  ];
  for (const [isBelow, floor] of floors) {
    assert.equal(isBelow(floor), false, `${isBelow.name} at ${floor}`);
    assert.equal(isBelow(floor - 0.01), true, `${isBelow.name} below ${floor}`);
  }
});

test("each limit has its own test: a value at the limit passes and one just over does not", () => {
  const limits = [
    [read.paddingIsOverLimit, 25],
    [read.textIsOverLimit, 100],
    [read.titleTextIsOverLimit, 30],
    [read.legendBoxIsOverLimit, 100],
    [read.legendLabelPaddingIsOverLimit, 50],
    [read.pointIsOverLimit, 20],
    [read.lineIsOverLimit, 20],
    [read.gridLineIsOverLimit, 20],
    [read.animationIsOverLimit, 10000],
    [read.tickCountIsOverLimit, 1000],
  ];
  for (const [isOver, limit] of limits) {
    assert.equal(isOver(limit), false, `${isOver.name} at ${limit}`);
    assert.equal(isOver(limit + 0.01), true, `${isOver.name} over ${limit}`);
  }
});

test("a plain number is a number that is not NaN or infinite", () => {
  for (const value of [0, -1, 2.5]) assert.equal(read.isPlainNumber(value), true, String(value));
  for (const value of [NaN, Infinity, "2", null, undefined, () => 2]) assert.equal(read.isPlainNumber(value), false, String(value));
});

// ---------------------------------------------------------------------
// Fonts, padding and text
// ---------------------------------------------------------------------

test("a font's size is read as Chart.js 4.5.1 draws it: 12 when not set, parseInt for a string, null when it cannot be read", () => {
  const drawn = [
    [undefined, 12],
    [null, 12],
    [{}, 12],
    [[], 12],
    [{ size: undefined }, 12],
    [{ size: null }, 12],
    [{ size: 0 }, 0],
    [{ size: 5.9 }, 5.9],
    [{ size: "5.9" }, 5],
    [{ size: "12px" }, 12],
    [{ size: "1e3" }, 1],
    [{ size: 400 }, 400],
  ];
  for (const [font, size] of drawn) assert.equal(read.readFontSize(font), size, JSON.stringify(font));
  for (const font of [() => ({ size: 3 }), "x", 5, { size: () => 3 }, { size: NaN }, { size: -4 }, { size: "x" }, { size: {} }]) {
    assert.equal(read.readFontSize(font), null, String(font && font.size !== undefined ? font.size : font));
  }
});

test("text is shown, not shown or refused by its size and its colour", () => {
  const { SHOWN, NOT_SHOWN, REFUSED } = read.TEXT;
  assert.equal(read.readTextVisibility(undefined, undefined), SHOWN);
  assert.equal(read.readTextVisibility({ size: 6 }, "rgba(0,0,0,0.2)"), SHOWN);
  assert.equal(read.readTextVisibility({ size: 5.9 }, undefined), NOT_SHOWN);
  assert.equal(read.readTextVisibility(undefined, "rgba(0,0,0,0.19)"), NOT_SHOWN);
  assert.equal(read.readTextVisibility(undefined, "transparent"), NOT_SHOWN);
  assert.equal(read.readTextVisibility({ size: 100 }, undefined), SHOWN);
  assert.equal(read.readTextVisibility({ size: 101 }, undefined), REFUSED);
  assert.equal(read.readTextVisibility(() => ({}), undefined), REFUSED);
  assert.equal(read.readTextVisibility(undefined, "hwb(0 0% 0% / 0)"), REFUSED);
  assert.equal(read.readTextVisibility(undefined, () => "red"), REFUSED);
  assert.equal(read.readTextVisibility(undefined, null), REFUSED);
});

test("a padding is read as its widest side, and null when it cannot be read", () => {
  assert.equal(read.readPadding(undefined), 0);
  assert.equal(read.readPadding(null), 0);
  assert.equal(read.readPadding(30), 30);
  assert.equal(read.readPadding({ top: 4, bottom: 60 }), 60);
  assert.equal(read.readPadding({ x: 70, y: 5 }), 70);
  assert.equal(read.readPadding({}), 0);
  for (const padding of [() => 300, "50", NaN, [50], { top: "50" }, { left: () => 5 }]) assert.equal(read.readPadding(padding), null, String(padding));
});

// ---------------------------------------------------------------------
// readPlainOption
// ---------------------------------------------------------------------

const chart = (type, dataset = {}, options = {}) => ({ type, data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: [3, 5, 4], ...dataset }] }, options });

test("readPlainOption resolves a list at the item's index and never calls a function", () => {
  assert.deepEqual(read.readPlainOption(chart("line", { pointRadius: [1, 2, 3] }), 0, "radius", "point", 2), { found: true, value: 3, cannotRead: false });
  assert.deepEqual(read.readPlainOption(chart("line", { pointRadius: 4 }), 0, "radius", "point", 2), { found: true, value: 4, cannotRead: false });
  let calls = 0;
  const fn = () => ++calls;
  assert.deepEqual(read.readPlainOption(chart("line", { pointRadius: fn }), 0, "radius", "point", 0), { found: true, value: undefined, cannotRead: true });
  assert.deepEqual(read.readPlainOption(chart("line", { pointRadius: [fn] }), 0, "radius", "point", 0), { found: true, value: undefined, cannotRead: true });
  assert.equal(calls, 0);
  assert.deepEqual(read.readPlainOption(chart("line", {}, { plugins: false }), 0, "radius", "point", 0), { found: false, value: undefined, cannotRead: false });
});

test("readPlainOption reads a colour the colours plugin writes, and one set where the plugin does not look is painted over (CD-116m)", () => {
  const painted = chart("bar", {}, { datasets: { bar: { backgroundColor: "rgba(0,0,0,0)" } } });
  assert.equal(read.readPlainOption(painted, 0, "backgroundColor", "bar", 0).value, "rgba(54, 162, 235, 0.5)");
  const own = chart("bar", { backgroundColor: "rgba(0,0,0,0)" });
  assert.equal(read.readPlainOption(own, 0, "backgroundColor", "bar", 0).value, "rgba(0,0,0,0)");
});

// ---------------------------------------------------------------------
// Title, axis title and legend
// ---------------------------------------------------------------------

const titled = (title, more = {}) => ({ plugins: { title }, ...more });

test("a title block's text is read only when Chart.js draws it where a reader can see it", () => {
  const shown = [{ display: true, text: "T" }, { display: 1, text: "T" }, { display: "false", text: "T" }, { display: true, text: "T", font: { size: 6 }, color: "rgba(0,0,0,0.2)" }];
  for (const title of shown) assert.deepEqual(read.readTitleBlock(titled(title), "title"), { text: "T", refused: false }, JSON.stringify(title));
  const absent = [
    undefined,
    { text: "T" },
    { display: false, text: "T" },
    { display: 0, text: "T" },
    { display: () => true, text: "T" },
    { display: true, text: "T", color: "transparent" },
    { display: true, text: "T", color: "rgba(0,0,0,0.19)" },
    { display: true, text: "T", font: { size: 5.9 } },
    { display: false, text: "T", padding: 5000, font: { size: 5000 } },
  ];
  for (const title of absent) assert.deepEqual(read.readTitleBlock(titled(title), "title"), { text: undefined, refused: false }, JSON.stringify(title));
  // `options.color` does not reach a title (measured: it stays Chart.js's grey).
  assert.equal(read.readTitleBlock(titled({ display: true, text: "T" }, { color: "transparent" }), "title").text, "T");
  assert.deepEqual(read.readTitleBlock({ plugins: false }, "title"), { text: undefined, refused: false });
  assert.deepEqual(read.readTitleBlock({}, "subtitle"), { text: undefined, refused: false });
});

test("a title block is refused when it may be drawn over a limit, or cannot be read", () => {
  const refused = [
    { display: true, text: "T", padding: 26 },
    { display: true, text: "T", padding: 51 },
    { display: true, text: "T", padding: { top: 200 } },
    { display: true, text: "T", padding: () => 5 },
    { display: true, text: "T", font: { size: 31 } },
    { display: true, text: "T", font: { size: 100 } },
    { display: true, text: "T", font: { size: 101 } },
    { display: true, text: "T", font: () => ({ size: 3 }) },
    { display: true, text: "T", color: () => "red" },
    { display: true, text: "T", color: "hwb(0 0% 0%)" },
    { display: () => false, text: "T", padding: 200 },
  ];
  for (const title of refused) {
    assert.equal(read.readTitleBlock(titled(title), "title").refused, true, JSON.stringify(title));
    assert.equal(read.readTitleBlock({ plugins: { subtitle: title } }, "subtitle").refused, true, JSON.stringify(title));
  }
  assert.equal(read.readTitleBlock(titled({ display: true, text: "T", padding: 25, font: { size: 30 } }), "title").refused, false);
});

test("an axis title is read only when its display is truthy and the axis is shown (ruling 3)", () => {
  const drawn = [
    { title: { display: true, text: "R" } },
    { title: { display: 1, text: "R" }, display: true },
    { title: { display: true, text: "R" }, display: "auto" },
  ];
  for (const scale of drawn) assert.deepEqual(read.readAxisTitle(scale), { text: "R", refused: false }, JSON.stringify(scale));
  const absent = [
    undefined,
    {},
    { title: null },
    { title: { text: "R" } },
    { title: { display: false, text: "R" } },
    { title: { display: 0, text: "R" } },
    { title: { display: null, text: "R" } },
    { title: { display: "", text: "R" } },
    { title: { display: true, text: "R" }, display: false },
    { title: { display: true, text: "R" }, display: 0 },
    { title: { display: () => true, text: "R" } },
    { title: { display: true, text: "R" }, display: () => true },
    { title: { display: true, text: "R", color: "rgba(0,0,0,0)" } },
    { title: { display: true, text: "R", font: { size: 0 } } },
    { title: { display: true, text: "R", font: { size: 5 } } },
  ];
  for (const scale of absent) assert.deepEqual(read.readAxisTitle(scale), { text: undefined, refused: false }, JSON.stringify(scale));
  for (const title of [{ display: true, text: "R", font: { size: 101 } }, { display: true, text: "R", color: "lab(50% 40 59.5)" }, { display: () => true, text: "R", font: () => ({}) }]) {
    assert.equal(read.readAxisTitle({ title }).refused, true, JSON.stringify(title));
  }
});

const legendOf = (options) => read.readLegend({ type: "bar", data: { labels: [], datasets: [] }, ...(options === undefined ? {} : { options }) });

test("the legend draws the series name only in the forms measured to draw it where a reader can see it", () => {
  const drawn = [
    undefined,
    {},
    { plugins: {} },
    { plugins: { legend: true } },
    { plugins: { legend: {} } },
    { plugins: { legend: { display: 1 } } },
    { plugins: { legend: { position: "right" } } },
    { plugins: { legend: { position: "chartArea" } } },
    { plugins: { legend: { maxHeight: 0, maxWidth: 0 } } },
    { plugins: { legend: { labels: { font: null } } } },
    { plugins: { legend: { labels: { font: { size: 6 }, color: "rgba(0,0,0,0.2)", boxWidth: 100, padding: 50 } } } },
    { font: { size: 0 } },
  ];
  for (const options of drawn) assert.deepEqual(legendOf(options), { drawsName: true, refused: false }, JSON.stringify(options));
  const notDrawn = [
    { plugins: false },
    { plugins: { legend: false } },
    { plugins: { legend: null } },
    { plugins: { legend: { display: false } } },
    { plugins: { legend: { display: 0 } } },
    { plugins: { legend: { display: () => true } } },
    { plugins: { legend: { position: "middle" } } },
    { plugins: { legend: { position: "" } } },
    { plugins: { legend: { position: null } } },
    { plugins: { legend: { maxHeight: 1 } } },
    { plugins: { legend: { maxWidth: 30 } } },
    { plugins: { legend: { labels: [] } } },
    { plugins: { legend: { labels: { filter: () => true } } } },
    { plugins: { legend: { labels: { generateLabels: () => [] } } } },
    { plugins: { legend: { labels: { color: "rgba(0,0,0,0)" } } } },
    { plugins: { legend: { labels: { color: "rgba(0,0,0,0.19)" } } } },
    { plugins: { legend: { labels: { font: { size: 5 } } } } },
    { plugins: { legend: { labels: { font: { size: Number.MIN_VALUE } } } } },
    { color: "transparent" },
    { color: "#00000000" },
  ];
  for (const options of notDrawn) assert.deepEqual(legendOf(options), { drawsName: false, refused: false }, JSON.stringify(options));
  // The legend's own colour beats `options.color`.
  assert.equal(legendOf({ color: "transparent", plugins: { legend: { labels: { color: "black" } } } }).drawsName, true);
});

test("the legend is refused when it may be drawn over a limit, or cannot be read", () => {
  const refused = [
    { plugins: { legend: { labels: { font: { size: 101 } } } } },
    { plugins: { legend: { labels: { font: () => ({ size: 0 }) } } } },
    { plugins: { legend: { labels: { boxWidth: 101 } } } },
    { plugins: { legend: { labels: { boxWidth: () => 5 } } } },
    { plugins: { legend: { labels: { padding: 51 } } } },
    { plugins: { legend: { labels: { color: "oklch(60% 0.15 50)" } } } },
    { plugins: { legend: { labels: { color: () => "red" } } } },
    { color: "color(srgb 1 0 0 / 0)" },
    { plugins: { legend: { display: () => false, labels: { padding: 5000 } } } },
  ];
  for (const options of refused) assert.deepEqual(legendOf(options), { drawsName: false, refused: true }, JSON.stringify(options));
  // A legend that is off takes no room, so its options are not tested.
  assert.deepEqual(legendOf({ plugins: { legend: { display: false, labels: { padding: 5000, font: { size: 5000 } } } } }), { drawsName: false, refused: false });
});
