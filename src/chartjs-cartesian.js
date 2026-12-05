/**
 * The bar and line rules and describer for the Chart.js adapter.
 *
 * This file holds what only a bar or line chart (and a mixed chart of both,
 * and a horizontal one) needs: the rules that refuse the ones the shared
 * builders cannot describe (stacked, two value axes, a window on the
 * categories and so on), the question of whether the legend names the series,
 * and composeXychart, which builds the xychart describer's three tiers.
 *
 * It reads window.ChartDescribeChartJsRead, ChartDescribeCharts,
 * ChartDescribeModel and ChartDescribeRender when a function runs, never when
 * the file loads. In Node each one falls back to require. The front door,
 * chartjs.js, calls classify and composeXychart from here.
 *
 * The file exports itself as window.ChartDescribeChartJsCartesian. In Node it
 * also sets module.exports.
 */
(function (root) {
  // Logging configuration (inside module scope)
  const LOG_LEVELS = {
    ERROR: 0,
    WARN: 1,
    INFO: 2,
    DEBUG: 3,
  };

  const DEFAULT_LOG_LEVEL = LOG_LEVELS.WARN;
  const ENABLE_ALL_LOGGING = false;
  const DISABLE_ALL_LOGGING = false;

  // Current logging level - can be modified at runtime
  let currentLogLevel = DEFAULT_LOG_LEVEL;

  function shouldLog(level) {
    if (DISABLE_ALL_LOGGING) return false;
    if (ENABLE_ALL_LOGGING) return true;
    return level <= currentLogLevel;
  }

  function logError(message, ...args) {
    if (shouldLog(LOG_LEVELS.ERROR)) {
      console.error(`[Chart Describe ChartJs Cartesian] ERROR: ${message}`, ...args);
    }
  }

  function logWarn(message, ...args) {
    if (shouldLog(LOG_LEVELS.WARN)) {
      console.warn(`[Chart Describe ChartJs Cartesian] WARN: ${message}`, ...args);
    }
  }

  function logInfo(message, ...args) {
    if (shouldLog(LOG_LEVELS.INFO)) {
      console.log(`[Chart Describe ChartJs Cartesian] INFO: ${message}`, ...args);
    }
  }

  function logDebug(message, ...args) {
    if (shouldLog(LOG_LEVELS.DEBUG)) {
      console.log(`[Chart Describe ChartJs Cartesian] DEBUG: ${message}`, ...args);
    }
  }

  // ---------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------

  const ORIENTATION_HORIZONTAL = "horizontal";

  // ---------------------------------------------------------------------
  // The files this one uses, resolved AT CALL TIME and never cached
  // ---------------------------------------------------------------------

  /**
   * ChartDescribeChartJsRead: from the global when present, otherwise (Node only)
   * from ./chartjs-read.js. Throws if neither exists.
   * @returns {Object} ChartDescribeChartJsRead
   */
  function readCore() {
    if (root.ChartDescribeChartJsRead) return root.ChartDescribeChartJsRead;
    if (typeof require === "function") return require("./chartjs-read.js");
    throw new Error("ChartDescribeChartJsRead is not loaded");
  }

  /**
   * ChartDescribeCharts: from the global when present, otherwise (Node only)
   * from ./charts.js. Throws if neither exists, so describe() reports a
   * builder-error instead of returning wrong text.
   * @returns {Object} ChartDescribeCharts
   */
  function chartsCore() {
    if (root.ChartDescribeCharts) return root.ChartDescribeCharts;
    if (typeof require === "function") return require("./charts.js");
    throw new Error("ChartDescribeCharts is not loaded");
  }

  /**
   * ChartDescribeModel (model.js): the global, otherwise (Node only) require.
   * @returns {Object} ChartDescribeModel
   */
  function modelCore() {
    if (root.ChartDescribeModel) return root.ChartDescribeModel;
    if (typeof require === "function") return require("./model.js");
    throw new Error("ChartDescribeModel is not loaded");
  }

  /**
   * ChartDescribeRender (render.js): the global, otherwise (Node only) require.
   * @returns {Object} ChartDescribeRender
   */
  function renderCore() {
    if (root.ChartDescribeRender) return root.ChartDescribeRender;
    if (typeof require === "function") return require("./render.js");
    throw new Error("ChartDescribeRender is not loaded");
  }

  // ---------------------------------------------------------------------
  // Rules
  // ---------------------------------------------------------------------

  /**
   * Does an entry of `options.scales` that has no `type` get a different kind of scale in Chart.js from the one this text takes it for? Chart.js types such an entry
   * from the CHART's index axis alone (`options.datasets[<chart type>].indexAxis`, then `options.indexAxis`, then "x"), never from a dataset's own `indexAxis`: the entry on
   * that axis becomes a category scale and the entry on the other axis a linear one. This text takes the entry on the index axis it resolved for the category scale and the
   * other for the value scale, so the two disagree for a typeless entry whenever a dataset's own `indexAxis` moves the index axis away from the chart's. An entry with a `type`
   * is not read here (text names on a number scale are a known issue of their own).
   * @param {Object} config - A Chart.js config
   * @param {Object} options - `config.options`, or an empty object
   * @param {Object} scales - The scale objects by id, from readScales
   * @param {string} indexAxis - The index axis this text resolved, "x" or "y"
   * @returns {boolean} True when an entry with no type is a different kind of scale in Chart.js
   */
  function hasMistypedScale(config, options, scales, indexAxis) {
    const perType = Object(options.datasets || {});
    const chartAxis = (perType[config.type] && perType[config.type].indexAxis) || options.indexAxis || "x";
    return ["x", "y"].some((id) => !!scales[id] && !scales[id].type && (id === indexAxis) !== (id === chartAxis));
  }

  /**
   * True when a category index scale carries a window: a `min` or a `max` that is set. Chart.js then shows only some of the categories, and the shared
   * builders would describe all of them. A scale of another type is not read for this (a text list on a number scale is a separate known issue).
   * @param {Object|undefined} scale - The index axis's scale object, when it has one
   * @returns {boolean} True when a window is set
   */
  function hasCategoryWindow(scale) {
    return !!scale && (!scale.type || scale.type === "category") && (scale.min != null || scale.max != null);
  }

  /**
   * Does `options.scale` carry a list of names? Chart.js 4.5.1 describes `options.scales` with a fallback to `scale`, so a property that a scale entry leaves unset
   * is read from `options.scale`, and a category scale takes its names from `labels` there before `data.xLabels`, `data.yLabels` and `data.labels` (it reads them with `||`).
   * The names this text reads from the data are then not the ones Chart.js draws, or Chart.js draws none. `labels` is tested for being set as Chart.js tests it (`||`), so a falsy
   * value falls through to the data's own list. Chart.js reads `labels` off whatever `options.scale` is, so an array or a function that carries one is read too, and a null or a
   * string, which has none, changes nothing. A bar or line is refused for it whichever of its scales is the category scale.
   * @param {Object} options - `config.options`, or an empty object
   * @returns {boolean} True when `options.scale` names the categories
   */
  function hasOptionsScaleLabels(options) {
    return !!(options.scale && options.scale.labels);
  }

  /** Distinct value-axis ids used by the datasets, plus extra scales. */
  function hasMultipleValueAxes(config, horizontal) {
    const { readScales } = readCore();
    const idKey = horizontal ? "xAxisID" : "yAxisID";
    const valueKey = horizontal ? "x" : "y";
    const domainKey = horizontal ? "y" : "x";
    const ids = new Set(
      (config.data.datasets || []).map((ds) =>
        ds[idKey] === undefined ? valueKey : ds[idKey],
      ),
    );
    if (ids.size > 1) return true;
    const scaleKeys = Object.keys(readScales(config.options || {}));
    return scaleKeys.some((k) => k !== valueKey && k !== domainKey);
  }

  /**
   * The rules that only a bar or line chart meets, in the order the front door has always applied them. This runs after the
   * checks every family shares (chartjs.js classify), so a config that gets here has a title, series, labels and finite values.
   * @param {Object} model - from toModel(config)
   * @param {Object} config - the same Chart.js config
   * @param {Object} REASONS - the front door's frozen reasons
   * @returns {string|null} The refusal reason, or null when the family has no objection
   */
  function classify(model, config, REASONS) {
    const { readScales, indexAxesOf, XYCHART_KINDS } = readCore();

    // A series with no values has no highest, lowest or average to state.
    if (model.series.some((r) => r.values.length === 0)) return REASONS.NO_DATA;
    // Chart.js reads the category names by index, so a list with none gives every value no place: it draws no bar or point. The shared builders
    // would say the values are drawn, so a bar or line with values and an empty list of names is refused.
    if (model.domainAxis.labels.length === 0) return REASONS.MISSING_LABELS;

    // Finite values can still sum past the largest number, and the average of an infinite total is not a number
    // a reader can be told.
    if (model.series.some((r) => !Number.isFinite(r.values.reduce((sum, v) => sum + v, 0)))) {
      return REASONS.NON_FINITE_TOTAL;
    }

    const options = config.options || {};
    const scales = readScales(options);
    if (
      model.stacked ||
      Object.keys(scales).some((k) => scales[k] && scales[k].stacked)
    ) {
      return REASONS.STACKED;
    }
    if (config.data.datasets.some((ds) => ds.stack !== undefined)) {
      return REASONS.NAMED_STACK_GROUPS;
    }
    if (hasMultipleValueAxes(config, model.orientation === ORIENTATION_HORIZONTAL)) {
      return REASONS.MULTIPLE_VALUE_AXES;
    }
    if (model.series.some((r) => !XYCHART_KINDS.includes(r.kind))) {
      return REASONS.UNSUPPORTED_SERIES_TYPE;
    }
    // Chart.js indexes each dataset on its own axis, so datasets that disagree are not one chart this text can describe.
    if (indexAxesOf(config, options).size > 1) return REASONS.INVALID_CONFIG;
    // Chart.js types a scale entry that has no type from the chart's own index axis, not from a dataset's own, so the text would describe the wrong kind of scale.
    if (hasMistypedScale(config, options, scales, model.orientation === ORIENTATION_HORIZONTAL ? "y" : "x")) return REASONS.INVALID_CONFIG;
    // Chart.js reads a list of names from options.scale before the data's own lists, so the names read here would not be the ones it draws.
    if (hasOptionsScaleLabels(options)) return REASONS.INVALID_CONFIG;
    // Chart.js shows only the categories between the index scale's min and max, and the shared builders would describe every one.
    if (hasCategoryWindow(scales[model.orientation === ORIENTATION_HORIZONTAL ? "y" : "x"])) return REASONS.INVALID_CONFIG;
    // With `parsing: false` Chart.js takes each plain number as an already parsed row with no x or y, and draws nothing for it.
    if (hasParsingOff(config)) return REASONS.INVALID_CONFIG;
    // Chart.js draws a series label that is a list on several lines of the legend, one per item, and the words would join them with a comma.
    if (config.data.datasets.some((dataset) => Array.isArray(dataset.label))) return REASONS.INVALID_CONFIG;
    // The words state the value axis's ends when the author set one, and a function or format on its tick labels can make the picture show others.
    if (model.valueAxis !== null && (model.valueAxis.min !== null || model.valueAxis.max !== null)) {
      if (rewritesTickLabels(scales[model.orientation === ORIENTATION_HORIZONTAL ? "x" : "y"])) return REASONS.INVALID_CONFIG;
    }
    // A series Chart.js draws with nothing a reader could see, or draws another series on top of, is described as if it were in the picture.
    if (config.data.datasets.some((dataset, index) => !seriesIsDrawn(config, index, model.series[index]))) return REASONS.INVALID_CONFIG;
    if (hasCoveredBars(config)) return REASONS.INVALID_CONFIG;
    return null;
  }

  /**
   * Does a scale rewrite its tick labels? A `ticks.callback` returns its own text for each tick, and `ticks.format` changes how the number is
   * written. Either is refused only beside a `min` or `max` the author set, because only then do the words state the axis's ends (owner ruling 2).
   * @param {Object|undefined} scale - The value axis's scale object, when it has one
   * @returns {boolean} True when the scale has a tick callback or format
   */
  function rewritesTickLabels(scale) {
    const { isOptionObject } = readCore();
    return isOptionObject(scale) && isOptionObject(scale.ticks) && (scale.ticks.callback !== undefined || scale.ticks.format !== undefined);
  }

  // ---------------------------------------------------------------------
  // Is each series in the picture? (owner rulings 1, 4 and 10)
  // ---------------------------------------------------------------------

  // Chart.js's own values where a config sets none (Chart.defaults in 4.5.1). The colours are its 10 per cent black, which is below the opacity
  // floor: a dataset reaches it only when the colours plugin is off or another dataset sets a colour and this one does not.
  const DEFAULT_COLOUR = "rgba(0,0,0,0.1)";
  const DEFAULTS = Object.freeze({
    bar: Object.freeze({ backgroundColor: DEFAULT_COLOUR, borderColor: DEFAULT_COLOUR, borderWidth: 0 }),
    line: Object.freeze({ borderColor: DEFAULT_COLOUR, borderWidth: 3 }),
    point: Object.freeze({ backgroundColor: DEFAULT_COLOUR, borderColor: DEFAULT_COLOUR, borderWidth: 1, radius: 3 }),
  });
  const DEFAULT_SHOW_LINE = true;
  const DEFAULT_BAR_PERCENTAGE = 0.9;
  const DEFAULT_CATEGORY_PERCENTAGE = 0.8;
  const BAR_THICKNESS_FLEX = "flex";

  /** Thrown inside a series reading when an option cannot be read from the config, so the chart is refused and nothing is guessed. */
  const CANNOT_READ = Object.freeze({ cannotRead: true });

  /**
   * One option of one dataset or of one of its elements, as a plain value, with Chart.js's own default where no place sets it.
   * @throws {Object} CANNOT_READ when the value comes from a function
   */
  function optionOf(config, datasetIndex, name, element, index, fallback) {
    const read = readCore().readPlainOption(config, datasetIndex, name, element, index);
    if (read.cannotRead) throw CANNOT_READ;
    return read.found ? read.value : fallback;
  }

  /**
   * The opacity of one element's colour.
   * @throws {Object} CANNOT_READ when the colour is one the reader does not read (owner ruling 1: refused, never trusted)
   */
  function alphaOf(config, datasetIndex, name, element, index) {
    const alpha = readCore().readColourAlpha(optionOf(config, datasetIndex, name, element, index, DEFAULTS[element][name]));
    if (alpha === null) throw CANNOT_READ;
    return alpha;
  }

  /**
   * Is a shape (a bar or a point) drawn where a reader can see it? It is when its fill is at or above the opacity floor, or when its border is
   * at least a pixel wide in a colour at or above that floor. The border's colour is read only when the fill does not settle it.
   */
  function shapeIsVisible(config, datasetIndex, element, index) {
    const { opacityIsBelowFloor, isPlainNumber, lineIsBelowFloor } = readCore();
    if (!opacityIsBelowFloor(alphaOf(config, datasetIndex, "backgroundColor", element, index))) return true;
    const width = optionOf(config, datasetIndex, "borderWidth", element, index, DEFAULTS[element].borderWidth);
    if (!isPlainNumber(width) || lineIsBelowFloor(width)) return false;
    return !opacityIsBelowFloor(alphaOf(config, datasetIndex, "borderColor", element, index));
  }

  /**
   * Does Chart.js give this bar dataset a width a reader can see? Refused: a `barThickness` or `maxBarThickness` below a pixel, and a
   * `barPercentage` or `categoryPercentage` that is not above zero (each measured in 4.5.1 as drawing no bar at 0). A value that is not a number
   * cannot be read, except the thickness "flex".
   */
  function barHasWidth(config, datasetIndex) {
    const { isPlainNumber, lineIsBelowFloor } = readCore();
    const thickness = optionOf(config, datasetIndex, "barThickness", undefined, datasetIndex, undefined);
    if (thickness !== undefined && thickness !== null && thickness !== BAR_THICKNESS_FLEX && (!isPlainNumber(thickness) || lineIsBelowFloor(thickness))) return false;
    const most = optionOf(config, datasetIndex, "maxBarThickness", undefined, datasetIndex, undefined);
    if (most !== undefined && most !== null && (!isPlainNumber(most) || lineIsBelowFloor(most))) return false;
    return ["barPercentage", "categoryPercentage"].every((name) => {
      const share = optionOf(config, datasetIndex, name, undefined, datasetIndex, 1);
      return isPlainNumber(share) && share > 0;
    });
  }

  /**
   * Is a line dataset's line drawn where a reader can see it? It needs two values to join, `showLine` on, a width of at least a pixel and a
   * colour at or above the opacity floor. A width over the limit is refused (it can cover the other series).
   * @throws {Object} CANNOT_READ for a width over the limit or a colour that cannot be read
   */
  function lineIsVisible(config, datasetIndex, valueCount) {
    const { isPlainNumber, lineIsBelowFloor, lineIsOverLimit, opacityIsBelowFloor } = readCore();
    if (!optionOf(config, datasetIndex, "showLine", undefined, datasetIndex, DEFAULT_SHOW_LINE)) return false;
    const width = optionOf(config, datasetIndex, "borderWidth", "line", datasetIndex, DEFAULTS.line.borderWidth);
    if (isPlainNumber(width) && lineIsOverLimit(width)) throw CANNOT_READ;
    if (valueCount < 2 || !isPlainNumber(width) || lineIsBelowFloor(width)) return false;
    return !opacityIsBelowFloor(alphaOf(config, datasetIndex, "borderColor", "line", datasetIndex));
  }

  /**
   * Is one point of a line dataset drawn where a reader can see it? It needs a radius of at least a pixel, a `pointStyle` that is not false
   * (Chart.js draws no point for false), and a visible fill or border. A radius over the limit is refused.
   * @throws {Object} CANNOT_READ for a radius over the limit or a colour that cannot be read
   */
  function pointIsVisible(config, datasetIndex, index) {
    const { isPlainNumber, pointIsBelowFloor, pointIsOverLimit } = readCore();
    const radius = optionOf(config, datasetIndex, "radius", "point", index, DEFAULTS.point.radius);
    if (isPlainNumber(radius) && pointIsOverLimit(radius)) throw CANNOT_READ;
    if (!isPlainNumber(radius) || pointIsBelowFloor(radius)) return false;
    if (optionOf(config, datasetIndex, "pointStyle", "point", index, undefined) === false) return false;
    return shapeIsVisible(config, datasetIndex, "point", index);
  }

  /**
   * Does Chart.js 4.5.1 draw this series where a reader can see it (owner rulings 1 and 4)? A bar series is drawn when it has a width and every
   * bar has a visible fill or border. A line series is drawn when its line is visible, or when every one of its points is. Every option is read
   * through readOption, so it comes from the place Chart.js takes it, and a colour comes from the colours plugin's palette where the plugin
   * writes one. A value from a function, and a colour the reader does not read, refuse the chart: nothing is guessed.
   * @param {Object} config - A Chart.js config
   * @param {number} datasetIndex - The dataset's index
   * @param {Object} series - The model's series for that dataset
   * @returns {boolean} True when the series is in the picture
   */
  function seriesIsDrawn(config, datasetIndex, series) {
    const items = series.values.map((_, index) => index);
    try {
      if (series.kind === "bar") return barHasWidth(config, datasetIndex) && items.every((index) => shapeIsVisible(config, datasetIndex, "bar", index));
      // Every point's radius is read even when the line is drawn, because a radius over the limit is refused either way.
      const points = items.map((index) => pointIsVisible(config, datasetIndex, index));
      return lineIsVisible(config, datasetIndex, items.length) || points.every(Boolean);
    } catch (problem) {
      if (problem === CANNOT_READ) return false;
      throw problem;
    }
  }

  /**
   * Where Chart.js 4.5.1 puts one bar dataset's bars across a category, as a centre and a width, in pixels when `barThickness` is a number and
   * otherwise in shares of the category's width. A grouped dataset takes one of the slots the grouped datasets share; a dataset whose `grouped`
   * is falsy is centred on the category at its own width. Null when the place cannot be read (a thickness of "flex", a `maxBarThickness`).
   */
  function barPlace(config, datasetIndex, groupedIndexes) {
    const { isPlainNumber } = readCore();
    const thickness = optionOf(config, datasetIndex, "barThickness", undefined, datasetIndex, undefined);
    const most = optionOf(config, datasetIndex, "maxBarThickness", undefined, datasetIndex, undefined);
    if ((thickness !== undefined && thickness !== null && !isPlainNumber(thickness)) || (most !== undefined && most !== null)) return null;
    const inPixels = isPlainNumber(thickness);
    const category = optionOf(config, datasetIndex, "categoryPercentage", undefined, datasetIndex, DEFAULT_CATEGORY_PERCENTAGE);
    const bar = optionOf(config, datasetIndex, "barPercentage", undefined, datasetIndex, DEFAULT_BAR_PERCENTAGE);
    const slot = groupedIndexes.indexOf(datasetIndex);
    if (slot === -1) return { inPixels, centre: 0, width: inPixels ? thickness : category * bar };
    const slots = groupedIndexes.length;
    const span = inPixels ? thickness * slots : category;
    const chunk = span / slots;
    return { inPixels, centre: -span / 2 + chunk * (slot + 0.5), width: inPixels ? chunk : chunk * bar };
  }

  /**
   * Is a bar series drawn completely behind another (owner ruling 4)? With `grouped: false` Chart.js centres a dataset's bars on the category,
   * so they sit on top of the others'. It draws the datasets from the last to the first (a lower `order` is drawn later), so the first is on
   * top. A series is refused when one drawn on top of it reaches at least as far to each side: it is then as wide or wider, and the one
   * behind shows only where its bars are taller. Two series that cannot be compared (one in pixels and one in shares, or a width that cannot
   * be read) are refused when either is not grouped.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when a bar series sits behind another that is at least as wide
   */
  function hasCoveredBars(config) {
    const { KIND_BY_TYPE } = readCore();
    const datasets = config.data.datasets;
    const bars = datasets.map((dataset, index) => index).filter((index) => KIND_BY_TYPE[datasets[index].type || config.type] === "bar");
    if (bars.length < 2) return false;
    try {
      const grouped = bars.filter((index) => optionOf(config, index, "grouped", undefined, index, true));
      if (grouped.length === bars.length) return false;
      const places = new Map(bars.map((index) => [index, barPlace(config, index, grouped)]));
      // Chart.js sorts by `order` (not set is 0) and then by index, and draws from the end of that list, so the first in it is on top.
      const drawOrder = bars.slice().sort((a, b) => (datasets[a].order || 0) - (datasets[b].order || 0) || a - b);
      return drawOrder.some((top, position) =>
        drawOrder.slice(position + 1).some((behind) => {
          if (grouped.includes(top) && grouped.includes(behind)) return false;
          const front = places.get(top);
          const back = places.get(behind);
          if (front === null || back === null || front.inPixels !== back.inPixels) return true;
          return front.centre - front.width / 2 <= back.centre - back.width / 2 && front.centre + front.width / 2 >= back.centre + back.width / 2;
        }),
      );
    } catch (problem) {
      if (problem === CANNOT_READ) return true;
      throw problem;
    }
  }

  // ---------------------------------------------------------------------
  // Composition
  // ---------------------------------------------------------------------

  /**
   * Does Chart.js draw the series name? It does, in its legend, by default. The xychart builder needs to know, because it names the series in
   * place of an untitled y-axis only when the picture does. The legend is read in chartjs-read.js (readLegend), which answers true only for a
   * legend that Chart.js 4.5.1 was measured to draw with the series name where a reader can see it.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when the legend is drawn with the series name in it
   */
  function legendIsDrawn(config) {
    return readCore().readLegend(config).drawsName;
  }

  /**
   * Does Chart.js take a bar or line dataset's rows as already parsed? It reads `parsing` from the dataset, the dataset's own
   * `datasets.<type>`, `options.datasets.<type>` and `options`, and the first that is not undefined wins (readOption). When that is `false`, a
   * plain number has no x and no y, and Chart.js 4.5.1 draws no bar and no line (measured: dataset ink 0), so the words would describe values
   * that are not drawn. A function is called by Chart.js and cannot be read here, so it is refused too.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when any dataset's rows are, or may be, taken as already parsed
   */
  function hasParsingOff(config) {
    const { readOption } = readCore();
    return config.data.datasets.some((dataset, index) => {
      const parsing = readOption(config, index, "parsing").value;
      return parsing === false || typeof parsing === "function";
    });
  }

  /**
   * The xychart describer's three tiers for a normalised xychart shape:
   * buildXychartModel rendered under PROFILES.lines.
   * @param {Object} chart - the xychart shape
   * @param {Object} [options] - `{ drawsSeriesName: boolean }`, passed to the
   *   shared builders. It is on when omitted
   * @returns {{short: string, shortHTML: string, detailed: string}}
   */
  function composeXychart(chart, options) {
    const model = chartsCore().buildXychartModel(chart, options);
    const rendered = renderCore().renderHtml(model, renderCore().PROFILES.lines);
    // The plain short is the runs joined into text. It is never escaped,
    // because it is not HTML.
    return {
      short: modelCore().flatten(model.short),
      shortHTML: rendered.shortHTML,
      detailed: rendered.detailed,
    };
  }

  logDebug("Chart.js bar and line adapter initialised");

  const api = {
    classify,
    legendIsDrawn,
    composeXychart,
    setLogLevel: function (level) {
      if (typeof level === "number" && level >= 0 && level <= 3) {
        currentLogLevel = level;
        logInfo(`Logging level changed to ${level}`);
      } else {
        logWarn("Invalid log level", level);
      }
    },
  };

  root.ChartDescribeChartJsCartesian = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
