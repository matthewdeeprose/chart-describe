// These tests pin two rules of the Chart.js adapter.
// 1. A pie config whose dataset names another chart type draws that other type, so describe() must not call it a pie.
// 2. A pie config that draws less (or more) than a whole circle, through `circumference`, is a gauge, so describe()
//    refuses it: the shares of a whole pie would mislead.
// Each test builds a config and checks the exact result.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const lib = require("./load.cjs");

const pieConfig = (datasetType) => ({
  type: "pie",
  data: {
    labels: ["A", "B"],
    datasets: [{ data: [1, 2], ...(datasetType === undefined ? {} : { type: datasetType }) }],
  },
});

const UNSUPPORTED_SERIES = { supported: false, reason: "unsupported-series-type" };

test("a pie config with a bar dataset is not described as a pie", () => {
  assert.deepEqual(lib.chartjs.describe(pieConfig("bar")), UNSUPPORTED_SERIES);
});

test("a pie config with a line dataset is not described as a pie", () => {
  assert.deepEqual(lib.chartjs.describe(pieConfig("line")), UNSUPPORTED_SERIES);
});

test("a pie config with a doughnut dataset is not described as a pie", () => {
  assert.deepEqual(lib.chartjs.describe(pieConfig("doughnut")), UNSUPPORTED_SERIES);
});

test("classify names the same reason for a pie config with a bar dataset", () => {
  const config = pieConfig("bar");
  assert.deepEqual(lib.chartjs.classify(lib.chartjs.toModel(config), config), UNSUPPORTED_SERIES);
});

test("a pie config whose dataset has no type is still a pie", () => {
  const result = lib.chartjs.describe(pieConfig(undefined));
  assert.equal(result.supported, true);
  assert.equal(
    result.short,
    "A pie chart showing the distribution of two categories. B is the largest segment at 66.7%, representing over half of the total.",
  );
});

test("a pie config whose dataset type is pie reads exactly as one with no dataset type", () => {
  assert.deepEqual(lib.chartjs.describe(pieConfig("pie")), lib.chartjs.describe(pieConfig(undefined)));
});

test("a bar config with a line dataset is still a mixed chart, not refused", () => {
  const result = lib.chartjs.describe({
    type: "bar",
    data: {
      labels: ["A", "B"],
      datasets: [
        { label: "Sales", data: [1, 2] },
        { label: "Target", type: "line", data: [2, 2] },
      ],
    },
  });
  assert.equal(result.supported, true);
});

// A pie config for two categories; `dataset` adds to the dataset, `options` sets the chart's options.
const gaugeConfig = (dataset, options) => ({
  type: "pie",
  data: { labels: ["Done", "Left"], datasets: [{ data: [70, 30], ...dataset }] },
  options,
});

const PARTIAL_CIRCLE = { supported: false, reason: "partial-circle" };

test("a pie config drawn as a half-circle through options.circumference is refused", () => {
  assert.deepEqual(lib.chartjs.describe(gaugeConfig({}, { circumference: 180 })), PARTIAL_CIRCLE);
});

test("a pie config drawn as three quarters through the dataset's circumference is refused", () => {
  assert.deepEqual(lib.chartjs.describe(gaugeConfig({ circumference: 270 }, {})), PARTIAL_CIRCLE);
});

test("classify names the same reason for a partial circle", () => {
  const config = gaugeConfig({}, { circumference: 180 });
  assert.deepEqual(lib.chartjs.classify(lib.chartjs.toModel(config), config), PARTIAL_CIRCLE);
});

test("the dataset's circumference beats the chart's, in both directions", () => {
  assert.equal(lib.chartjs.describe(gaugeConfig({ circumference: 360 }, { circumference: 180 })).supported, true);
  assert.deepEqual(lib.chartjs.describe(gaugeConfig({ circumference: 180 }, { circumference: 360 })), PARTIAL_CIRCLE);
});

test("a pie config drawn as a whole circle is still described", () => {
  assert.equal(lib.chartjs.describe(gaugeConfig({}, { circumference: 360 })).supported, true);
  assert.equal(lib.chartjs.describe(gaugeConfig({}, {})).supported, true);
  assert.equal(lib.chartjs.describe(gaugeConfig({}, { circumference: null })).supported, true);
});

// ---------------------------------------------------------------------------------------------------
// A hole in the data is a missing value; a series with no values, a total that overflows, a title Chart.js
// does not draw, a ring (a pie with `cutout`) and a title with a line break are not described as they stand.

const simplePie = (extra = {}, data = [1, 2, 3], dataset = {}) => ({
  type: "pie",
  data: { labels: ["A", "B", "C"], datasets: [{ data, ...dataset }] },
  ...extra,
});
const simpleBar = (data, labels = ["A", "B", "C"], extra = {}) => ({
  type: "bar",
  data: { labels, datasets: [{ label: "S", data }] },
  ...extra,
});
const titled = (text, display) => ({ options: { plugins: { title: display === undefined ? { text } : { text, display } } } });

test("a hole in the data array is refused as a missing value, as an explicit undefined is", () => {
  const NULL_VALUES = { supported: false, reason: "null-values" };
  const holeInMiddle = [1, , 3];
  const holeAtEnd = [1, 2, 3];
  delete holeAtEnd[2];
  assert.deepEqual(lib.chartjs.describe(simplePie({}, holeInMiddle)), NULL_VALUES);
  assert.deepEqual(lib.chartjs.describe(simplePie({}, holeAtEnd)), NULL_VALUES);
  assert.deepEqual(lib.chartjs.describe(simpleBar(holeInMiddle)), NULL_VALUES);
  assert.deepEqual(lib.chartjs.describe(simplePie({}, [1, undefined, 3])), NULL_VALUES);
  assert.equal(lib.chartjs.describe(simplePie({}, [1, 2, 3])).supported, true);
});

test("a bar or line series with no values is refused, not described as undefined", () => {
  const NO_DATA = { supported: false, reason: "no-data" };
  assert.deepEqual(lib.chartjs.describe(simpleBar([], ["A", "B"])), NO_DATA);
  assert.deepEqual(lib.chartjs.describe(simpleBar([], [])), NO_DATA);
  assert.deepEqual(lib.chartjs.describe({ type: "line", data: { labels: ["A"], datasets: [{ label: "S", data: [] }] } }), NO_DATA);
  const oneEmpty = { type: "bar", data: { labels: ["A", "B"], datasets: [{ label: "S", data: [1, 2] }, { label: "T", data: [] }] } };
  assert.deepEqual(lib.chartjs.describe(oneEmpty), NO_DATA);
  assert.equal(lib.chartjs.describe(simpleBar([1, 2], ["A", "B"])).supported, true);
});

test("a pie whose finite values sum past the largest number is refused", () => {
  const NON_FINITE_TOTAL = { supported: false, reason: "non-finite-total" };
  assert.deepEqual(lib.chartjs.describe({ ...simplePie({}, [1e308, 1e308]), data: { labels: ["A", "B"], datasets: [{ data: [1e308, 1e308] }] } }), NON_FINITE_TOTAL);
  const large = { type: "pie", data: { labels: ["A", "B"], datasets: [{ data: [1e300, 1e300] }] } };
  assert.equal(lib.chartjs.describe(large).supported, true);
});

test("a title that Chart.js does not draw is not described", () => {
  const has = (config) => lib.chartjs.describe(config).short.includes("titled");
  assert.equal(has(simplePie(titled("Votes by colour"))), false);
  assert.equal(has(simplePie(titled("Votes by colour", false))), false);
  assert.equal(has(simplePie(titled("Votes by colour", true))), true);
  assert.equal(has(simpleBar([1, 2, 3], ["A", "B", "C"], titled("Sales"))), false);
  assert.equal(has(simpleBar([1, 2, 3], ["A", "B", "C"], titled("Sales", true))), true);
});

test("a null row beside points or range rows is a gap, and the config is refused for the kind of its other rows", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  assert.equal(reason(simpleBar([null, [1, 3], [2, 5]])), "range-data");
  assert.equal(reason(simpleBar([[1, 3], null, [2, 5]])), "range-data");
  assert.equal(reason(simpleBar([null, { x: "B", y: 2 }, { x: "C", y: 3 }])), "point-data");
  assert.equal(reason(simpleBar([{ x: "B", y: 2 }, undefined])), "point-data");
  const line = { type: "line", data: { datasets: [{ label: "S", data: [{ x: "P", y: 4 }, null] }] } };
  assert.equal(reason(line), "point-data");
  // A gap among plain numbers keeps its own reason, and a config that really is malformed is still invalid.
  assert.equal(reason(simpleBar([1, null, 3])), "null-values");
  assert.equal(reason({ type: "bar", data: { labels: ["A"], datasets: [null] } }), "invalid-config");
});

