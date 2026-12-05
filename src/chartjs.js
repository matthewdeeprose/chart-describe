/**
 * Chart.js adapter for the shared chart describer: the front door.
 *
 * This file turns a Chart.js chart config into three forms of description:
 * short, shortHTML and detailed. The adapter works in two steps. First it
 * reads the config into a ChartModel (version 0), a neutral description of the
 * chart that holds nothing specific to Chart.js. Then it hands the chart's
 * facts to the shared builders in charts.js.
 *
 * Where the shared builders have no wording for a chart's shape, describe()
 * says so with { supported: false, reason }. The caller can then describe the
 * chart another way.
 *
 * Version 0.1 supports bar and line charts (including mixed bar and line, and
 * horizontal bars) that use data.labels, and pie charts. Every other chart
 * returns one of the REASONS values.
 *
 * The adapter is four files. This one holds the public names, the model
 * reading (toModel), the checks every chart family shares (classify) and
 * describe(). chartjs-read.js reads the config, chartjs-cartesian.js holds the
 * bar and line rules and composeXychart, and chartjs-proportion.js holds the
 * pie rules and composePie.
 *
 * This file exports REASONS, toModel, classify, describe, composeXychart,
 * composePie and more. It exports itself as window.ChartDescribeChartJs.
 *
 * It reads window.ChartDescribeChartJsRead, ChartDescribeChartJsCartesian and
 * ChartDescribeChartJsProportion when a function runs, never when the file
 * loads. In Node each one falls back to require("./chartjs-read.js"),
 * "./chartjs-cartesian.js" or "./chartjs-proportion.js" when the global is
 * missing.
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
      console.error(`[Chart Describe ChartJs] ERROR: ${message}`, ...args);
    }
  }

  function logWarn(message, ...args) {
    if (shouldLog(LOG_LEVELS.WARN)) {
      console.warn(`[Chart Describe ChartJs] WARN: ${message}`, ...args);
    }
  }

  function logInfo(message, ...args) {
    if (shouldLog(LOG_LEVELS.INFO)) {
      console.log(`[Chart Describe ChartJs] INFO: ${message}`, ...args);
    }
  }

  function logDebug(message, ...args) {
    if (shouldLog(LOG_LEVELS.DEBUG)) {
      console.log(`[Chart Describe ChartJs] DEBUG: ${message}`, ...args);
    }
  }

  // ---------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------

  /** Why a chart is not described by the shared core. A frozen enum. */
  const REASONS = Object.freeze({
    NO_CONFIG: "no-config",
    NO_DATA: "no-data",
    UNSUPPORTED_TYPE_DOUGHNUT: "unsupported-type-doughnut",
    UNSUPPORTED_TYPE_POLAR_AREA: "unsupported-type-polarArea",
    UNSUPPORTED_TYPE_SCATTER: "unsupported-type-scatter",
    UNSUPPORTED_TYPE_BUBBLE: "unsupported-type-bubble",
    UNSUPPORTED_TYPE_RADAR: "unsupported-type-radar",
    UNSUPPORTED_TYPE_OTHER: "unsupported-type",
    UNSUPPORTED_SERIES_TYPE: "unsupported-series-type",
    MULTI_LINE_TITLE: "multi-line-title",
    HIDDEN_SERIES: "hidden-series",
    STACKED: "stacked",
    MULTIPLE_VALUE_AXES: "multiple-value-axes",
    NAMED_STACK_GROUPS: "named-stack-groups",
    TIME_SCALE: "time-scale",
    POINT_DATA: "point-data",
    RANGE_DATA: "range-data",
    OBJECT_DATA: "object-data",
    MISSING_LABELS: "missing-labels",
    NON_STRING_LABEL: "non-string-label",
    NULL_VALUES: "null-values",
    NON_NUMERIC_VALUES: "non-numeric-values",
    MULTI_DATASET_PIE: "multi-dataset-pie",
    PIE_LENGTH_MISMATCH: "pie-length-mismatch",
    PARTIAL_CIRCLE: "partial-circle",
    NON_FINITE_TOTAL: "non-finite-total",
    INVALID_CONFIG: "invalid-config",
    BUILDER_ERROR: "builder-error",
  });

  // The words the shared builders' overflow refusals share ("... add up to more than a number can hold.").
  const OVERFLOW_MESSAGE = /add up to more than a number can hold/;

  const UNSUPPORTED_BY_TYPE = Object.freeze({
    doughnut: REASONS.UNSUPPORTED_TYPE_DOUGHNUT,
    polarArea: REASONS.UNSUPPORTED_TYPE_POLAR_AREA,
    scatter: REASONS.UNSUPPORTED_TYPE_SCATTER,
    bubble: REASONS.UNSUPPORTED_TYPE_BUBBLE,
    radar: REASONS.UNSUPPORTED_TYPE_RADAR,
  });

  const FAMILY_BY_TYPE = Object.freeze({
    bar: "cartesian",
    line: "cartesian",
    scatter: "cartesian",
    bubble: "cartesian",
    pie: "proportion",
    doughnut: "proportion",
    polarArea: "proportion",
    radar: "radial",
  });

  const AXIS_KIND_BAND = "band";
  const AXIS_KIND_TIME = "time";
  const AXIS_KIND_RANGE = "range";
  const ORIENTATION_HORIZONTAL = "horizontal";
  const ORIENTATION_VERTICAL = "vertical";

  /**
   * The default axis titles that the host chart builder (a tool called Graph
   * Builder) writes, and the column-type markers that it sets on each dataset
   * in advanced mode. A placeholder is not an author title.
   */
  const GB_DECLARED = Object.freeze({
    PLACEHOLDER_VALUE_TITLE: "Y Axis",
    PLACEHOLDER_DOMAIN_TITLE: "X Axis",
    TYPE_CURRENCY: "currency",
    TYPE_PERCENTAGE: "percentage",
    PERCENT_SUFFIX: "%",
  });

  // ---------------------------------------------------------------------
  // The adapter's other files, resolved AT CALL TIME and never cached
  // ---------------------------------------------------------------------

  /**
   * ChartDescribeChartJsRead: from the global when present, otherwise (Node only)
   * from ./chartjs-read.js. Throws if neither exists, so describe() reports a
   * builder-error instead of returning wrong text.
   * @returns {Object} ChartDescribeChartJsRead
   */
  function readCore() {
    if (root.ChartDescribeChartJsRead) return root.ChartDescribeChartJsRead;
    if (typeof require === "function") return require("./chartjs-read.js");
    throw new Error("ChartDescribeChartJsRead is not loaded");
  }

  /**
   * ChartDescribeChartJsCartesian: the global, otherwise (Node only) require.
   * @returns {Object} ChartDescribeChartJsCartesian
   */
  function cartesianCore() {
    if (root.ChartDescribeChartJsCartesian) return root.ChartDescribeChartJsCartesian;
    if (typeof require === "function") return require("./chartjs-cartesian.js");
    throw new Error("ChartDescribeChartJsCartesian is not loaded");
  }

  /**
   * ChartDescribeChartJsProportion: the global, otherwise (Node only) require.
   * @returns {Object} ChartDescribeChartJsProportion
   */
  function proportionCore() {
    if (root.ChartDescribeChartJsProportion) return root.ChartDescribeChartJsProportion;
    if (typeof require === "function") return require("./chartjs-proportion.js");
    throw new Error("ChartDescribeChartJsProportion is not loaded");
  }

  // ---------------------------------------------------------------------
  // Config -> ChartModel v0
  // ---------------------------------------------------------------------

  /** In a ChartModel, an empty string from the author means "nothing given". */
  const orNull = (s) => (s === "" || s === undefined || s === null ? null : s);

  const emptyPresentation = () => ({
    legend: null,
    gridDivisions: null,
    gridShape: null,
  });

  // An axis title is used only when Chart.js draws it where a reader can see it (chartjs-read.js readAxisTitle).
  // An exact match on the host's placeholder is treated as no title (case-sensitive).
  const axisTitle = (scale, placeholder) => {
    const text = readCore().readAxisTitle(scale).text;
    return text !== undefined && text !== placeholder ? text : null;
  };

  /**
   * valueAxis.format from what the person DECLARED, never from a title, label
   * or callback. Every visible series must be currency with one shared
   * symbol, or every one a percentage; anything else (basic mode, numbers,
   * mixed types, mixed symbols) is null.
   * @param {Array<Object>} datasets - `config.data.datasets`
   * @param {Array<Object>} series - The model's series, one per dataset, whose `shown` was read once from `hidden`
   */
  function declaredFormat(datasets, series) {
    const visible = datasets.filter((ds, i) => series[i].shown);
    if (visible.length === 0) return null;

    if (visible.every((ds) => ds._columnType === GB_DECLARED.TYPE_PERCENTAGE)) {
      return {
        prefix: null,
        suffix: GB_DECLARED.PERCENT_SUFFIX,
        locale: null,
        intlOptions: null,
      };
    }

    const symbol = visible[0]._columnSymbol;
    const sameCurrency =
      typeof symbol === "string" &&
      symbol !== "" &&
      visible.every(
        (ds) =>
          ds._columnType === GB_DECLARED.TYPE_CURRENCY &&
          ds._columnSymbol === symbol,
      );
    return sameCurrency
      ? { prefix: symbol, suffix: null, locale: null, intlOptions: null }
      : null;
  }

  const authorBound = (scale, key) =>
    scale && typeof scale[key] === "number" ? scale[key] : null;

  /**
   * Read a Chart.js config into a ChartModel. Two rules matter here.
   * valueAxis.min and valueAxis.max hold ONLY numeric bounds that the author
   * set (scales.<value>.min and .max, never suggestedMin or beginAtZero). And
   * a value axis exists when it has a title or an author bound.
   * @param {Object} config - A Chart.js config
   * @returns {Object} A ChartModel v0
   */
  function toModel(config) {
    const { readScales, indexAxesOf, categoryNames, dataList, readLabels, readOption, readTitleBlock, KIND_BY_TYPE } = readCore();
    const family = FAMILY_BY_TYPE[config.type];
    const options = config.options || {};
    const scales = readScales(options);
    const axes = family === "cartesian" ? indexAxesOf(config, options) : new Set();
    const horizontal = axes.size === 1 && axes.has("y");
    const domainScale = scales[horizontal ? "y" : "x"];
    const valueScale = scales[horizontal ? "x" : "y"];
    const data = config.data || {};
    const labels = categoryNames(config.type, data, domainScale, horizontal);
    const datasets = data.datasets || [];

    const series = datasets.map((ds, datasetIndex) => {
      const rows = dataList(ds) ?? [];
      const first = rows.find((d) => d !== null);
      const isPoints = first !== undefined && typeof first === "object";
      return {
        key: null,
        name: orNull(ds.label),
        kind: KIND_BY_TYPE[ds.type || config.type] || null,
        // Chart.js hides a dataset whose own `hidden` is truthy (isDatasetVisible reads `!dataset.hidden`), so `1` or "yes" hides it as
        // `true` does: measured in 4.5.1, 0 pixels differ. It is read once here, and everything after uses `shown`.
        shown: !readOption(config, datasetIndex, "hidden").value,
        // Array.from visits holes (`[1,,3]`), where map skips them, so a hole
        // reads as the null that an explicit `undefined` already reads as.
        values: isPoints
          ? null
          : Array.from(rows, (d) => (d === undefined ? null : d)),
        points: isPoints
          ? rows.filter((p) => p !== null && p !== undefined).map((p) => ({
              x: p.x,
              y: p.y === undefined ? null : p.y,
              r: p.r === undefined ? null : p.r,
            }))
          : null,
      };
    });
    const anyPoints = series.some((r) => r.points !== null);
    const timeScale = !!(domainScale && domainScale.type === "time");

    const domainAxis =
      labels !== undefined || anyPoints
        ? {
            kind: timeScale
              ? AXIS_KIND_TIME
              : labels !== undefined
                ? AXIS_KIND_BAND
                : AXIS_KIND_RANGE,
            title: axisTitle(domainScale, GB_DECLARED.PLACEHOLDER_DOMAIN_TITLE),
            labels: labels !== undefined ? readLabels(labels) : null,
            keys: null,
            min: null,
            max: null,
          }
        : null;

    const valueTitle = axisTitle(valueScale, GB_DECLARED.PLACEHOLDER_VALUE_TITLE);
    const min = authorBound(valueScale, "min");
    const max = authorBound(valueScale, "max");
    // The proportion family has no value axis, so a pie never carries a format.
    const format = family !== "proportion" ? declaredFormat(datasets, series) : null;
    const hasValueAxis =
      family !== "proportion" &&
      (valueTitle !== null || min !== null || max !== null || format !== null);
    // Chart.js draws a title only when `display` is truthy (its default is false),
    // so a title with no `display` key is not in the picture. Nor is one drawn too
    // small or too faint to see (chartjs-read.js readTitleBlock).
    const titleText = readTitleBlock(options, "title").text;

    return {
      modelVersion: 0,
      family,
      title: Array.isArray(titleText) ? titleText : orNull(titleText),
      accessibleTitle: null,
      accessibleDescription: null,
      orientation:
        family === "cartesian"
          ? horizontal
            ? ORIENTATION_HORIZONTAL
            : ORIENTATION_VERTICAL
          : null,
      stacked:
        family === "cartesian" && !!(valueScale && valueScale.stacked),
      domainAxis,
      valueAxis: hasValueAxis
        ? {
            title: valueTitle,
            min,
            max,
            scaleMax: null,
            scaleMaxSource: null,
            format, // Declared by the person only, never guessed
          }
        : null,
      series,
      presentation: emptyPresentation(),
    };
  }

  // ---------------------------------------------------------------------
  // Model -> the shapes the shared builders read
  // ---------------------------------------------------------------------

  /** ChartModel -> the normalised xychart shape that the xychart builder reads. */
  function toXychartShape(model) {
    const d = model.domainAxis;
    return {
      type: "xychart",
      title: model.title ?? "",
      accTitle: model.accessibleTitle ?? "",
      accDescr: model.accessibleDescription ?? "",
      orientation: model.orientation,
      xAxis: { kind: AXIS_KIND_BAND, title: d.title, categories: d.labels },
      yAxis:
        model.valueAxis === null
          ? null
          : {
              title: model.valueAxis.title,
              min: model.valueAxis.min,
              max: model.valueAxis.max,
            },
      series: model.series.map((r) => ({
        kind: r.kind,
        name: r.name ?? "",
        values: r.values,
      })),
    };
  }

  /** ChartModel -> the list of { name, value } segments that the pie builder reads. */
  const toPieSegmentsShape = (model) =>
    model.domainAxis.labels.map((label, i) => ({
      name: label,
      value: model.series[0].values[i],
    }));

  // ---------------------------------------------------------------------
  // Classification
  // ---------------------------------------------------------------------

  const unsupported = (reason) => ({ supported: false, reason });
  const SUPPORTED = Object.freeze({ supported: true });
  const isFiniteNumber = (v) => typeof v === "number" && Number.isFinite(v);

  /** `config.options` when it is an object Chart.js reads options from, otherwise an empty object. */
  const optionsOf = (config) => (config.options !== null && typeof config.options === "object" ? config.options : {});

  // The elements Chart.js's colours plugin reads on every chart, whatever its type.
  const ELEMENT_NAMES = Object.freeze(["bar", "line", "point", "arc"]);
  // The parts of a scale that Chart.js reads a property of without testing that the part is there.
  const SCALE_PARTS = Object.freeze(["title", "ticks", "grid", "border"]);

  /**
   * Does Chart.js 4.5.1 throw while it builds this chart, because an option it reads a property of is null (or, for the legend, a list)?
   * Measured on bar, line and pie, and the same on each: `options.plugins` null; `options.layout` null; `options.elements.bar`, `.line`,
   * `.point` or `.arc` null; `options.plugins.legend` a list; the legend's `labels` or `title` null while the legend is drawn; and a scale's
   * `title`, `ticks`, `grid` or `border` null. Nothing is drawn, so nothing can be described.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when Chart.js would throw
   */
  function drawingThrows(config) {
    const { readScales, isOptionObject } = readCore();
    const options = optionsOf(config);
    if (options.plugins === null || options.layout === null) return true;
    if (isOptionObject(options.elements) && ELEMENT_NAMES.some((name) => options.elements[name] === null)) return true;
    const legend = isOptionObject(options.plugins) ? options.plugins.legend : undefined;
    if (Array.isArray(legend)) return true;
    if (isOptionObject(legend) && (legend.display === undefined || legend.display) && (legend.labels === null || legend.title === null)) return true;
    return Object.values(readScales(options)).some((scale) => SCALE_PARTS.some((part) => scale[part] === null));
  }

  /**
   * Is a delay or duration one the words can stand beside? Not set is Chart.js's own (a second at most). A number up to the limit is. A longer
   * one leaves the chart empty or part drawn for as long, and one that is not a number (a function, a string) cannot be read.
   */
  const timingIsRefused = (value) => {
    const { isPlainNumber, animationIsOverLimit } = readCore();
    return value !== undefined && (!isPlainNumber(value) || animationIsOverLimit(value));
  };

  /**
   * Does this object set a looping animation? A truthy `loop` on its `animation`, or on any entry of its `animations`, is one: Chart.js
   * restarts the animation each time it ends, so the chart never settles (measured, CD-117t). Which entry loops depends on what moves, so
   * every entry is tested, including `x` and `colors`, which settled on a static draw.
   * @param {*} holder - A place Chart.js reads animation options from
   * @returns {boolean} True when a truthy `loop` is set
   */
  function loopIsSet(holder) {
    const { isOptionObject } = readCore();
    if (!isOptionObject(holder)) return false;
    if (isOptionObject(holder.animation) && holder.animation.loop) return true;
    return isOptionObject(holder.animations) && Object.values(holder.animations).some((entry) => isOptionObject(entry) && entry.loop);
  }

  /**
   * Does the chart's animation leave a picture the words do not describe? Chart.js reads `animation` and `animations` from the dataset, the
   * dataset's own `datasets.<type>`, `options.datasets.<type>` and `options`, and joins what it finds, so every place is tested and any one
   * refuses. Refused (owner ruling 2): a `delay` or `duration` over 10 seconds, or one that cannot be read; and an entry of `animations` with a
   * `to`, an end value, which makes Chart.js finish on a picture that is not the data's (measured: a `to` of 0 leaves no bar, line or segment).
   * Refused (owner ruling D, CD-117t): a truthy `loop`, in each of those places and in the same place's `transitions.default`, which Chart.js
   * also reads for the first draw.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when the animation is refused
   */
  function animationIsRefused(config) {
    const { isOptionObject } = readCore();
    const options = optionsOf(config);
    const places = [options];
    for (const dataset of config.data.datasets) {
      if (!isOptionObject(dataset)) continue;
      const type = dataset.type || config.type;
      places.push(dataset, isOptionObject(dataset.datasets) ? dataset.datasets[type] : undefined, isOptionObject(options.datasets) ? options.datasets[type] : undefined);
    }
    return places.filter(isOptionObject).some((place) => {
      const { animation, animations } = place;
      if (typeof animation === "function" || typeof animations === "function") return true;
      if (loopIsSet(place) || loopIsSet(isOptionObject(place.transitions) ? place.transitions.default : undefined)) return true;
      if (isOptionObject(animation) && (timingIsRefused(animation.delay) || timingIsRefused(animation.duration))) return true;
      if (!isOptionObject(animations)) return false;
      return Object.values(animations).some((entry) => {
        if (typeof entry === "function") return true;
        return isOptionObject(entry) && (entry.to !== undefined || timingIsRefused(entry.delay) || timingIsRefused(entry.duration));
      });
    });
  }

  /**
   * Is `options.devicePixelRatio` below the floor? Chart.js uses it when it is truthy (otherwise the screen's own), so 0 and "" are not set.
   * Below 0.5 the picture is a few blurred pixels (measured: 6 by 4 at 0.01 on a 600 by 400 canvas). A function is called by Chart.js and
   * cannot be read, and a string is used as its number.
   */
  function pixelRatioIsRefused(options) {
    const ratio = options.devicePixelRatio;
    if (!ratio) return false;
    if (typeof ratio === "function") return true;
    const read = Number(ratio);
    return !(read >= 0) || readCore().pixelRatioIsBelowFloor(read);
  }

  // The functions Chart.js calls while it fits a scale. Each can move the scale's ends or its ticks after the config was read (owner ruling 2).
  const SCALE_HOOKS = Object.freeze([
    "beforeUpdate",
    "beforeSetDimensions",
    "afterSetDimensions",
    "beforeDataLimits",
    "afterDataLimits",
    "beforeBuildTicks",
    "afterBuildTicks",
    "beforeTickToLabelConversion",
    "afterTickToLabelConversion",
    "beforeCalculateLabelRotation",
    "afterCalculateLabelRotation",
    "beforeFit",
    "afterFit",
    "afterUpdate",
  ]);

  /**
   * Does one scale set something the words cannot stand beside? Refused: a hook function; a `ticks.count` over the limit or not a number
   * (Chart.js 4.5.1 takes about 10 seconds to draw a million ticks); tick text over the size limit; a grid line over the width limit; and an
   * axis title that may be drawn with a size over the limit, or a size or colour that cannot be read.
   * @param {Object} scale - One entry of `options.scales`
   * @returns {boolean} True when the scale is refused
   */
  function scaleIsRefused(scale) {
    const { isOptionObject, isPlainNumber, tickCountIsOverLimit, textIsOverLimit, gridLineIsOverLimit, readFontSize, readAxisTitle } = readCore();
    if (SCALE_HOOKS.some((hook) => typeof scale[hook] === "function")) return true;
    if (isOptionObject(scale.ticks)) {
      const { count, font } = scale.ticks;
      if (count !== undefined && (!isPlainNumber(count) || tickCountIsOverLimit(count))) return true;
      const size = readFontSize(font);
      if (size === null || textIsOverLimit(size)) return true;
    }
    if (isOptionObject(scale.grid) && scale.grid.lineWidth !== undefined) {
      const widths = Array.isArray(scale.grid.lineWidth) ? scale.grid.lineWidth : [scale.grid.lineWidth];
      if (widths.some((width) => !isPlainNumber(width) || gridLineIsOverLimit(width))) return true;
    }
    return readAxisTitle(scale).refused;
  }

  /**
   * The checks every chart type shares that are about the picture, not the data (owner rulings 1, 2 and 10, register 398). True when the
   * config sets something that makes Chart.js throw, leaves no room for the chart, never settles on the data's picture, or cannot be read.
   * These are chart-level options, which Chart.js reads from `options` alone, so they are read there directly. Chart.js calls a function it
   * finds at any of them; a function cannot be read from a config, so it is refused.
   * @param {Object} config - A Chart.js config
   * @returns {boolean} True when the config is refused
   */
  function pictureIsRefused(config) {
    const { readScales, readPadding, paddingIsOverLimit, readTitleBlock, readLegend, isOptionObject } = readCore();
    if (drawingThrows(config)) return true;
    const options = optionsOf(config);
    const padding = readPadding(isOptionObject(options.layout) ? options.layout.padding : undefined);
    if (padding === null || paddingIsOverLimit(padding)) return true;
    if (readTitleBlock(options, "title").refused || readTitleBlock(options, "subtitle").refused) return true;
    if (readLegend(config).refused) return true;
    if (animationIsRefused(config) || pixelRatioIsRefused(options)) return true;
    return Object.values(readScales(options)).some(scaleIsRefused);
  }

  /** A title written with a line break is drawn on several lines, like an array title. */
  const hasLineBreak = (title) => typeof title === "string" && /[\r\n]/.test(title);


  /**
   * Can the shared core describe this config?
   * @param {Object} model - from toModel(config)
   * @param {Object} config - the same Chart.js config
   * @returns {{supported: boolean, reason?: string}}
   */
  function classify(model, config) {
    const { hasKeyedData, hasMalformedData, hasRangeRows } = readCore();
    if (!config || typeof config !== "object" || !config.data) {
      return unsupported(REASONS.NO_CONFIG);
    }
    const type = config.type;
    if (UNSUPPORTED_BY_TYPE[type]) return unsupported(UNSUPPORTED_BY_TYPE[type]);
    if (type !== "bar" && type !== "line" && type !== "pie") {
      return unsupported(REASONS.UNSUPPORTED_TYPE_OTHER);
    }
    if (Array.isArray(model.title) || hasLineBreak(model.title)) {
      return unsupported(REASONS.MULTI_LINE_TITLE);
    }
    if (!model.series.length) return unsupported(REASONS.NO_DATA);
    if (model.series.some((r) => !r.shown)) {
      return unsupported(REASONS.HIDDEN_SERIES);
    }
    // A dataset's data given as an object (keyed values) is read by Chart.js and is not a list of numbers here.
    if (config.data.datasets.some(hasKeyedData)) return unsupported(REASONS.OBJECT_DATA);
    // Data that is a string, number or boolean is not a list. Chart.js reads a string as its characters and draws nothing for a number.
    if (config.data.datasets.some(hasMalformedData)) return unsupported(REASONS.INVALID_CONFIG);
    if (model.series.some((r) => r.points !== null)) {
      if (model.domainAxis && model.domainAxis.kind === AXIS_KIND_TIME) {
        return unsupported(REASONS.TIME_SCALE);
      }
      // Floating bars give each row a pair [low, high]; every other object row is a point.
      return config.data.datasets.some(hasRangeRows)
        ? unsupported(REASONS.RANGE_DATA)
        : unsupported(REASONS.POINT_DATA);
    }
    if (model.domainAxis && model.domainAxis.kind === AXIS_KIND_TIME) {
      return unsupported(REASONS.TIME_SCALE);
    }
    if (!model.domainAxis || model.domainAxis.labels === null) {
      return unsupported(REASONS.MISSING_LABELS);
    }
    // An empty label is a string Chart.js draws as nothing, the same as a label of spaces, so it
    // reaches the builder and reads as unlabelled there ("Unlabelled segment 2"), as in Mermaid.
    if (model.domainAxis.labels.some((l) => typeof l !== "string")) {
      return unsupported(REASONS.NON_STRING_LABEL);
    }
    if (model.series.some((r) => r.values.some((v) => v === null))) {
      return unsupported(REASONS.NULL_VALUES);
    }
    if (model.series.some((r) => r.values.some((v) => !isFiniteNumber(v)))) {
      return unsupported(REASONS.NON_NUMERIC_VALUES);
    }

    // Chart.js 4.5.1 throws while it builds a chart whose `options.plugins` is null (its colours plugin reads a property of it), so nothing is drawn.
    // The same refusal covers every other option that stops the picture being the data's: see pictureIsRefused.
    if (pictureIsRefused(config)) return unsupported(REASONS.INVALID_CONFIG);

    // What is left depends on the family. Each family's own classifier gives a reason or null, in the order it has always applied them.
    const reason =
      model.family === "proportion"
        ? proportionCore().classify(model, config, REASONS)
        : cartesianCore().classify(model, config, REASONS);
    return reason === null ? SUPPORTED : unsupported(reason);
  }

  // ---------------------------------------------------------------------
  // Composition: the public names, which call the family files
  // ---------------------------------------------------------------------

  /**
   * The xychart describer's three tiers for a normalised xychart shape (chartjs-cartesian.js).
   * @param {Object} chart - the xychart shape
   * @param {Object} [options] - `{ drawsSeriesName: boolean }`, passed to the shared builders. It is on when omitted
   * @returns {{short: string, shortHTML: string, detailed: string}}
   */
  function composeXychart(chart, options) {
    return cartesianCore().composeXychart(chart, options);
  }

  /**
   * The pie describer's three tiers (chartjs-proportion.js).
   * @param {string} title - "" when there is none
   * @param {Array<{name: string, value: number}>} segments
   * @returns {{short: string, shortHTML: string, detailed: string}}
   */
  function composePie(title, segments) {
    return proportionCore().composePie(title, segments);
  }

  // ---------------------------------------------------------------------
  // Public describe()
  // ---------------------------------------------------------------------

  /**
   * Describe a Chart.js config with the shared core. Never throws.
   * @param {Object} config - A Chart.js config
   * @returns {{supported: true, short: string, shortHTML: string, detailed: string} | {supported: false, reason: string}}
   */
  function describe(config) {
    // Until the config has been read and classified, a thrown error means the config is malformed.
    let readingConfig = true;
    try {
      if (!config || typeof config !== "object" || !config.data) {
        return unsupported(REASONS.NO_CONFIG);
      }
      const model = toModel(config);
      const verdict = classify(model, config);
      if (!verdict.supported) return verdict;
      readingConfig = false;
      const tiers =
        model.family === "proportion"
          ? composePie(model.title ?? "", toPieSegmentsShape(model))
          : composeXychart(toXychartShape(model), {
              drawsSeriesName: readCore().readLegend(config).drawsName,
            });
      return { supported: true, ...tiers };
    } catch (err) {
      logWarn("describe failed", err);
      // A builder that sums in its own order can overflow where the adapter's check, in the order
      // given, did not: [1e308, -1e308, 1e308] is finite, but sorted high to low it passes the
      // largest number. The builders refuse it with a RangeError whose message says so; that is the
      // same refusal as the adapter's own, not a fault in the builder.
      if (err instanceof RangeError && OVERFLOW_MESSAGE.test(err.message)) {
        return unsupported(REASONS.NON_FINITE_TOTAL);
      }
      // The message is logged above; the reason names the cause without carrying a raw JavaScript message.
      return unsupported(readingConfig ? REASONS.INVALID_CONFIG : REASONS.BUILDER_ERROR);
    }
  }

  const api = {
    REASONS,
    toModel,
    classify,
    describe,
    composeXychart,
    composePie,
    toXychartShape,
    toPieSegmentsShape,
    setLogLevel: function (level) {
      if (typeof level === "number" && level >= 0 && level <= 3) {
        currentLogLevel = level;
        logInfo(`Logging level changed to ${level}`);
      } else {
        logWarn("Invalid log level", level);
      }
    },
  };

  logDebug("Chart.js adapter initialised");

  root.ChartDescribeChartJs = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
