/**
 * Config reading for the Chart.js adapter.
 *
 * This file reads the parts of a Chart.js config that every other adapter file
 * needs, the way Chart.js reads them: the scales, the index axis, the category
 * names, and a dataset's data as a list. It holds no rule about which charts
 * can be described. Those rules are in chartjs-cartesian.js and
 * chartjs-proportion.js, and the front door is chartjs.js.
 *
 * It needs nothing else to load. The files that use it read
 * window.ChartDescribeChartJsRead when a function runs, never when they load.
 * The file exports itself as window.ChartDescribeChartJsRead. In Node it also
 * sets module.exports.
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
      console.error(`[Chart Describe ChartJs Read] ERROR: ${message}`, ...args);
    }
  }

  function logWarn(message, ...args) {
    if (shouldLog(LOG_LEVELS.WARN)) {
      console.warn(`[Chart Describe ChartJs Read] WARN: ${message}`, ...args);
    }
  }

  function logInfo(message, ...args) {
    if (shouldLog(LOG_LEVELS.INFO)) {
      console.log(`[Chart Describe ChartJs Read] INFO: ${message}`, ...args);
    }
  }

  function logDebug(message, ...args) {
    if (shouldLog(LOG_LEVELS.DEBUG)) {
      console.log(`[Chart Describe ChartJs Read] DEBUG: ${message}`, ...args);
    }
  }

  // ---------------------------------------------------------------------
  // Constants
  // ---------------------------------------------------------------------

  const KIND_BY_TYPE = Object.freeze({
    bar: "bar",
    line: "line",
    scatter: "point",
    bubble: "bubble",
    pie: "slice",
    doughnut: "slice",
    polarArea: "polarSlice",
    radar: "polygon",
  });

  const XYCHART_KINDS = Object.freeze(["bar", "line"]);

  // ---------------------------------------------------------------------
  // Reading a config
  // ---------------------------------------------------------------------

  /**
   * The axes the bar and line datasets of a chart are indexed on, each taken as Chart.js takes it: the dataset's own `indexAxis`, then
   * `options.datasets.<type>.indexAxis`, then `options.indexAxis`, then "x". Each is tested with `||`, so a falsy value falls through. Only "y" is
   * horizontal here, as before. A dataset of another kind is refused for its kind and a pie has no index axis, so neither is counted.
   * @param {Object} config - A Chart.js config
   * @param {Object} options - `config.options`, or an empty object
   * @returns {Set<string>} "x" and/or "y": one entry when every dataset agrees, two when they do not
   */
  function indexAxesOf(config, options) {
    const perType = Object(options.datasets || {});
    const listed = config.data && Array.isArray(config.data.datasets) ? config.data.datasets : [];
    const axes = new Set();
    for (const dataset of listed.length ? listed : [{}]) {
      const type = (dataset && dataset.type) || config.type;
      if (!XYCHART_KINDS.includes(KIND_BY_TYPE[type])) continue;
      const own = (dataset && dataset.indexAxis) || (perType[type] && perType[type].indexAxis) || options.indexAxis;
      axes.add(own === "y" ? "y" : "x");
    }
    return axes;
  }

  /**
   * The scales Chart.js reads from `options.scales`: it takes the keys of whatever is there and keeps each entry that is an object, so a
   * string or number there, and an entry that is a string, are ignored (a string logs "Invalid scale configuration").
   * @param {Object} options - The config's options
   * @returns {Object} The scale objects by id
   */
  function readScales(options) {
    const scales = {};
    for (const [id, scale] of Object.entries(Object(options.scales || {}))) {
      if (Object.prototype.toString.call(scale) === "[object Object]") scales[id] = scale;
    }
    return scales;
  }

  /**
   * The list that names the categories of a bar or line chart, taken in the order Chart.js's own category scale takes it: the index scale's `labels`
   * option, then `data.xLabels` (`data.yLabels` when the index axis is y), then `data.labels`. Chart.js tests each with `||`, so the first one that
   * is not falsy wins, and an empty list is not falsy: it wins, and names no category. Any other chart type names its categories from `data.labels` alone,
   * as a pie does, and a type that is refused for its type is refused for that whatever its lists hold.
   * @param {string} type - The chart's type
   * @param {Object} data - `config.data`
   * @param {Object|undefined} domainScale - The index axis's scale object, when it has one
   * @param {boolean} horizontal - True when the index axis is y
   * @returns {*} The list as written (undefined when there is none), for readLabels
   */
  function categoryNames(type, data, domainScale, horizontal) {
    if (!XYCHART_KINDS.includes(type)) return data.labels;
    return (domainScale && domainScale.labels) || (horizontal ? data.yLabels : data.xLabels) || data.labels;
  }

  /**
   * The category labels as a new list, read as Chart.js reads them: element 0, 1, 2 and so on up to the array's `length`, by index. The array's own
   * `slice` is never called, so a replaced one (own, on a subclass, or answered by a Proxy) cannot rename the categories. A hole reads as the
   * `undefined` that an explicit `undefined` reads as, and Chart.js draws the two the same way, so both are refused as a label that is not a string.
   * @param {*} labels - `data.labels` of a Chart.js config
   * @returns {Array} A new list
   * @throws {TypeError} When `labels` is neither an array nor a typed array, so the config is refused as malformed
   */
  function readLabels(labels) {
    if (!Array.isArray(labels) && !ArrayBuffer.isView(labels)) throw new TypeError("labels is not a list");
    return Array.from({ length: labels.length }, (_, index) => labels[index]);
  }

  /**
   * A dataset's data as a list: an array, or a typed array, which Chart.js draws as the list of numbers it holds. Null for anything else.
   * @param {Object} dataset - A Chart.js dataset
   * @returns {Array|null} The rows, or null when `data` is not a list
   */
  function dataList(dataset) {
    const data = dataset ? dataset.data : undefined;
    if (readsAsKeyed(data)) return null;
    // Chart.js reads element 0, 1, 2 and so on up to the array's length, and never calls the array's iterator or its methods. A list made here,
    // element by element, is read the same way by everything below, so a replaced iterator, find or filter cannot change what is described.
    if (Array.isArray(data)) return readByIndex(data, undefined);
    if (!ArrayBuffer.isView(data)) return null;
    // The kind comes from the array's own internal slot, so it holds for an array made in another realm (an iframe) and for a subclass.
    // A DataView has no kind and no length, so Chart.js reads no element from it: it is read like any array-like, and is an empty list.
    const store = NARROW_FLOAT_STORES.get(typedArrayName(data));
    return readByIndex(data, store);
  }

  /**
   * The elements of an array or typed array, read as Chart.js reads them: index 0 up to its `length`, by index, with a narrow float array's numbers
   * brought back to the decimals the author wrote.
   * @param {Object} data - An array or typed array
   * @param {Function|undefined} store - Rounds a double to what the same kind of narrow float array stores, or undefined for any other kind
   * @returns {Array} A new list
   */
  function readByIndex(data, store) {
    const length = data.length;
    assertDrawableLength(length);
    if (!store) return Array.from({ length }, (_, index) => data[index]);
    return Array.from({ length }, (_, index) => shortestStored(data[index], store));
  }

  // Chart.js makes one parsed row per element with `new Array(count)`, which throws "Invalid array length" for a count with a fraction, so it draws nothing
  // for a `length` of 0.5 or 2.5. A length that is not a number, or is below zero, parses as an empty list, and a numeric string reads as its number.
  // The first case is refused here as it is there, so a chart that cannot be drawn is not described as the first `floor(length)` values.
  const MAX_ARRAY_LENGTH = 2 ** 32 - 1; // the largest length a JavaScript array can have
  function assertDrawableLength(length) {
    const count = +length; // a BigInt throws here, as it does in Chart.js
    if (count > 0 && (!Number.isInteger(count) || count > MAX_ARRAY_LENGTH)) throw new RangeError("Invalid array length");
  }

  // Chart.js reads `data` as keyed values, one per key and each drawn at a new category, whenever Object.prototype.toString calls it "[object Object]".
  // A typed array whose tag was set to "Object", or whose prototype was moved off TypedArray.prototype, reads that way, so it is keyed data here too.
  const KEYED_TAG = "[object Object]";
  const readsAsKeyed = (data) => Object.prototype.toString.call(data) === KEYED_TAG;

  // The built-in getter behind every typed array's Symbol.toStringTag: it reads the internal slot, so a subclass or another realm cannot change the answer,
  // and it returns undefined for anything that is not a typed array (a DataView).
  const TYPED_ARRAY_TAG_GETTER = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Int8Array.prototype), Symbol.toStringTag).get;
  const typedArrayName = (value) => TYPED_ARRAY_TAG_GETTER.call(value);

  // Typed arrays that store each number with fewer digits than a double, each with the function that rounds a double to what the array would store.
  // Rounding by function means no array is built from the value's own constructor. Float16Array is left out where the runtime has none.
  const NARROW_FLOAT_STORES = new Map(
    [
      ["Float32Array", Math.fround],
      ["Float16Array", typeof Math.f16round === "function" ? Math.f16round : typeof Float16Array === "function" ? storeInFloat16 : null],
    ].filter(([, store]) => store),
  );

  /** Round a double to the nearest half-precision number, for a runtime that has Float16Array but not Math.f16round. */
  function storeInFloat16(value) {
    FLOAT16_SCRATCH[0] = value;
    return FLOAT16_SCRATCH[0];
  }
  const FLOAT16_SCRATCH = typeof Float16Array === "function" ? new Float16Array(1) : null;

  // A double reads back exactly from 17 significant digits, so the search below always ends by then.
  const MAX_SIGNIFICANT_DIGITS = 17;

  /**
   * A short decimal that a narrow float array stores as this same element. A Float32Array holds 0.095 as
   * 0.0949999988079071; read whole, that widened figure would be spoken digit by digit. This rounds the element to
   * 1, 2, 3 ... significant digits and returns the first rounding that the same kind of array stores as the same
   * element: 0.095, the number the author put in, whenever it fits the array's precision. Zero (either sign), NaN
   * and the infinities come back unchanged.
   * @param {number} value - One element, as the typed array returns it
   * @param {Function} store - Rounds a double to the number the same kind of array stores (Math.fround for a Float32Array)
   * @returns {number} The first rounding, by significant digits, that the same kind of array stores as `value`
   */
  function shortestStored(value, store) {
    if (value === 0 || !Number.isFinite(value)) return value;
    // A whole number the array holds is already exact; a shorter decimal would be another whole number (4112 would read 4110).
    if (Number.isInteger(value)) return value;
    for (let digits = 1; digits < MAX_SIGNIFICANT_DIGITS; digits++) {
      const candidate = Number(value.toPrecision(digits));
      if (store(candidate) === value) return candidate;
    }
    return value;
  }

  /** True when a dataset's `data` is an object that is not a list: values keyed by name. */
  function hasKeyedData(dataset) {
    return !!dataset && dataset.data !== null && typeof dataset.data === "object" && dataList(dataset) === null;
  }

  /** True when a dataset's first row is a pair of numbers, the shape of a floating bar. */
  function hasRangeRows(dataset) {
    const rows = dataList(dataset) ?? [];
    return Array.isArray(rows.find((row) => row !== null));
  }

  /** True when a dataset's `data` is present and is neither a list nor an object (a string, a number, a boolean). */
  function hasMalformedData(dataset) {
    const data = dataset ? dataset.data : undefined;
    return data !== undefined && data !== null && typeof data !== "object";
  }

  // ---------------------------------------------------------------------
  // One option, read from every place Chart.js 4.5.1 reads it
  // ---------------------------------------------------------------------

  // The option names Chart.js resolves for each element: Object.keys(Chart.defaults.elements[element]) in 4.5.1, read off the
  // live library (CD-116m). An element resolves these names and no others, so a name not listed is never read for it.
  const ELEMENT_OPTION_NAMES = Object.freeze({
    point: Object.freeze(["borderWidth", "hitRadius", "hoverBorderWidth", "hoverRadius", "pointStyle", "radius", "rotation", "backgroundColor", "borderColor"]),
    line: Object.freeze([
      "borderCapStyle",
      "borderDash",
      "borderDashOffset",
      "borderJoinStyle",
      "borderWidth",
      "capBezierPoints",
      "cubicInterpolationMode",
      "fill",
      "spanGaps",
      "stepped",
      "tension",
      "backgroundColor",
      "borderColor",
    ]),
    bar: Object.freeze(["borderSkipped", "borderWidth", "borderRadius", "inflateAmount", "pointStyle", "backgroundColor", "borderColor"]),
    arc: Object.freeze([
      "borderAlign",
      "borderColor",
      "borderDash",
      "borderDashOffset",
      "borderJoinStyle",
      "borderRadius",
      "borderWidth",
      "offset",
      "spacing",
      "angle",
      "circular",
      "selfJoin",
      "backgroundColor",
    ]),
  });

  // Chart.js reads `hidden` from the dataset alone (Chart.isDatasetVisible), never through the option scopes.
  const DATASET_ONLY_NAMES = Object.freeze(["hidden"]);

  // The types whose controller is Chart.js's DoughnutController (a pie's controller extends it). Its descriptors make `spacing`
  // neither scriptable nor indexable, for the dataset's options and for its arcs alike.
  const DOUGHNUT_FAMILY = Object.freeze(["pie", "doughnut"]);
  const POLAR_AREA = "polarArea";

  // The colours plugin's palette (Chart.js 4.5.1, plugin.colors): border colours, and the same at half opacity for fills.
  const PALETTE_BORDER = Object.freeze(["rgb(54, 162, 235)", "rgb(255, 99, 132)", "rgb(255, 159, 64)", "rgb(255, 205, 86)", "rgb(75, 192, 192)", "rgb(153, 102, 255)", "rgb(201, 203, 207)"]);
  const PALETTE_FILL = Object.freeze(PALETTE_BORDER.map((colour) => colour.replace("rgb(", "rgba(").replace(")", ", 0.5)")));
  const PLUGIN_COLOUR_NAMES = Object.freeze(["backgroundColor", "borderColor"]);
  const PLUGIN_PLACE = "colors plugin";

  /**
   * The value Chart.js 4.5.1 uses for one option of one dataset, read from a plain config the way Chart.js reads it. Nothing in
   * this library calls it yet; it is here so every rule can ask one question in one way.
   *
   * The places, in the order Chart.js tries them (Config.getOptionScopes with datasetScopeKeys or datasetElementScopeKeys), where T
   * is the dataset's own type (`dataset.type`, else `config.type`) and E the element:
   *   a dataset option:  the dataset, dataset.datasets.T, options.datasets.T, options
   *   an element option: the dataset, dataset.datasets.T.elements.E, dataset.datasets.T, dataset.elements.E,
   *                      options.datasets.T.elements.E, options.datasets.T, options.elements.E, options
   * The dataset itself is read BEFORE its own `datasets.T` entry. An element option is tried first under the element's prefixed
   * name (pointRadius for a point's radius) in EVERY place, and only then under its plain name in every place. A place that is
   * not an object (absent, null, 0, a string) holds nothing; the same object reached twice counts once, at its first place.
   * Chart.js's own defaults come after all of these; they are not read here, so no place found means Chart.js's default applies.
   *
   * What a value does, as Chart.js does it (measured in CD-116m):
   *   undefined - holds nothing: the next place is tried.
   *   null      - is a value: it is used, and no later place is tried.
   *   function  - for an option Chart.js treats as scriptable, it is called with `settings.context` and its result is used, even
   *               when the result is undefined (no later place is tried). Without a context it is returned uncalled, `resolved: false`.
   *   list      - for an option Chart.js treats as indexable, a list (or typed array) that is not empty gives its element at
   *               `context.index % length`. Without a context the whole list is returned, `resolved: false`.
   * `hidden` is read from the dataset alone, and returned as written: Chart.js hides the series when it is truthy.
   * The colours plugin's palette is read where the plugin would write it into the dataset (`place: "colors plugin"`).
   *
   * @param {Object} config - A Chart.js config
   * @param {number} datasetIndex - The dataset's index in `config.data.datasets`
   * @param {string} name - The option's plain name (`radius`, not `pointRadius`)
   * @param {Object} [settings] - `element`: "point", "line", "bar" or "arc" for an element's option, absent for the dataset's own;
   *   `context`: what Chart.js would pass a function (its `index` is the item's for a data element, else the dataset's)
   * @returns {{found: boolean, value: *, place: (string|null), key: (string|null), resolved: boolean, notRead: boolean}}
   *   `place` names where the value came from and `key` the name it was found under; `notRead` is true when the element has no
   *   such option, so Chart.js never reads it
   */
  function readOption(config, datasetIndex, name, settings = {}) {
    const { element, context } = settings;
    const datasets = config && config.data && config.data.datasets;
    const dataset = datasets ? datasets[datasetIndex] : undefined;
    // Chart.js replaces a missing or falsy `options` with a new object, so it holds nothing.
    const options = (config && config.options) || {};
    const type = (dataset && dataset.type) || (config && config.type);

    if (DATASET_ONLY_NAMES.includes(name)) {
      const own = dataset ? dataset.hidden : undefined;
      return answer(own !== undefined, own, own !== undefined ? "dataset" : null, own !== undefined ? name : null, true);
    }
    if (element && !(ELEMENT_OPTION_NAMES[element] || []).includes(name)) return { ...answer(false, undefined, null, null, true), notRead: true };

    const places = optionPlaces(dataset, options, type, element);
    const written = PLUGIN_COLOUR_NAMES.includes(name) ? pluginColour(config, options, datasetIndex, name) : undefined;
    // Chart.js tries each prefix in every place before the next prefix: [element, ""] for an element, [""] for the dataset.
    const keys = element ? [element + name.charAt(0).toUpperCase() + name.slice(1), name] : [name];
    for (const key of keys) {
      for (const { scope, place } of places) {
        if (!scope) continue;
        // The colours plugin writes its palette into the dataset itself, under the plain name, over whatever was there.
        const fromPlugin = scope === dataset && key === name && written !== undefined;
        const raw = fromPlugin ? written : scope[key];
        if (raw === undefined) continue;
        return finish(raw, fromPlugin ? PLUGIN_PLACE : place, key, name, type, element, context);
      }
    }
    return answer(false, undefined, null, null, true);
  }

  function answer(found, value, place, key, resolved) {
    return { found, value, place, key, resolved, notRead: false };
  }

  /**
   * The places Chart.js reads, in its order, each with the object found there (or the non-object, which holds nothing).
   * @returns {Array<{scope: *, place: string}>}
   */
  function optionPlaces(dataset, options, type, element) {
    const paths = element ? [`datasets.${type}.elements.${element}`, `datasets.${type}`, `elements.${element}`, ""] : [`datasets.${type}`, ""];
    const places = [];
    const seen = new Set();
    const add = (owner, ownerName, path) => {
      const scope = path ? readPath(owner, path) : owner;
      if (scope === undefined || seen.has(scope)) return;
      seen.add(scope);
      places.push({ scope, place: path ? `${ownerName}.${path}` : ownerName });
    };
    if (dataset) {
      add(dataset, "dataset", "");
      for (const path of paths) add(dataset, "dataset", path);
    }
    for (const path of paths) add(options, "options", path);
    return places;
  }

  // A dotted path read as Chart.js's resolveObjectKey reads it: each step is `value && value[part]`, so a falsy step stops there.
  function readPath(owner, path) {
    let value = owner;
    for (const part of path.split(".")) value = value && value[part];
    return value;
  }

  /** A found value, after Chart.js's two context steps: call a scriptable function, then index an indexable list. */
  function finish(raw, place, key, name, type, element, context) {
    let value = raw;
    if (typeof value === "function" && isScriptable(name, type, element)) {
      if (!context) return answer(true, value, place, key, false);
      value = value(context);
    }
    if (isListLike(value) && value.length && isIndexable(name, type, element)) {
      if (!context || context.index === undefined) return answer(true, value, place, key, false);
      value = value[context.index % value.length];
    }
    return answer(true, value, place, key, true);
  }

  // Chart.js's isArray: an array, or anything whose tag ends "Array]" (every typed array).
  function isListLike(value) {
    if (Array.isArray(value)) return true;
    const tag = Object.prototype.toString.call(value);
    return tag.slice(0, 7) === "[object" && tag.slice(-6) === "Array]";
  }

  // Chart.js's descriptors: the controller's (pie, doughnut) come before the element's (line, arc), and both before the defaults'.
  function isScriptable(name, type, element) {
    if (DOUGHNUT_FAMILY.includes(type)) return name !== "spacing";
    if (element === "line" || element === "arc") return true;
    return !name.startsWith("on");
  }

  function isIndexable(name, type, element) {
    if (DOUGHNUT_FAMILY.includes(type)) return name !== "spacing" && !name.startsWith("borderDash") && !name.startsWith("hoverBorderDash");
    if (element === "line") return name !== "borderDash" && name !== "fill";
    if (element === "arc") return name !== "borderDash";
    return name !== "events";
  }

  /**
   * The colour the colours plugin writes into this dataset under `name`, or undefined when it writes none. The plugin runs unless
   * every plugin is off (`options.plugins: false`), it is off by name (`plugins.colors` false or null), or its `enabled` is falsy;
   * it then writes nothing when a colour is set where it looks (a truthy borderColor or backgroundColor on any dataset, on
   * `options`, or on any `options.elements` entry) unless `forceOverride` is truthy. It reads neither option through a function.
   * Each dataset takes the next palette colour; a pie or doughnut takes one fill per item, a polar area one half-opacity fill per item.
   */
  function pluginColour(config, options, datasetIndex, name) {
    const plugins = options.plugins === undefined ? {} : options.plugins;
    if (plugins === false || plugins === null) return undefined;
    const own = plugins.colors;
    if (own === false || own === null) return undefined;
    const enabled = own && own.enabled !== undefined ? own.enabled : true;
    const force = own && own.forceOverride !== undefined ? own.forceOverride : false;
    if (!enabled) return undefined;
    const datasets = (config.data && config.data.datasets) || [];
    const colourSet = (list) => {
      for (const key in list) if (list[key] && (list[key].borderColor || list[key].backgroundColor)) return true;
      return false;
    };
    const seen = colourSet(datasets) || !!(options.borderColor || options.backgroundColor) || (!!options.elements && colourSet(options.elements));
    if (seen && !force) return undefined;

    let next = 0;
    let found;
    datasets.forEach((dataset, index) => {
      if (!dataset) return;
      const type = dataset.type || config.type;
      const writes = {};
      if (DOUGHNUT_FAMILY.includes(type) || type === POLAR_AREA) {
        // One colour per item, in order. (Chart.js maps over the data list itself; a hole or a typed array is not followed here.)
        const palette = type === POLAR_AREA ? PALETTE_FILL : PALETTE_BORDER;
        const count = isListLike(dataset.data) ? dataset.data.length : 0;
        writes.backgroundColor = Array.from({ length: count }, () => palette[next++ % palette.length]);
      } else {
        writes.borderColor = PALETTE_BORDER[next % PALETTE_BORDER.length];
        writes.backgroundColor = PALETTE_FILL[next % PALETTE_FILL.length];
        next += 1;
      }
      if (index === datasetIndex) found = writes[name];
    });
    return found;
  }

  logDebug("Chart.js config reader initialised");

  const api = {
    KIND_BY_TYPE,
    XYCHART_KINDS,
    indexAxesOf,
    readScales,
    categoryNames,
    readLabels,
    dataList,
    readByIndex,
    hasKeyedData,
    hasRangeRows,
    hasMalformedData,
    ELEMENT_OPTION_NAMES,
    readOption,
    setLogLevel: function (level) {
      if (typeof level === "number" && level >= 0 && level <= 3) {
        currentLogLevel = level;
        logInfo(`Logging level changed to ${level}`);
      } else {
        logWarn("Invalid log level", level);
      }
    },
  };

  root.ChartDescribeChartJsRead = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