test("a pie with a cutout is a ring and is refused as a doughnut is", () => {
  const DOUGHNUT = { supported: false, reason: "unsupported-type-doughnut" };
  assert.deepEqual(lib.chartjs.describe(simplePie({ options: { cutout: "50%" } })), DOUGHNUT);
  assert.deepEqual(lib.chartjs.describe(simplePie({}, [1, 2, 3], { cutout: 80 })), DOUGHNUT);
  assert.deepEqual(lib.chartjs.describe(simplePie({ options: { cutout: 5 } })), DOUGHNUT);
  // A cutout of zero, in any spelling, or none, is a whole pie; the dataset's own beats the chart's.
  for (const cutout of [0, "0", "0%", undefined, null]) {
    assert.equal(lib.chartjs.describe(simplePie({ options: { cutout } })).supported, true, String(cutout));
  }
  assert.equal(lib.chartjs.describe(simplePie({ options: { cutout: "50%" } }, [1, 2, 3], { cutout: 0 })).supported, true);
});

test("a dataset whose data is a string, number or boolean is refused as invalid-config; absent or null data is still no data", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  for (const data of ["123", "abc", 5, 0, true]) {
    assert.equal(reason(simpleBar(data)), "invalid-config", JSON.stringify(data));
    assert.equal(reason(simplePie({}, data)), "invalid-config", JSON.stringify(data));
  }
  assert.equal(reason(simpleBar(null)), "no-data");
  assert.equal(reason(simpleBar(undefined)), "no-data");
  assert.equal(reason(simpleBar([])), "no-data");
  // Keyed object data keeps its own reason.
  assert.equal(reason(simpleBar({ A: 1, B: 2, C: 3 })), "object-data");
});

test("a title written with a line break is refused as an array title is", () => {
  const MULTI_LINE = { supported: false, reason: "multi-line-title" };
  assert.deepEqual(lib.chartjs.describe(simplePie(titled("Line one\nLine two", true))), MULTI_LINE);
  assert.deepEqual(lib.chartjs.describe(simplePie(titled("Line one\r\nLine two", true))), MULTI_LINE);
  assert.deepEqual(lib.chartjs.describe(simpleBar([1, 2, 3], ["A", "B", "C"], titled("Line one\nLine two", true))), MULTI_LINE);
  assert.deepEqual(lib.chartjs.describe(simplePie(titled(["Line one", "Line two"], true))), MULTI_LINE);
  assert.equal(lib.chartjs.describe(simplePie(titled("One line", true))).supported, true);
});

test("a bar or line whose values sum past the largest number is refused, not described with an infinite average", () => {
  const NON_FINITE_TOTAL = { supported: false, reason: "non-finite-total" };
  for (const type of ["bar", "line"]) {
    const config = { type, data: { labels: ["A", "B"], datasets: [{ label: "S", data: [1e308, 1e308] }] } };
    assert.deepEqual(lib.chartjs.describe(config), NON_FINITE_TOTAL, type);
  }
  const large = { type: "bar", data: { labels: ["A", "B"], datasets: [{ label: "S", data: [1e307, 1e307] }] } };
  assert.equal(lib.chartjs.describe(large).supported, true, "a large total that still fits is described");
  assert.ok(!JSON.stringify(lib.chartjs.describe(large)).includes("Infinity"));
});

// The builder's own overflow refusal is the adapter's refusal, whatever order the values sum in.
test("a pie whose values sum within range in the order given but past it high to low is refused as non-finite-total", () => {
  const NON_FINITE_TOTAL = { supported: false, reason: "non-finite-total" };
  const pie = (data) => ({ type: "pie", data: { labels: data.map((_, index) => `S${index + 1}`), datasets: [{ data }] } });
  assert.deepEqual(lib.chartjs.describe(pie([1e308, -1e308, 1e308])), NON_FINITE_TOTAL);
  assert.deepEqual(lib.chartjs.describe(pie([1e308, 1e308, -1e308])), NON_FINITE_TOTAL, "the order the adapter already refused");
  assert.equal(lib.chartjs.describe(pie([1e307, -1e307, 1e307])).supported, true, "a sum that stays in range is described");
});

test("a scales option that is not an object is ignored, as Chart.js ignores it, and so is a scale entry that is not an object", () => {
  const withScales = (scales) => simpleBar([1, 2, 3], ["A", "B", "C"], { options: { scales } });
  for (const scales of ["x", "xy", 5, true, null, [], { y: "bad" }, { z: "bad" }, { x: 5, y: [1] }]) {
    assert.equal(lib.chartjs.describe(withScales(scales)).supported, true, JSON.stringify(scales));
  }
  // An entry that is an object still counts: a stacked scale, and a second value axis.
  assert.deepEqual(lib.chartjs.describe(withScales({ y: { stacked: true } })), { supported: false, reason: "stacked" });
  assert.deepEqual(lib.chartjs.describe(withScales({ z: { axis: "y" } })), { supported: false, reason: "multiple-value-axes" });
});

// An empty label is a string Chart.js draws as nothing, so it reads as unlabelled, the same as a label of spaces.
test("an empty label reads as unlabelled, as a label of spaces does; a label that is not a string is still refused", () => {
  const config = (type, labels) => ({ type, data: { labels, datasets: [{ label: "S", data: [1, 2, 3] }] } });
  for (const blank of ["", "   "]) {
    const pie = lib.chartjs.describe(config("pie", ["A", blank, "C"]));
    assert.equal(pie.supported, true, JSON.stringify(blank));
    assert.ok(pie.detailed.includes("Unlabelled segment 2"), JSON.stringify(blank));
    const bar = lib.chartjs.describe(config("bar", ["A", blank, "C"]));
    assert.equal(bar.supported, true, JSON.stringify(blank));
    assert.ok(bar.detailed.includes("Unlabelled category 2"), JSON.stringify(blank));
  }
  assert.deepEqual(lib.chartjs.describe(config("pie", ["A", 2, "C"])), { supported: false, reason: "non-string-label" });
});

test("floating bars, keyed object data and a malformed config are each refused for their own cause", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  // Floating bars: each row is a pair [low, high], not a point.
  assert.equal(reason(simpleBar([[1, 3], [2, 5], [0, 4]])), "range-data");
  // Rows that are points keep their reason.
  assert.equal(reason(simpleBar([{ x: 1, y: 2 }, { x: 2, y: 3 }, { x: 3, y: 4 }])), "point-data");
  // Keyed object data, with labels, without labels and as a pie, is one cause.
  assert.equal(reason(simpleBar({ A: 1, B: 2, C: 3 })), "object-data");
  assert.equal(reason({ type: "bar", data: { datasets: [{ label: "S", data: { A: 1, B: 2, C: 3 } }] } }), "object-data");
  assert.equal(reason(simplePie({}, { A: 1, B: 2, C: 3 })), "object-data");
  // A config Chart.js would not draw is refused as invalid, with no JavaScript message in the reason.
  assert.deepEqual(lib.chartjs.describe({ type: "bar", data: { labels: "ABC", datasets: [{ data: [1, 2, 3] }] } }), { supported: false, reason: "invalid-config" });
  assert.deepEqual(lib.chartjs.describe({ type: "bar", data: { labels: ["A"], datasets: [null] } }), { supported: false, reason: "invalid-config" });
  // A fault inside a shared builder keeps its own name and carries no message either.
  const realCharts = globalThis.ChartDescribeCharts;
  globalThis.ChartDescribeCharts = { ...realCharts, buildPieModel() { throw new Error("boom"); } };
  try {
    assert.deepEqual(lib.chartjs.describe(simplePie({}, [1, 2, 3])), { supported: false, reason: "builder-error" });
  } finally {
    globalThis.ChartDescribeCharts = realCharts;
  }
  // A supported config is still described.
  assert.equal(lib.chartjs.describe(simpleBar([1, 2, 3])).supported, true);
});

test("a scale whose stacked option is truthy but not true is refused as stacked, as Chart.js stacks on any truthy value", () => {
  const STACKED = { supported: false, reason: "stacked" };
  const stackedBar = (value, axis = "y") => ({
    type: "bar",
    data: { labels: ["Q1", "Q2", "Q3"], datasets: [{ label: "North", data: [10, 20, 30] }, { label: "South", data: [30, 20, 10] }] },
    options: { scales: { [axis]: { stacked: value } } },
  });
  for (const value of [true, "single", 1, "true", "yes", "false"]) {
    assert.deepEqual(lib.chartjs.describe(stackedBar(value)), STACKED, JSON.stringify(value));
    assert.deepEqual(lib.chartjs.describe(stackedBar(value, "x")), STACKED, JSON.stringify(value));
  }
  // A falsy value is not stacked in Chart.js, so the bar is described.
  for (const value of [false, 0, "", null, undefined]) {
    assert.equal(lib.chartjs.describe(stackedBar(value)).supported, true, JSON.stringify(value));
  }
  // The model flag follows the same test.
  assert.equal(lib.chartjs.toModel(stackedBar("single")).stacked, true);
  assert.equal(lib.chartjs.toModel(stackedBar(0)).stacked, false);
});

