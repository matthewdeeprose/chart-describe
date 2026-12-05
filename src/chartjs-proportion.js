/**
 * The pie rules and describer for the Chart.js adapter.
 *
 * This file holds what only a pie chart needs: the rules that refuse a ring
 * (a doughnut), a part circle and the other pies the shared builder cannot
 * describe, and composePie, which builds the pie describer's three tiers
 * under PIE_PROFILE. The class names in PIE_PROFILE are part of the output, so
 * change them only on purpose.
 *
 * It reads window.ChartDescribeChartJsRead, ChartDescribeCharts,
 * ChartDescribeModel and ChartDescribeRender when a function runs, never when
 * the file loads. In Node
 * each one falls back to require. The front door, chartjs.js, calls classify
 * and composePie from here.
 *
 * The file exports itself as window.ChartDescribeChartJsProportion. In Node it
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
      console.error(`[Chart Describe ChartJs Proportion] ERROR: ${message}`, ...args);
    }
  }

  function logWarn(message, ...args) {
    if (shouldLog(LOG_LEVELS.WARN)) {
      console.warn(`[Chart Describe ChartJs Proportion] WARN: ${message}`, ...args);
    }
  }

  function logInfo(message, ...args) {
    if (shouldLog(LOG_LEVELS.INFO)) {
      console.log(`[Chart Describe ChartJs Proportion] INFO: ${message}`, ...args);
    }
  }

  function logDebug(message, ...args) {
    if (shouldLog(LOG_LEVELS.DEBUG)) {
      console.log(`[Chart Describe ChartJs Proportion] DEBUG: ${message}`, ...args);
    }
  }

  // ---------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------

  const TYPE_PIE = "pie";

  // ---------------------------------------------------------------------
  // The shared builders, resolved AT CALL TIME and never cached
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

  /** A dataset with no `type` takes the chart's own type, so only an explicit other type fails. */
  const isPieDataset = (ds) => ds.type === undefined || ds.type === TYPE_PIE;

  /** The sweep, in degrees, of a whole pie. Chart.js draws this when `circumference` is not set. */
  const FULL_CIRCLE_DEGREES = 360;

  /**
   * Does Chart.js draw less (or more) than a whole circle? A dataset's own
   * `circumference` beats the chart's `options.circumference`. A value that is
   * not set, or is exactly 360, is a whole pie; anything else (a half-circle
   * gauge, a number the text cannot trust) is not, so the shares of a whole
   * pie would mislead.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when the picture is not a whole circle
   */
  function drawsPartialCircle(config) {
    // Read from the place Chart.js takes it: the dataset, its own `datasets.<type>`, `options.datasets.<type>`, then `options`.
    const value = readCore().readOption(config, 0, "circumference").value;
    if (value === undefined || value === null) return false;
    return value !== FULL_CIRCLE_DEGREES;
  }

  /**
   * Does Chart.js draw a ring, not a whole pie, because `cutout` is set? A
   * dataset's own `cutout` beats the chart's `options.cutout`. Not set, or
   * zero in any spelling (`0`, `"0"`, `"0%"`), is a whole pie; anything else,
   * or a value that is not a number, is a ring, which is a doughnut.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when the picture is a ring
   */
  function drawsRing(config) {
    // Read from the place Chart.js takes it: the dataset, its own `datasets.<type>`, `options.datasets.<type>`, then `options`.
    const value = readCore().readOption(config, 0, "cutout").value;
    if (value === undefined || value === null) return false;
    const size = typeof value === "number" ? value : Number.parseFloat(value);
    return size !== 0;
  }

  /**
   * The rules that only a pie meets, in the order the front door has always applied them. This runs after the checks every family
   * shares (chartjs.js classify), so a config that gets here has a title, series, labels and finite values.
   * @param {Object} model - from toModel(config)
   * @param {Object} config - the same Chart.js config
   * @param {Object} REASONS - the front door's frozen reasons
   * @returns {string|null} The refusal reason, or null when the family has no objection
   */
  function classify(model, config, REASONS) {
    if (model.series.length > 1) return REASONS.MULTI_DATASET_PIE;
    if (model.series[0].values.length !== model.domainAxis.labels.length) {
      return REASONS.PIE_LENGTH_MISMATCH;
    }
    // A pie with `cutout` set is a ring, the picture of a doughnut.
    if (drawsRing(config)) return REASONS.UNSUPPORTED_TYPE_DOUGHNUT;
    // Finite values can still sum past the largest number, and every share
    // of an infinite total reads as zero.
    if (!Number.isFinite(model.series[0].values.reduce((sum, v) => sum + v, 0))) {
      return REASONS.NON_FINITE_TOTAL;
    }
    // A dataset `type` overrides the chart type, so the dataset must be a
    // pie too, or the picture is not the pie the text would name.
    if (!isPieDataset(config.data.datasets[0])) {
      return REASONS.UNSUPPORTED_SERIES_TYPE;
    }
    // A half-circle or other arc is a gauge, not a whole pie.
    if (drawsPartialCircle(config)) return REASONS.PARTIAL_CIRCLE;
    // Chart.js draws nothing for a pie whose values are all zero (measured in 4.5.1), and the words would give each a share (owner ruling 6).
    // A pie with no values at all is the empty pie it always was, and is not refused here.
    const values = model.series[0].values;
    if (values.length > 0 && values.every((value) => value === 0)) return REASONS.INVALID_CONFIG;
    // A segment drawn with nothing a reader could see, or segments that cannot be told apart, are described as if they were in the picture.
    if (!segmentsAreDrawn(config, model.series[0].values.length)) return REASONS.INVALID_CONFIG;
    return null;
  }

  // Chart.js's own values for a pie's segments where a config sets none (Chart.defaults.elements.arc in 4.5.1): 10 per cent black, with a
  // white border two pixels wide.
  const ARC_DEFAULTS = Object.freeze({ backgroundColor: "rgba(0,0,0,0.1)", borderColor: "#fff", borderWidth: 2 });

  /**
   * Does Chart.js 4.5.1 draw every segment where a reader can see it and tell it from the next (owner rulings 1 and 7)? Each option is read
   * through readOption, so it comes from the place Chart.js takes it, and a fill comes from the colours plugin's palette where the plugin
   * writes one. Refused:
   * - a segment whose fill is below the opacity floor and whose border is narrower than a pixel or below that floor too (ruling 1);
   * - two or more segments that all have one fill, with every border narrower than a pixel or written as that same colour (ruling 7, the
   *   narrow case: the pie is one flat disc);
   * - a value from a function, and a colour the reader does not read: nothing is guessed.
   * @param {Object} config - A Chart.js config
   * @param {number} count - How many segments the pie has
   * @returns {boolean} True when every segment is in the picture
   */
  function segmentsAreDrawn(config, count) {
    const { readPlainOption, readColourAlpha, opacityIsBelowFloor, lineIsBelowFloor, isPlainNumber, sameColourText } = readCore();
    const read = (name, index) => {
      const option = readPlainOption(config, 0, name, "arc", index);
      return option.cannotRead ? null : { value: option.found ? option.value : ARC_DEFAULTS[name] };
    };
    const segments = [];
    for (let index = 0; index < count; index += 1) {
      const fill = read("backgroundColor", index);
      const width = read("borderWidth", index);
      const border = read("borderColor", index);
      if (fill === null || width === null || border === null) return false;
      const fillAlpha = readColourAlpha(fill.value);
      if (fillAlpha === null) return false;
      const hasBorder = isPlainNumber(width.value) && !lineIsBelowFloor(width.value);
      if (opacityIsBelowFloor(fillAlpha)) {
        const borderAlpha = hasBorder ? readColourAlpha(border.value) : 0;
        if (borderAlpha === null || opacityIsBelowFloor(borderAlpha)) return false;
      }
      segments.push({ fill: fill.value, parted: hasBorder && !sameColourText(border.value, fill.value) });
    }
    const oneFill = segments.length > 1 && segments.every((segment) => sameColourText(segment.fill, segments[0].fill));
    return !(oneFill && segments.every((segment) => !segment.parted));
  }

  // ---------------------------------------------------------------------
  // Composition
  // ---------------------------------------------------------------------

  // The pie presentation: the section roles, the term classes and the profile
  // that gives the pie HTML its class names. The class names are part of the
  // output, so change them only on purpose.
  const PIE_ROLES = Object.freeze({
    CONSTRUCTION: "construction",
    INSIGHTS: "insights",
    DATA: "data",
    PATTERNS: "patterns",
    CATEGORIES: "categories",
    PRIMARY: "primary",
    TOTAL: "total",
    LARGEST: "largest",
    SMALLEST: "smallest",
  });

  const PIE_TERM_CLASS = Object.freeze({
    label: "diagram-segment",
    percentage: "diagram-percentage",
    proportion: "diagram-proportion",
    value: "diagram-value",
    count: "diagram-count",
    title: "diagram-title",
  });

  const PIE_PROFILE = Object.freeze({
    name: "sections",
    layout: "sections",
    sectionClass: (role) => `mermaid-section chart-${role}`,
    headingClass: "mermaid-details-heading",
    sectionLayout: Object.freeze({
      default: Object.freeze({ indent: 10, afterHeading: true }),
      [PIE_ROLES.INSIGHTS]: Object.freeze({ indent: 10, afterHeading: false }),
      [PIE_ROLES.PATTERNS]: Object.freeze({ indent: 6, afterHeading: true }),
    }),
    listClass: Object.freeze({
      [PIE_ROLES.CATEGORIES]: "diagram-segment-list",
      [PIE_ROLES.INSIGHTS]: "diagram-insights-list",
      [PIE_ROLES.DATA]: "diagram-data-list",
    }),
    itemClass: Object.freeze({
      [PIE_ROLES.PRIMARY]: "diagram-insight diagram-insight-primary",
      [PIE_ROLES.TOTAL]: "diagram-insight diagram-insight-total",
      [PIE_ROLES.LARGEST]: "diagram-insight diagram-insight-largest",
      [PIE_ROLES.SMALLEST]: "diagram-insight diagram-insight-smallest",
      [PIE_ROLES.DATA]: "diagram-data-item",
    }),
    termClass: (role) => PIE_TERM_CLASS[role],
  });

  /**
   * The pie describer's three tiers: buildPieModel rendered under PIE_PROFILE.
   * @param {string} title - "" when there is none
   * @param {Array<{name: string, value: number}>} segments
   * @returns {{short: string, shortHTML: string, detailed: string}}
   */
  function composePie(title, segments) {
    const model = chartsCore().buildPieModel(title, segments);
    const rendered = renderCore().renderHtml(model, PIE_PROFILE);
    // The plain short is the runs joined into text. It is never escaped,
    // because it is not HTML.
    return {
      short: modelCore().flatten(model.short),
      shortHTML: rendered.shortHTML,
      detailed: rendered.detailed,
    };
  }

  logDebug("Chart.js pie adapter initialised");

  const api = {
    classify,
    composePie,
    setLogLevel: function (level) {
      if (typeof level === "number" && level >= 0 && level <= 3) {
        currentLogLevel = level;
        logInfo(`Logging level changed to ${level}`);
      } else {
        logWarn("Invalid log level", level);
      }
    },
  };

  root.ChartDescribeChartJsProportion = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