test("a typed array of numbers is a list, as Chart.js draws it, and is described like the array it holds", () => {
  const reason = (config) => lib.chartjs.describe(config).reason;
  const same = (make, label) => {
    assert.deepEqual(lib.chartjs.describe(simpleBar(make([1, 2, 3]))), lib.chartjs.describe(simpleBar([1, 2, 3])), label);
    assert.deepEqual(lib.chartjs.describe(simplePie({}, make([1, 2, 3]))), lib.chartjs.describe(simplePie({}, [1, 2, 3])), label);
  };
  for (const kind of [Float64Array, Float32Array, Int16Array, Int32Array, Uint8Array]) same((values) => kind.from(values), kind.name);
  assert.equal(lib.chartjs.describe(simpleBar(Float64Array.from([1, 2, 3]))).supported, true);
  // Keyed object data, and a view that is not a list of numbers, keep their own reason.
  assert.equal(reason(simpleBar({ A: 1, B: 2, C: 3 })), "object-data");
  assert.equal(reason(simpleBar(new DataView(new ArrayBuffer(8)))), "no-data");
});

test("a Float32Array reads the decimals the author put in, not the digits single precision adds", () => {
  const typed = [0.095, 0.095, 0.095, 0.105];
  const labels = ["A", "B", "C", "D"];
  const want = lib.chartjs.describe(simpleBar(Float64Array.from(typed), labels));
  const got = lib.chartjs.describe(simpleBar(Float32Array.from(typed), labels));
  assert.deepEqual(got, want);
  assert.match(got.detailed, /Values range from 0\.095 to 0\.105 with an average of 0\.098\./);
  assert.doesNotMatch(got.detailed, /0\.0949999988079071/);
  // Float16Array, where the runtime has one, stores fewer digits again and reads the same way.
  if (typeof Float16Array === "function") {
    assert.deepEqual(lib.chartjs.describe(simpleBar(Float16Array.from(typed), labels)), want);
  }
});

test("a Float32Array element reads back to what the array stores, at every single-precision edge", () => {
  const values = (data) => lib.chartjs.toModel(simpleBar(Float32Array.from(data), data.map((_, i) => "L" + i))).series[0].values;
  assert.deepEqual(values([1.401298464324817e-45]), [1e-45]); // the smallest subnormal
  assert.deepEqual(values([3.4028234663852886e38, -3.4028234663852886e38]), [3.4028234663852886e38, -3.4028234663852886e38]); // the largest float32, a whole number, read as held
  assert.equal(Object.is(values([-0, 0])[0], -0), true); // -0 keeps its sign
  assert.equal(Object.is(values([-0, 0])[1], 0), true);
  // Two doubles that single precision stores as one number read as that one number.
  assert.deepEqual(values([0.1, 0.10000000149011612]), [0.1, 0.1]);
  assert.deepEqual(values([16777217]), [16777216]);
  // Values that are not finite numbers come through unchanged, so the refusal is the same as before.
  const odd = values([NaN, Infinity]);
  assert.equal(Number.isNaN(odd[0]), true);
  assert.equal(odd[1], Infinity);
  assert.equal(lib.chartjs.describe(simpleBar(Float32Array.from([0.095, NaN, 0.105]))).reason, "non-numeric-values");
});

test("a Float64Array and the integer typed arrays keep every digit they hold", () => {
  const values = (data) => lib.chartjs.toModel(simpleBar(data, ["A", "B"])).series[0].values;
  assert.deepEqual(values(Float64Array.from([0.10000000149011612, 0.0949999988079071])), [0.10000000149011612, 0.0949999988079071]);
  assert.deepEqual(values(Int32Array.from([16777217, -2147483648])), [16777217, -2147483648]);
  assert.deepEqual(values(Uint8Array.from([255, 0])), [255, 0]);
});

test("a whole number a narrow float array holds is read as that number, never as a shorter whole number", () => {
  const values = (data) => lib.chartjs.toModel(simpleBar(data, Array.from(data, (_, i) => "L" + i))).series[0].values;
  const held = Float32Array.from([33554528, 33554488, 123456792, 2 ** 60 + 2 ** 37]);
  assert.deepEqual(values(held), Array.from(held));
  assert.match(lib.chartjs.describe(simpleBar(Float32Array.of(33554528), ["A"])).detailed, /Average value: 33554528\./);
  // A pie shares out the numbers the array holds, so its total is their sum.
  assert.deepEqual(lib.chartjs.describe(simplePie({}, Float32Array.of(123456792, 1, 1))), lib.chartjs.describe(simplePie({}, Float64Array.of(123456792, 1, 1))));
  // A number with a fraction still reads as the shortest decimal the array stores.
  assert.deepEqual(values(Float32Array.of(0.095, 0.105)), [0.095, 0.105]);
  if (typeof Float16Array === "function") {
    const half = Float16Array.from([4112, 4128, 30016, 2050]);
    assert.deepEqual(values(half), [4112, 4128, 30016, 2050]);
    assert.match(lib.chartjs.describe(simpleBar(Float16Array.of(4112), ["A"])).detailed, /Average value: 4112\./);
    assert.deepEqual(values(Float16Array.of(0.095)), [0.095]);
  }
});

test("a typed array made in another realm, or by a subclass that rejects a length, reads like one made here", () => {
  const typed = [0.095, 0.095, 0.095, 0.105];
  const labels = ["A", "B", "C", "D"];
  const kinds = ["Float32Array"].concat(typeof Float16Array === "function" ? ["Float16Array"] : []);
  for (const kind of kinds) {
    const foreign = vm.runInNewContext("new " + kind + "(" + JSON.stringify(typed) + ")");
    assert.equal(foreign instanceof globalThis[kind], false, kind + " made by vm is another realm's");
    const want = lib.chartjs.describe(simpleBar(globalThis[kind].from(typed), labels));
    assert.deepEqual(lib.chartjs.describe(simpleBar(foreign, labels)), want, kind);
    assert.match(want.detailed, /Values range from 0\.095 to 0\.105 with an average of 0\.098\./);
  }
  assert.deepEqual(
    lib.chartjs.describe(simplePie({}, vm.runInNewContext("new Float32Array([0.095, 0.2, 0.7])"))),
    lib.chartjs.describe(simplePie({}, Float64Array.of(0.095, 0.2, 0.7))),
  );
  // A view that is not a list of numbers is no data in another realm too.
  assert.equal(lib.chartjs.describe(simpleBar(vm.runInNewContext("new DataView(new ArrayBuffer(8))"))).reason, "no-data");
  // A subclass whose constructor will not take a bare length is still described.
  class Strict extends Float32Array {
    constructor(...args) {
      if (typeof args[0] === "number") throw new TypeError("a Strict array takes values, not a length");
      super(...args);
    }
  }
  const strict = lib.chartjs.describe(simpleBar(new Strict(typed), labels));
  assert.equal(strict.supported, true);
  assert.deepEqual(strict, lib.chartjs.describe(simpleBar(Float32Array.from(typed), labels)));
});

test("a Float64Array subclass that names itself a Float32Array keeps every digit it holds", () => {
  class Liar extends Float64Array {
    get [Symbol.toStringTag]() {
      return "Float32Array";
    }
  }
  const held = [0.10000000149011612, 0.0949999988079071];
  assert.deepEqual(lib.chartjs.toModel(simpleBar(new Liar(held), ["A", "B"])).series[0].values, held);
});

test("a typed array whose iterator is replaced is read by its elements, as Chart.js reads it", () => {
  const values = (data, labels) => lib.chartjs.toModel(simpleBar(data, labels)).series[0].values;
  const labels = ["A", "B", "C"];
  const held = [10, 20, 30];
  const kinds = [Float64Array, Int32Array, Float32Array].concat(typeof Float16Array === "function" ? [Float16Array] : []);
  for (const kind of kinds) {
    const want = lib.chartjs.describe(simpleBar(held, labels));
    assert.equal(want.short, 'A bar chart showing "S" for three categories. Values range from 10 to 30 with an average of 20.');
    // An iterator set on the array itself.
    const own = kind.from(held);
    own[Symbol.iterator] = function* () {
      yield* [5, 5, 5];
    };
    assert.deepEqual(values(own, labels), held, kind.name + " with its own iterator");
    assert.deepEqual(lib.chartjs.describe(simpleBar(own, labels)), want, kind.name + " with its own iterator");
    // A subclass that overrides the iterator.
    class OtherIterator extends kind {
      *[Symbol.iterator]() {
        yield* [99, 98, 97];
      }
    }
    assert.deepEqual(lib.chartjs.describe(simpleBar(new OtherIterator(held), labels)), want, kind.name + " subclass");
    const pie = lib.chartjs.describe(simplePie({}, new OtherIterator(held)));
    assert.deepEqual(pie, lib.chartjs.describe(simplePie({}, held)), kind.name + " subclass as a pie");
    assert.equal(pie.short, "A pie chart showing the distribution of three categories. C is the largest segment at 50.0%, representing exactly half of the total.");
  }
  // A narrow float array still reads the decimals the author put in, element by element.
  const narrow = Float32Array.of(0.095, 0.105);
  narrow[Symbol.iterator] = function* () {
    yield* [7, 7];
  };
  assert.deepEqual(values(narrow, ["A", "B"]), [0.095, 0.105]);
  // An iterator that throws is never called.
  const thrower = Float64Array.from(held);
  thrower[Symbol.iterator] = () => {
    throw new Error("never walked");
  };
  assert.deepEqual(lib.chartjs.describe(simpleBar(thrower, labels)), lib.chartjs.describe(simpleBar(held, labels)));
});

test("a typed array is read up to its own length, as Chart.js reads it", () => {
  const values = (data, labels) => lib.chartjs.toModel(simpleBar(data, labels)).series[0].values;
  const withLength = (data, length) => Object.defineProperty(data, "length", { value: length });
  const two = lib.chartjs.describe(simpleBar([10, 20], ["A", "B"]));
  assert.equal(two.short, 'A bar chart showing "S" for two categories. Values range from 10 to 20 with an average of 15.');
  // Chart.js parses data.length elements, so a length the page has replaced is the number of values drawn.
  assert.deepEqual(values(withLength(Float64Array.of(10, 20, 30), 2), ["A", "B"]), [10, 20]);
  assert.deepEqual(lib.chartjs.describe(simpleBar(withLength(Float64Array.of(10, 20, 30), 2), ["A", "B"])), two);
  assert.deepEqual(values(withLength(Float32Array.of(0.095, 0.105, 0.7), 2), ["A", "B"]), [0.095, 0.105]);
  class FirstTwo extends Float64Array {
    get length() {
      return 2;
    }
  }
  assert.deepEqual(lib.chartjs.describe(simpleBar(new FirstTwo([10, 20, 30]), ["A", "B"])), two);
  // A length of 0 is no data; a length past the end reads the missing elements as gaps, as an array with holes does.
  assert.equal(lib.chartjs.describe(simpleBar(withLength(Float64Array.of(10, 20, 30), 0), ["A"])).reason, "no-data");
  assert.equal(lib.chartjs.describe(simpleBar(withLength(Float64Array.of(10, 20, 30), 5), ["A", "B", "C", "D", "E"])).reason, "null-values");
  assert.equal(lib.chartjs.describe(simpleBar(withLength(Float32Array.of(10, 20, 30), 5), ["A", "B", "C", "D", "E"])).reason, "null-values");
});

test("a typed array on a detached buffer is an empty list, so it is no data and not a malformed config", () => {
  const NO_DATA = { supported: false, reason: "no-data" };
  for (const kind of [Int16Array, Float64Array, Float32Array]) {
    const buffer = new ArrayBuffer(16);
    const data = new kind(buffer);
    structuredClone(buffer, { transfer: [buffer] });
    assert.equal(data.length, 0, kind.name + " is detached");
    assert.deepEqual(lib.chartjs.toModel(simpleBar(data, ["A"])).series[0].values, [], kind.name);
    assert.deepEqual(lib.chartjs.describe(simpleBar(data, ["A"])), NO_DATA, kind.name);
    // A pie gets the reason an empty array of the same kind gets.
    assert.deepEqual(lib.chartjs.describe(simplePie({}, data)), lib.chartjs.describe(simplePie({}, new kind(0))), kind.name + " as a pie");
    // The same for an array left outside a resizable buffer that has shrunk.
    if (typeof ArrayBuffer.prototype.resize === "function") {
      const resizable = new ArrayBuffer(4 * kind.BYTES_PER_ELEMENT, { maxByteLength: 8 * kind.BYTES_PER_ELEMENT });
      const outside = new kind(resizable, 0, 4);
      resizable.resize(2 * kind.BYTES_PER_ELEMENT);
      assert.equal(outside.length, 0, kind.name + " is out of bounds");
      assert.deepEqual(lib.chartjs.describe(simpleBar(outside, ["A"])), NO_DATA, kind.name + " out of bounds");
    }
  }
});

// CD-81a: the picks: pb + ma (shared) + kb + da

test("a plain array whose iterator is replaced is read by its elements, as Chart.js reads it", () => {
  const held = [4, 5, 6, 7];
  const labels = ["A", "B", "C", "D"];
  const own = held.slice();
  own[Symbol.iterator] = function* () {
    yield 1;
    yield 1;
  };
  for (const type of ["bar", "line"]) {
    const want = lib.chartjs.describe(simpleBar(held.slice(), labels, { type }));
    assert.equal(want.supported, true, type);
    assert.deepEqual(lib.chartjs.toModel(simpleBar(own, labels, { type })).series[0].values, held, type);
    assert.deepEqual(lib.chartjs.describe(simpleBar(own, labels, { type })), want, type);
  }
  // An iterator that throws is never called.
  const thrower = held.slice();
  thrower[Symbol.iterator] = () => {
    throw new Error("never walked");
  };
  assert.deepEqual(lib.chartjs.describe(simpleBar(thrower, labels)), lib.chartjs.describe(simpleBar(held.slice(), labels)));
});

test("a plain array whose iterator is replaced is the same pie as the array it holds, and is not refused for a length it does not have", () => {
  const held = [10, 20, 30];
  const own = held.slice();
  own[Symbol.iterator] = function* () {
    yield 99;
  };
  const want = lib.chartjs.describe(simplePie({}, held.slice()));
  assert.equal(want.supported, true);
  assert.deepEqual(lib.chartjs.describe(simplePie({}, own)), want);
});

test("a plain array whose methods are replaced is read by its elements, as Chart.js reads it", () => {
  const held = [4, 5, 6, 7];
  const labels = ["A", "B", "C", "D"];
  const want = lib.chartjs.describe(simpleBar(held.slice(), labels));
  assert.equal(want.supported, true);
  // Chart.js never calls find, filter, some, map, slice or forEach on the data, so replacing them draws nothing different.
  const replaced = held.slice();
  replaced.find = () => ({ x: 1, y: 2 });
  replaced.filter = () => [];
  replaced.some = () => true;
  replaced.map = () => [];
  replaced.slice = () => [];
  replaced.forEach = () => {};
  assert.deepEqual(lib.chartjs.describe(simpleBar(replaced, labels)), want);
  assert.deepEqual(lib.chartjs.describe(simpleBar(replaced, labels, { type: "line" })), lib.chartjs.describe(simpleBar(held.slice(), labels, { type: "line" })));
});

test("a typed array whose length Chart.js cannot allocate is refused, and one it reads as empty is no data", () => {
  const labels = ["A", "B", "C", "D"];
  const withLength = (value) => {
    const data = Uint8Array.of(9, 8, 7, 6);
    Object.defineProperty(data, "length", { get: () => value });
    return data;
  };
  const REFUSED = { supported: false, reason: "invalid-config" };
  // Chart.js throws "Invalid array length" for a length with a fraction and for one past the largest array, and draws nothing.
  for (const length of [0.5, 2.5, 3.5, 3.0000000001, Infinity, 2 ** 32, 1e10]) {
    assert.deepEqual(lib.chartjs.describe(simpleBar(withLength(length), labels)), REFUSED, "bar " + length);
    assert.deepEqual(lib.chartjs.describe(simpleBar(withLength(length), labels, { type: "line" })), REFUSED, "line " + length);
    assert.deepEqual(lib.chartjs.describe(simplePie({}, withLength(length))), REFUSED, "pie " + length);
  }
  assert.deepEqual(lib.chartjs.describe(simpleBar(withLength(2n), labels)), { supported: false, reason: "invalid-config" }, "a BigInt length");
  // It parses a length that is not a number, or is below zero, as an empty list, and a numeric string as its number.
  const NO_DATA = { supported: false, reason: "no-data" };
  for (const length of [0, -1, -0.5, -Infinity, NaN, "abc", undefined, null]) {
    assert.deepEqual(lib.chartjs.describe(simpleBar(withLength(length), labels)), NO_DATA, "bar " + String(length));
  }
  assert.deepEqual(lib.chartjs.toModel(simpleBar(withLength("2"), ["A", "B"])).series[0].values, [9, 8]);
  assert.deepEqual(lib.chartjs.toModel(simpleBar(withLength(true), ["A"])).series[0].values, [9]);
  // A whole length, even a long one, is read as before.
  assert.equal(lib.chartjs.describe(simpleBar(withLength(4), labels)).supported, true);
  assert.equal(lib.chartjs.describe(simpleBar(withLength(5), ["A", "B", "C", "D", "E"])).reason, "null-values");
  // A plain array behind a Proxy is held to the same length.
  const proxied = new Proxy([4, 5, 6, 7], { get: (target, key) => (key === "length" ? 2.5 : target[key]) });
  assert.deepEqual(lib.chartjs.describe(simpleBar(proxied, labels)), REFUSED, "a Proxy around an array");
});

test("a typed array that Object.prototype.toString calls an object is keyed data, as Chart.js reads it, and is refused as object-data", () => {
  const OBJECT_DATA = { supported: false, reason: "object-data" };
  const labels = ["Jan", "Feb", "Mar", "Apr"];
  const own = Uint16Array.of(2, 9, 4, 1);
  Object.defineProperty(own, Symbol.toStringTag, { value: "Object" });
  class Tagged extends Float64Array {
    get [Symbol.toStringTag]() {
      return "Object";
    }
  }
  const nullPrototype = Uint16Array.of(2, 9, 4, 1);
  Object.setPrototypeOf(nullPrototype, null);
  const arrayPrototype = Uint16Array.of(2, 9, 4, 1);
  Object.setPrototypeOf(arrayPrototype, Array.prototype);
  const cases = { "an own tag": own, "a subclass whose tag is Object": new Tagged([2, 9, 4, 1]), "no prototype": nullPrototype, "Array.prototype as prototype": arrayPrototype };
  for (const [name, data] of Object.entries(cases)) {
    assert.deepEqual(lib.chartjs.describe(simpleBar(data, labels)), OBJECT_DATA, "bar, " + name);
    assert.deepEqual(lib.chartjs.describe(simpleBar(data, labels, { type: "line" })), OBJECT_DATA, "line, " + name);
    assert.deepEqual(lib.chartjs.describe(simplePie({}, data)), OBJECT_DATA, "pie, " + name);
  }
});

test("a typed array with another tag, from another realm or on a shared buffer is still a list", () => {
  const labels = ["Jan", "Feb", "Mar", "Apr"];
  const held = [2, 9, 4, 1];
  const want = lib.chartjs.describe(simpleBar(held.slice(), labels));
  assert.equal(want.supported, true);
  class Other extends Float64Array {
    get [Symbol.toStringTag]() {
      return "Other";
    }
  }
  const shared = new Float64Array(new SharedArrayBuffer(32));
  shared.set(held);
  const forms = {
    "a subclass with another tag": new Other(held),
    "another realm": vm.runInNewContext("new Float64Array([2, 9, 4, 1])"),
    "a shared buffer": shared,
    "a Uint16Array": Uint16Array.from(held),
  };
  for (const [name, data] of Object.entries(forms)) {
    assert.deepEqual(lib.chartjs.describe(simpleBar(data, labels)), want, name);
  }
});

test("a plain array that Object.prototype.toString calls an object is keyed data too, as Chart.js reads it", () => {
  const OBJECT_DATA = { supported: false, reason: "object-data" };
  const labels = ["Jan", "Feb", "Mar", "Apr"];
  const own = [2, 9, 4, 1];
  Object.defineProperty(own, Symbol.toStringTag, { value: "Object" });
  class Tagged extends Array {
    get [Symbol.toStringTag]() {
      return "Object";
    }
  }
  assert.deepEqual(lib.chartjs.describe(simpleBar(own, labels)), OBJECT_DATA, "an own tag");
  assert.deepEqual(lib.chartjs.describe(simpleBar(Tagged.from([2, 9, 4, 1]), labels)), OBJECT_DATA, "a subclass whose tag is Object");
  // Another tag, or none, leaves an array a list.
  const other = [2, 9, 4, 1];
  Object.defineProperty(other, Symbol.toStringTag, { value: "Other" });
  assert.deepEqual(lib.chartjs.describe(simpleBar(other, labels)), lib.chartjs.describe(simpleBar([2, 9, 4, 1], labels)));
});

test("a DataView holds no element Chart.js can read, so it is no data, not object data", () => {
  const view = new DataView(new ArrayBuffer(32));
  assert.deepEqual(lib.chartjs.describe(simpleBar(view, ["A", "B", "C"])), { supported: false, reason: "no-data" });
  assert.deepEqual(lib.chartjs.describe(simpleBar(vm.runInNewContext("new DataView(new ArrayBuffer(32))"), ["A", "B", "C"])), { supported: false, reason: "no-data" }, "another realm");
  // A pie gets the reason an empty array gets.
  assert.deepEqual(lib.chartjs.describe(simplePie({}, view)), lib.chartjs.describe(simplePie({}, [])));
  // A view given a length Chart.js can read is read up to it: three gaps.
  const counted = new DataView(new ArrayBuffer(32));
  Object.defineProperty(counted, "length", { value: 3 });
  assert.deepEqual(lib.chartjs.describe(simpleBar(counted, ["A", "B", "C"])), { supported: false, reason: "null-values" });
});

// ---------------------------------------------------------------------------------------------------
// CD-86a: the labels are read by index, as Chart.js reads them, and a hole is an undefined label.

const labelledBar = (labels, type = "bar") => ({ type, data: { labels, datasets: [{ label: "S", data: [10, 20, 30] }] } });
const labelledPie = (labels, data = [5, 1, 1]) => ({ type: "pie", data: { labels, datasets: [{ label: "S", data }] } });

test("labels are read by index, so a replaced slice cannot rename the categories", () => {
  const FAKE = ["U", "V", "W"];
  class SliceSub extends Array {
    slice() {
      return FAKE;
    }
  }
  const own = ["P", "Q", "R"];
  own.slice = () => FAKE;
  const forms = {
    "own slice": own,
    "a subclass overriding slice": SliceSub.from(["P", "Q", "R"]),
    "a Proxy answering slice": new Proxy(["P", "Q", "R"], { get: (target, key) => (key === "slice" ? () => FAKE : target[key]) }),
  };
  for (const [name, labels] of Object.entries(forms)) {
    for (const type of ["bar", "line"]) {
      assert.deepEqual(lib.chartjs.describe(labelledBar(labels, type)), lib.chartjs.describe(labelledBar(["P", "Q", "R"], type)), type + ", " + name);
    }
    assert.deepEqual(lib.chartjs.describe(labelledPie(labels)), lib.chartjs.describe(labelledPie(["P", "Q", "R"])), "pie, " + name);
  }
  const said = lib.chartjs.describe(labelledPie(forms["own slice"]));
  assert.match(said.short, /\bP is the largest segment at 71\.4%/);
});

test("labels that are not a list are still refused as a malformed config", () => {
  const MALFORMED = { supported: false, reason: "invalid-config" };
  for (const labels of ["ABC", null, 3, { 0: "A", 1: "B", 2: "C", length: 3 }, { slice: () => ["A", "B", "C"] }]) {
    assert.deepEqual(lib.chartjs.describe(labelledBar(labels)), MALFORMED, "bar, " + JSON.stringify(labels));
    assert.deepEqual(lib.chartjs.describe(labelledPie(labels, [1, 2, 3])), MALFORMED, "pie, " + JSON.stringify(labels));
  }
  const bytes = new Uint8Array([65, 66, 67]);
  assert.deepEqual(lib.chartjs.describe(labelledBar(bytes)), { supported: false, reason: "non-string-label" }, "typed array labels are numbers");
});

test("a typed array of labels with a replaced slice is still numbers, not the names slice returns", () => {
  const bytes = new Uint8Array([65, 66, 67]);
  bytes.slice = () => ["X", "Y", "Z"];
  assert.deepEqual(lib.chartjs.describe(labelledBar(bytes)), { supported: false, reason: "non-string-label" });
});

test("a hole in the labels is refused as a label that is not a string, as an explicit undefined is", () => {
  const NON_STRING = { supported: false, reason: "non-string-label" };
  const raised = ["A", "B", "C"];
  raised.length = 5;
  for (const [name, labels] of Object.entries({ "a hole": ["A", , "C"], "a hole at the end": ["A", "B", ,], "an explicit undefined": ["A", undefined, "C"], "a raised length": raised })) {
    assert.deepEqual(lib.chartjs.describe(labelledBar(labels)), NON_STRING, "bar, " + name);
    assert.deepEqual(lib.chartjs.describe(labelledBar(labels, "line")), NON_STRING, "line, " + name);
    assert.deepEqual(lib.chartjs.describe(labelledPie(labels, [1, 2, 3])), NON_STRING, "pie, " + name);
  }
  assert.equal(lib.chartjs.describe(labelledBar(["A", "", "C"])).supported, true, "an empty string is still a label");
});

// ---------------------------------------------------------------------------------------------------
// CD-91a: which list names the categories of a bar or line, and what an empty list means.

const r18Chart = (type, { labels, scales, dataExtra = {}, options = {}, values = [10, 20, 30, 40, 50] } = {}) => ({
  type,
  data: { ...(labels === undefined ? {} : { labels }), ...dataExtra, datasets: [{ label: "S", data: values }] },
  options: { ...options, ...(scales === undefined ? {} : { scales }) },
});
const R18_AE = ["A", "B", "C", "D", "E"];
const R18_PT = ["P", "Q", "R", "S", "T"];
const R18_HORIZONTAL = { indexAxis: "y" };
const r18Describe = (config) => lib.chartjs.describe(config);

// The forms that name the index axis's categories, for the axis the chart indexes on, with `data.labels` naming other ones.
const r18AxisForms = (type, horizontal, names) => {
  const axis = horizontal ? "y" : "x";
  const options = horizontal ? R18_HORIZONTAL : {};
  return {
    ["scales." + axis + ".labels"]: r18Chart(type, { labels: R18_AE, options, scales: { [axis]: { type: "category", labels: names } } }),
    ["scales." + axis + ".labels without a type"]: r18Chart(type, { labels: R18_AE, options, scales: { [axis]: { labels: names } } }),
    ["data." + axis + "Labels"]: r18Chart(type, { labels: R18_AE, options, dataExtra: { [axis + "Labels"]: names } }),
    "both, the scale first": r18Chart(type, { labels: R18_AE, options, dataExtra: { [axis + "Labels"]: R18_AE }, scales: { [axis]: { labels: names } } }),
  };
};

test("a bar or line names its categories from the index scale's labels, then data.xLabels or data.yLabels, then data.labels, as Chart.js does", () => {
  for (const type of ["bar", "line"]) {
    for (const horizontal of [false, true]) {
      const options = horizontal ? R18_HORIZONTAL : {};
      const plain = r18Describe(r18Chart(type, { labels: R18_PT, options }));
      assert.equal(plain.supported, true);
      for (const [name, config] of Object.entries(r18AxisForms(type, horizontal, R18_PT))) {
        assert.deepEqual(r18Describe(config), plain, type + (horizontal ? " horizontal, " : ", ") + name);
      }
    }
  }
  const said = r18Describe(r18Chart("bar", { labels: R18_AE, scales: { x: { labels: R18_PT } } }));
  assert.match(said.short, /\b50 at "T"/, "the highest value is at the last name Chart.js draws");
  assert.doesNotMatch(said.detailed, /"E"/, "the names data.labels holds are not in the text");
});

test("the list of the other axis is not read: a vertical chart ignores yLabels and a horizontal one ignores xLabels", () => {
  for (const type of ["bar", "line"]) {
    const plain = r18Describe(r18Chart(type, { labels: R18_AE }));
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, dataExtra: { yLabels: R18_PT } })), plain, type + " vertical, yLabels");
    const plainHorizontal = r18Describe(r18Chart(type, { labels: R18_AE, options: R18_HORIZONTAL }));
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, options: R18_HORIZONTAL, dataExtra: { xLabels: R18_PT } })), plainHorizontal, type + " horizontal, xLabels");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, options: R18_HORIZONTAL, scales: { x: { labels: R18_PT } } })), plainHorizontal, type + " horizontal, the value scale's labels");
  }
});

test("a list on the scale or in data.xLabels with no data.labels names the categories, and no list at all is still missing labels", () => {
  for (const type of ["bar", "line"]) {
    for (const horizontal of [false, true]) {
      const options = horizontal ? R18_HORIZONTAL : {};
      const plain = r18Describe(r18Chart(type, { labels: R18_PT, options }));
      const axis = horizontal ? "y" : "x";
      assert.deepEqual(r18Describe(r18Chart(type, { options, scales: { [axis]: { labels: R18_PT } } })), plain, type + " scale labels alone");
      assert.deepEqual(r18Describe(r18Chart(type, { options, dataExtra: { [axis + "Labels"]: R18_PT } })), plain, type + " " + axis + "Labels alone");
    }
    assert.deepEqual(r18Describe(r18Chart(type, {})), { supported: false, reason: "missing-labels" }, type + " no list at all");
    assert.deepEqual(r18Describe(r18Chart(type, { dataExtra: { yLabels: R18_PT } })), { supported: false, reason: "missing-labels" }, type + " the other axis's list alone");
  }
});

test("a scale list that is not set reads as Chart.js reads it: null, an empty string, 0 and false fall through to the next list", () => {
  for (const type of ["bar", "line"]) {
    const plain = r18Describe(r18Chart(type, { labels: R18_AE }));
    for (const unset of [null, "", 0, false, undefined]) {
      assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: unset } } })), plain, type + ", scale " + JSON.stringify(unset));
      assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, dataExtra: { xLabels: unset } })), plain, type + ", xLabels " + JSON.stringify(unset));
    }
  }
});

test("a pie names its segments from data.labels alone, and a type refused for its type keeps that reason", () => {
  const pie = (extra, withLabels = true) => ({ type: "pie", data: { ...(withLabels ? { labels: ["A", "B", "C"] } : {}), ...extra.data, datasets: [{ label: "S", data: [10, 20, 30] }] }, options: extra.options });
  const plain = r18Describe(pie({}));
  assert.equal(plain.supported, true);
  assert.deepEqual(r18Describe(pie({ options: { scales: { x: { labels: ["P", "Q", "R"] } } } })), plain, "pie, scale labels");
  assert.deepEqual(r18Describe(pie({ data: { xLabels: ["P", "Q", "R"] } })), plain, "pie, xLabels");
  assert.deepEqual(r18Describe(pie({ data: { xLabels: ["P", "Q", "R"] } }, false)), { supported: false, reason: "missing-labels" }, "pie with xLabels and no data.labels");
  assert.deepEqual(r18Describe(pie({ options: { scales: { x: { labels: ["P", "Q", "R"] } } } }, false)), { supported: false, reason: "missing-labels" }, "pie with scale labels and no data.labels");
  for (const [type, reason] of [["scatter", "unsupported-type-scatter"], ["radar", "unsupported-type-radar"], ["doughnut", "unsupported-type-doughnut"]]) {
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: "not a list" } } })), { supported: false, reason }, type + " keeps its type reason");
  }
});

test("a scale list is read as a list of names, as data.labels is: by index, with the same refusals", () => {
  const NON_STRING = { supported: false, reason: "non-string-label" };
  const MALFORMED = { supported: false, reason: "invalid-config" };
  const replaced = [...R18_PT];
  replaced.slice = () => ["X", "Y", "Z", "U", "V"];
  for (const type of ["bar", "line"]) {
    const plain = r18Describe(r18Chart(type, { labels: R18_PT }));
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: replaced } } })), plain, type + ", a replaced slice is not called");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, dataExtra: { xLabels: replaced } })), plain, type + ", a replaced slice on xLabels");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: ["P", , "R", "S", "T"] } } })), NON_STRING, type + ", a hole");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: [1, 2, 3, 4, 5] } } })), NON_STRING, type + ", numbers");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: new Uint8Array([80, 81, 82, 83, 84]) } } })), NON_STRING, type + ", a typed array");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: "PQRST" } } })), MALFORMED, type + ", a string");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, dataExtra: { xLabels: { 0: "P", 1: "Q", 2: "R", 3: "S", 4: "T", length: 5 } } })), MALFORMED, type + ", an object");
    const shorter = r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: ["P", "Q", "R"] } } }));
    assert.deepEqual(shorter, r18Describe(r18Chart(type, { labels: ["P", "Q", "R"] })), type + ", a shorter list is read as a shorter data.labels is");
  }
});

test("an empty list of category names beside values is refused as missing-labels, since Chart.js places no bar or point for it", () => {
  const REFUSED = { supported: false, reason: "missing-labels" };
  for (const type of ["bar", "line"]) {
    assert.deepEqual(r18Describe(r18Chart(type, { labels: [] })), REFUSED, type + ", five values");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: [], values: [7] })), REFUSED, type + ", one value");
    const twoSeries = r18Chart(type, { labels: [] });
    twoSeries.data.datasets.push({ label: "T", data: [1, 2, 3, 4, 5] });
    assert.deepEqual(r18Describe(twoSeries), REFUSED, type + ", two series");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: [], values: [] })), { supported: false, reason: "no-data" }, type + ", no values stays no data");
    assert.equal(r18Describe(r18Chart(type, { labels: ["A"] })).supported, true, type + ", one name beside five values is still described (the builder says four are not drawn)");
  }
  const pie = (labels, data) => ({ type: "pie", data: { labels, datasets: [{ label: "S", data }] } });
  assert.deepEqual(r18Describe(pie([], [10, 20, 30])), { supported: false, reason: "pie-length-mismatch" }, "a pie keeps its own reason");
  assert.equal(r18Describe(pie([], [])).supported, true, "a pie with no names and no values is still the empty pie it was");
});

test("an empty data.labels with a list on the scale names the categories from that list, and an empty scale list beats a full data.labels", () => {
  for (const type of ["bar", "line"]) {
    const plain = r18Describe(r18Chart(type, { labels: R18_PT }));
    assert.deepEqual(r18Describe(r18Chart(type, { labels: [], scales: { x: { labels: R18_PT } } })), plain, type + ", data.labels empty, scale full");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: [], dataExtra: { xLabels: R18_PT } })), plain, type + ", data.labels empty, xLabels full");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, scales: { x: { labels: [] } } })), { supported: false, reason: "missing-labels" }, type + ", an empty scale list wins and names nothing");
    assert.deepEqual(r18Describe(r18Chart(type, { labels: R18_AE, dataExtra: { xLabels: [] } })), { supported: false, reason: "missing-labels" }, type + ", an empty xLabels wins and names nothing");
  }
});

// ---------------------------------------------------------------------------------------------------
// CD-95a: which axis a bar or line is indexed on, and what a window on the category scale means.

const r19Chart = (type, { labels, options = {}, scales, dataExtra = {}, dsExtra = {}, values = [10, 20, 30, 40, 50], more = [] } = {}) => ({
  type,
  data: { ...(labels === undefined ? {} : { labels }), ...dataExtra, datasets: [{ label: "S", data: values, ...dsExtra }, ...more] },
  options: { ...options, ...(scales === undefined ? {} : { scales }) },
});
const R19_AE = ["A", "B", "C", "D", "E"];
const R19_PT = ["P", "Q", "R", "S", "T"];
const r19Describe = (config) => lib.chartjs.describe(config);

test("a dataset's own indexAxis, then options.datasets.<type>.indexAxis, then options.indexAxis, gives the orientation, as Chart.js reads them", () => {
  for (const type of ["bar", "line"]) {
    const viaOptions = r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" } }));
    assert.equal(viaOptions.supported, true);
    assert.match(viaOptions.detailed, /The chart is drawn horizontally/);
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" } })), viaOptions, type + ", on the dataset");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { datasets: { [type]: { indexAxis: "y" } } } })), viaOptions, type + ", in options.datasets");
    const vertical = r19Describe(r19Chart(type, { labels: R19_AE }));
    assert.doesNotMatch(vertical.detailed, /drawn horizontally/);
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, dsExtra: { indexAxis: "x" } })), vertical, type + ", the dataset's x beats options.indexAxis y");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y", datasets: { [type]: { indexAxis: "x" } } } })), vertical, type + ", options.datasets x beats options.indexAxis y");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { datasets: { [type]: { indexAxis: "x" } } }, dsExtra: { indexAxis: "y" } })), viaOptions, type + ", the dataset's y beats options.datasets x");
    for (const unset of [null, "", 0, false, undefined]) {
      assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, dsExtra: { indexAxis: unset } })), viaOptions, type + ", an unset dataset axis " + JSON.stringify(unset) + " falls through");
    }
  }
});

test("the list that names the categories is the one of the axis the chart is really indexed on, wherever that axis is set", () => {
  for (const type of ["bar", "line"]) {
    const horizontalAE = r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" } }));
    // A second list on the OTHER axis is not read: the dataset's y makes y the index axis, so data.xLabels names nothing.
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dataExtra: { xLabels: R19_PT }, dsExtra: { indexAxis: "y" } })), horizontalAE, type + ", xLabels beside a dataset y");
    const horizontalPT = r19Describe(r19Chart(type, { labels: R19_PT, options: { indexAxis: "y" } }));
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dataExtra: { yLabels: R19_PT }, dsExtra: { indexAxis: "y" } })), horizontalPT, type + ", yLabels beside a dataset y");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { datasets: { [type]: { indexAxis: "y" } } }, scales: { y: { type: "category", labels: R19_PT } } })), horizontalPT, type + ", scales.y.labels beside options.datasets y");
    const said = r19Describe(r19Chart(type, { labels: R19_AE, dataExtra: { xLabels: R19_PT }, dsExtra: { indexAxis: "y" } }));
    assert.match(said.detailed, /"A" to "E"/, type + ", the categories run from the first name to the last that Chart.js draws");
    assert.doesNotMatch(said.detailed, /"T"/, type + ", a name from the list of the other axis is not in the text");
  }
});

test("datasets that are indexed on different axes are refused as invalid-config, and datasets that agree are described", () => {
  const REFUSED = { supported: false, reason: "invalid-config" };
  for (const type of ["bar", "line"]) {
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, more: [{ label: "T", data: [1, 2, 3, 4, 5] }] })), REFUSED, type + ", one dataset y and one unset");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, more: [{ label: "T", data: [1, 2, 3, 4, 5], indexAxis: "x" }] })), REFUSED, type + ", options y and one dataset x");
    const together = r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, more: [{ label: "T", data: [1, 2, 3, 4, 5], indexAxis: "y" }] });
    const viaOptions = r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, more: [{ label: "T", data: [1, 2, 3, 4, 5] }] });
    assert.equal(r19Describe(together).supported, true, type + ", two datasets that agree");
    assert.deepEqual(r19Describe(together), r19Describe(viaOptions), type + ", two datasets that agree read as options.indexAxis y does");
  }
  const mixed = r19Chart("bar", { labels: R19_AE, options: { datasets: { bar: { indexAxis: "y" }, line: { indexAxis: "x" } } }, more: [{ type: "line", label: "T", data: [1, 2, 3, 4, 5] }] });
  assert.deepEqual(r19Describe(mixed), REFUSED, "a bar and a line chart whose two types name different axes");
  const agreeing = r19Chart("bar", { labels: R19_AE, options: { datasets: { bar: { indexAxis: "y" }, line: { indexAxis: "y" } } }, more: [{ type: "line", label: "T", data: [1, 2, 3, 4, 5] }] });
  assert.equal(r19Describe(agreeing).supported, true, "a bar and a line chart whose two types name the same axis");
});

test("a dataset's indexAxis on a pie changes nothing, since a pie has no index axis", () => {
  const pie = (dsExtra, options) => ({ type: "pie", data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: [10, 20, 30], ...dsExtra }] }, options });
  const plain = r19Describe(pie({}, {}));
  assert.equal(plain.supported, true);
  assert.deepEqual(r19Describe(pie({ indexAxis: "y" }, {})), plain, "pie, dataset y");
  assert.deepEqual(r19Describe(pie({}, { datasets: { pie: { indexAxis: "y" } } })), plain, "pie, options.datasets y");
  assert.deepEqual(r19Describe(pie({ indexAxis: "y" }, { indexAxis: "x" })), plain, "pie, dataset y and options x");
});

test("a window on the category index scale is refused as invalid-config, whichever bound is set and however it is written", () => {
  const REFUSED = { supported: false, reason: "invalid-config" };
  const windows = { "min and max": { min: 1, max: 3 }, "min only": { min: 2 }, "max only": { max: 2 }, "a name": { min: "B" }, "min 0": { min: 0 }, "a typed scale": { type: "category", min: 1, max: 3 } };
  for (const type of ["bar", "line"]) {
    for (const [name, window] of Object.entries(windows)) {
      assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, scales: { x: window } })), REFUSED, type + ", " + name);
      assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, scales: { y: window } })), REFUSED, type + " horizontal, " + name);
    }
    const plain = r19Describe(r19Chart(type, { labels: R19_AE }));
    for (const unset of [null, undefined]) {
      assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, scales: { x: { min: unset, max: unset } } })), plain, type + ", a bound that is " + JSON.stringify(unset) + " is no window");
    }
    assert.equal(r19Describe(r19Chart(type, { labels: R19_AE, scales: { y: { min: 0, max: 100 } } })).supported, true, type + ", a window on the VALUE scale is still read");
    assert.equal(r19Describe(r19Chart(type, { labels: R19_AE, scales: { x: { type: "linear", min: 1, max: 3 } } })).supported, true, type + ", a bound on a scale that is not a category scale is not read by this rule (text names on a number scale are a known issue of their own)");
  }
});

test("a scale entry with no type beside a dataset's own index axis is refused, because Chart.js makes the index axis's entry a number scale", () => {
  const REFUSED = { supported: false, reason: "invalid-config" };
  for (const type of ["bar", "line"]) {
    // Chart.js 4.5.1: the index scale is y, of type linear (min 0, max 1), so no category can sit on it.
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, scales: { y: { grid: { display: false } } } })), REFUSED, type + ", dataset y, a styled y entry");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, scales: { y: { min: 1, max: 3 } } })), REFUSED, type + ", dataset y, a window on the y entry is refused for its type, not as a category window");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, scales: { y: { type: undefined } } })), REFUSED, type + ", dataset y, a type that is undefined is no type");
  }
  const mixed = { type: "bar", data: { labels: R19_AE, datasets: [{ type: "line", label: "S", data: [10, 20, 30, 40, 50] }] }, options: { datasets: { line: { indexAxis: "y" } }, scales: { y: {} } } };
  assert.deepEqual(r19Describe(mixed), REFUSED, "a bar chart whose only dataset is a line with its own y axis from options.datasets.line: the chart's index axis is bar's, so the y entry is a number scale");
});

test("the same entry beside options.indexAxis is a category scale in Chart.js, and is described as a horizontal chart", () => {
  for (const type of ["bar", "line"]) {
    const entry = { y: { grid: { display: false } } };
    const said = r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, scales: entry }));
    assert.equal(said.supported, true, type);
    assert.match(said.detailed, /The chart is drawn horizontally/, type);
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" } })), said, type + ", the entry adds nothing the text reads");
  }
});

test("a scale entry with no type beside options.datasets.<type>.indexAxis is a category scale in Chart.js (measured), so it is described, as the options.indexAxis chart is", () => {
  for (const type of ["bar", "line"]) {
    const entry = { y: { ticks: { display: true } } };
    const viaOptions = r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, scales: entry }));
    assert.equal(viaOptions.supported, true, type);
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { datasets: { [type]: { indexAxis: "y" } } }, scales: entry })), viaOptions, type);
  }
});

test("a scale entry that has a type is not refused for it, beside a dataset's own index axis", () => {
  for (const type of ["bar", "line"]) {
    const viaOptions = r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, scales: { y: { type: "category" } } }));
    assert.equal(viaOptions.supported, true, type);
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, scales: { y: { type: "category" } } })), viaOptions, type + ", a typed category entry beside a dataset's y");
    assert.equal(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, scales: { y: { type: "category" }, x: { type: "linear" } } })).supported, true, type + ", both entries typed");
  }
});

test("a scale entry with no type on the VALUE axis, beside a dataset's own index axis, is a category scale in Chart.js and is refused", () => {
  const REFUSED = { supported: false, reason: "invalid-config" };
  const title = { title: { display: true, text: "Score" } };
  for (const type of ["bar", "line"]) {
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, dsExtra: { indexAxis: "y" }, scales: { x: title } })), REFUSED, type + ", dataset y, a titled x entry (the value axis)");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, dsExtra: { indexAxis: "x" }, scales: { y: title } })), REFUSED, type + ", options y, dataset x, a titled y entry (the value axis)");
    const said = r19Describe(r19Chart(type, { labels: R19_AE, options: { indexAxis: "y" }, scales: { x: title } }));
    assert.equal(said.supported, true, type + ", the same entry beside options.indexAxis y is a number scale and is read");
  }
});

// ---------------------------------------------------------------------------------------------------
// CD-95c: an options.scale object that carries a list of names.

test("a bar or line whose options.scale carries labels is refused, because Chart.js names the categories from that list and not from the data", () => {
  const REFUSED = { supported: false, reason: "invalid-config" };
  for (const type of ["bar", "line"]) {
    // The README's example: Chart.js draws P to T where the data says A to E.
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: { labels: R19_PT } } })), REFUSED, type + ", labels A to E, options.scale.labels P to T");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: { labels: R19_PT }, indexAxis: "y" } })), REFUSED, type + ", horizontal");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: { labels: R19_PT } }, dsExtra: { indexAxis: "y" } })), REFUSED, type + ", on a dataset's own y axis");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: { labels: [] } } })), REFUSED, type + ", an empty list draws no category at all");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: { labels: ["P", "Q"] } } })), REFUSED, type + ", fewer names than values");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: { labels: R19_AE } }, scales: { x: { type: "category" } } })), REFUSED, type + ", the same names as the data are refused as well");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: { labels: "PQRST" } } })), REFUSED, type + ", a string is a list to Chart.js");
    // Chart.js reads labels off an array or a function that carries one (measured, probe95c-exotic.cjs), so a test for a plain object would miss them.
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: Object.assign(["x"], { labels: R19_PT }) } })), REFUSED, type + ", an array that carries labels");
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale: Object.assign(() => 0, { labels: R19_PT }) } })), REFUSED, type + ", a function that carries labels");
  }
  // CD-95b's four configs, which 874d0da refused for want of a list on the axis it read and which the axis reading then made speak.
  const four = [
    { type: "bar", data: { labels: "", yLabels: ["D1", "D2", "D3", "D4", "D5", "D6"], datasets: [{ label: "S", data: [59, 46, 64, 86, 92, 81], indexAxis: "y" }] }, options: { scale: { labels: ["W1", "W2", "W3", "W4", "W5", "W6"] } } },
    { type: "line", data: { yLabels: ["D1", "D2", "D3"], datasets: [{ label: "S", data: [87, 74], indexAxis: "y" }] }, options: { scale: { labels: ["W1", "W2"] } } },
    { type: "line", data: { yLabels: ["D1", "D2", "D3", "D4"], datasets: [{ label: "S", data: [37, 45, 84, 87] }] }, options: { datasets: { line: { indexAxis: "y" } }, scale: { labels: [] } } },
    { type: "line", data: { yLabels: ["D1", "D2", "D3", "D4", "D5", "D6", "D7"], datasets: [{ label: "S", data: [63, 34, 33, 86, 19, 85, 94], indexAxis: "y" }] }, options: { scale: { labels: ["W1", "W2", "W3", "W4", "W5", "W6", "W7", "W8", "W9"] } } },
  ];
  for (const [i, config] of four.entries()) assert.deepEqual(r19Describe(config), REFUSED, "CD-95b's REGRESSED config " + (i + 1));
  const mixed = { type: "bar", data: { labels: R19_AE, datasets: [{ label: "S", data: [10, 20, 30, 40, 50] }, { type: "line", label: "T", data: [1, 2, 3, 4, 5] }] }, options: { scale: { labels: R19_PT } } };
  assert.deepEqual(r19Describe(mixed), REFUSED, "a bar and a line dataset together");
});

test("an options.scale that carries no list, or one Chart.js does not read, changes nothing for a bar or line", () => {
  for (const type of ["bar", "line"]) {
    const plain = r19Describe(r19Chart(type, { labels: R19_AE }));
    assert.equal(plain.supported, true, type);
    // Chart.js 4.5.1, measured: the names stay A to E for each of these.
    for (const [name, scale] of Object.entries({ "an empty object": {}, "a title": { title: { display: true, text: "T" } }, "a type": { type: "linear" }, "no labels key": { offset: false, reverse: false }, "labels null": { labels: null }, "labels undefined": { labels: undefined }, "labels an empty string": { labels: "" }, "labels 0": { labels: 0 }, "labels false": { labels: false } })) {
      assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale } })), plain, type + ", options.scale " + name);
    }
    // Chart.js reads options.scale only when it is an object.
    for (const [name, scale] of Object.entries({ null: null, "a string": "labels", "an array of names": R19_PT })) {
      assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, options: { scale } })), plain, type + ", options.scale is " + name);
    }
    // The list that the chart's own scales entry carries is a different place and is read as before.
    assert.deepEqual(r19Describe(r19Chart(type, { labels: R19_AE, scales: { x: { type: "category", labels: R19_AE } } })), plain, type + ", scales.x.labels is not options.scale");
  }
});

test("options.scale on a pie names no category and does not move it, and a radar is refused as it was", () => {
  const pie = (options) => ({ type: "pie", data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: [10, 20, 30] }] }, options });
  const plain = r19Describe(pie({}));
  assert.equal(plain.supported, true);
  assert.deepEqual(r19Describe(pie({ scale: { labels: ["P", "Q", "R"] } })), plain, "pie, options.scale.labels");
  assert.deepEqual(r19Describe(pie({ scale: { pointLabels: { display: true } } })), plain, "pie, options.scale.pointLabels");
  const radar = (options) => ({ type: "radar", data: { labels: ["A", "B", "C"], datasets: [{ label: "S", data: [10, 20, 30] }] }, options });
  const refused = r19Describe(radar({}));
  assert.equal(refused.supported, false, "a radar is not described by this adapter");
  assert.deepEqual(r19Describe(radar({ scale: { pointLabels: { display: true }, ticks: { display: false } } })), refused, "radar, options.scale with pointLabels and ticks");
  assert.deepEqual(r19Describe(radar({ scale: { labels: ["P", "Q", "R"] } })), refused, "radar, options.scale.labels");
});
