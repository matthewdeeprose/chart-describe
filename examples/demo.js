// chart-describe demo page: one Chart.js demo and one Mermaid demo.
// Copyright (c) 2026 Matthew Deeprose. MIT License.
//
// Both demos work the same way: wait 300 ms after the last change, make the
// chart, ask chart-describe for the words, and show them. Each run takes a
// number, and only the newest run may show its answer.

(function () {
  "use strict";

  const DEBOUNCE_MS = 300;
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TEXT_COLOUR = "#1a1a1a";
  const GRID_COLOUR = "#767676";

  // ---- Small helpers -----------------------------------------------------

  const byId = (id) => document.getElementById(id);

  // A value box that is empty or not a number gives NaN, never 0.
  function parseValue(text) {
    return text.trim() === "" ? NaN : Number(text);
  }

  // Show a description. The short text goes in as HTML only when the library
  // gives escaped HTML for it; text the author typed goes in as plain text.
  function showDescription(shortEl, detailedEl, result) {
    if (result.shortHTML && !result.shortIsAuthorText) {
      shortEl.innerHTML = result.shortHTML;
    } else {
      shortEl.textContent = result.short;
    }

    if (result.detailedIsAuthorText) {
      detailedEl.textContent = result.detailed;
    } else {
      detailedEl.innerHTML = result.detailed;
    }

    wrapTables(detailedEl);
    refreshScrollBoxes();
  }

  // A wide data table scrolls inside its own box, not the whole page.
  function wrapTables(container) {
    for (const table of container.querySelectorAll("table")) {
      const box = document.createElement("div");
      box.className = "scroll-box";
      const caption = table.querySelector("caption");
      box.dataset.scrollLabel = caption ? caption.textContent : "Data table";
      table.replaceWith(box);
      box.append(table);
    }
  }

  // A box that really scrolls gets a name and a place in the tab order.
  // A box that does not scroll stays out of both.
  function refreshScrollBoxes() {
    for (const box of document.querySelectorAll(".scroll-box")) {
      if (box.scrollWidth > box.clientWidth) {
        box.tabIndex = 0;
        box.setAttribute("role", "region");
        box.setAttribute("aria-label", box.dataset.scrollLabel + ", scrolls sideways");
      } else {
        box.removeAttribute("tabindex");
        box.removeAttribute("role");
        box.removeAttribute("aria-label");
      }
    }
  }

  window.addEventListener("resize", refreshScrollBoxes);

  // ---- Chart.js demo -----------------------------------------------------

  const CHART_PRESETS = {
    bar: {
      title: "Monthly sales",
      seriesLabel: "Sales",
      labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
      values: ["40", "55", "62", "71", "83", "90"],
    },
    pie: {
      title: "Favourite pets",
      seriesLabel: "Pets",
      labels: ["Dogs", "Cats", "Fish", "Birds"],
      values: ["40", "30", "20", "10"],
    },
  };

  // Four colours that each have at least 3:1 contrast against white.
  const SLICE_COLOURS = ["#0b5cad", "#b3360a", "#2f6b1f", "#6b3fa0"];

  const CJ_MISSING_NUMBER = "Every value needs a number.";

  const cj = {
    type: "bar",
    title: "",
    seriesLabel: "",
    labels: [],
    inputs: [],
    chart: null,
    latest: 0,
    timer: null,
  };

  function cjLoadPreset(type) {
    const preset = CHART_PRESETS[type];
    cj.type = type;
    cj.title = preset.title;
    cj.seriesLabel = preset.seriesLabel;
    cj.labels = preset.labels.slice();
    cjBuildFields(preset.values);
  }

  // One labelled number box per value.
  function cjBuildFields(values) {
    const grid = byId("cj-fields");
    grid.textContent = "";
    cj.inputs = [];

    byId("cj-values-legend").textContent = "Values for " + cj.title;

    cj.labels.forEach((label, index) => {
      const field = document.createElement("div");
      field.className = "value-field";

      const id = "cj-value-" + index;
      const labelEl = document.createElement("label");
      labelEl.htmlFor = id;
      labelEl.textContent = label;

      const input = document.createElement("input");
      input.type = "number";
      input.id = id;
      input.step = "any";
      input.inputMode = "decimal";
      input.value = values[index];
      input.addEventListener("input", cjScheduleRun);

      field.append(labelEl, input);
      grid.append(field);
      cj.inputs.push(input);
    });
  }

  function cjBuildConfig() {
    const data = cj.inputs.map((input) => parseValue(input.value));
    const isPie = cj.type === "pie";

    const dataset = {
      label: cj.seriesLabel,
      data,
      backgroundColor: isPie ? SLICE_COLOURS.slice(0, data.length) : "#0b5cad",
      borderColor: "#ffffff",
      borderWidth: isPie ? 2 : 0,
    };

    const options = {
      responsive: true,
      maintainAspectRatio: false,
      animation: REDUCED_MOTION ? false : undefined,
      plugins: {
        title: { display: true, text: cj.title, color: TEXT_COLOUR, font: { size: 18 } },
        // The key stays on for both types: with it off, the library leaves
        // the series name out of the short description.
        legend: {
          display: true,
          labels: { color: TEXT_COLOUR, font: { size: 14 } },
        },
      },
    };

    if (!isPie) {
      options.scales = {
        x: { ticks: { color: TEXT_COLOUR, font: { size: 14 } }, grid: { color: GRID_COLOUR } },
        y: {
          beginAtZero: true,
          ticks: { color: TEXT_COLOUR, font: { size: 14 } },
          grid: { color: GRID_COLOUR },
        },
      };
    }

    return { type: cj.type, data: { labels: cj.labels.slice(), datasets: [dataset] }, options };
  }

  function cjShowError() {
    const message = byId("cj-message");
    message.textContent = CJ_MISSING_NUMBER;
    message.hidden = false;

    for (const input of cj.inputs) {
      if (Number.isFinite(parseValue(input.value))) {
        input.removeAttribute("aria-invalid");
        input.removeAttribute("aria-describedby");
        continue;
      }
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", "cj-message");
    }
  }

  function cjClearError() {
    byId("cj-message").hidden = true;
    byId("cj-message").textContent = "";

    for (const input of cj.inputs) {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
  }

  function cjIsStale(token) {
    return token !== cj.latest;
  }

  function cjRun() {
    window.clearTimeout(cj.timer);
    const token = ++cj.latest;

    const config = cjBuildConfig();
    const first = window.ChartDescribeChartJs.describe(config);
    if (cjIsStale(token)) return;

    // A number box that is empty or not a number: say so, keep the last
    // good chart and words.
    if (!first.supported) {
      cjShowError();
      return;
    }
    cjClearError();

    if (cj.chart) cj.chart.destroy();
    cj.chart = new window.Chart(byId("cj-canvas"), config);

    // Describe the config the chart itself holds. The Chart object is not
    // accepted; its .config is.
    const second = window.ChartDescribeChartJs.describe(cj.chart.config);
    const result = second.supported ? second : first;

    showDescription(byId("cj-short"), byId("cj-detailed"), result);
  }

  function cjScheduleRun() {
    window.clearTimeout(cj.timer);
    cj.timer = window.setTimeout(cjRun, DEBOUNCE_MS);
  }

  function cjStart() {
    const radios = document.querySelectorAll('input[name="cj-type"]');
    for (const radio of radios) {
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        cjLoadPreset(radio.value);
        cjClearError();
        cjRun();
      });
    }

    byId("cj-reset").addEventListener("click", () => {
      cjLoadPreset(cj.type);
      cjClearError();
      cjRun();
    });

    cjLoadPreset("bar");
    cjRun();
  }

  // ---- Mermaid demo ------------------------------------------------------

  const MERMAID_STARTERS = {
    pie: [
      "pie title Pets adopted",
      '    "Dogs" : 40',
      '    "Cats" : 30',
      '    "Rabbits" : 20',
      '    "Fish" : 10',
    ].join("\n"),
    flowchart: [
      "flowchart TD",
      "    A[Order placed] --> B{In stock?}",
      "    B -->|Yes| C[Ship order]",
      "    B -->|No| D[Back-order]",
      "    D --> C",
      "    C --> E[Delivered]",
    ].join("\n"),
    line: [
      "xychart-beta",
      '    title "Monthly sales"',
      "    x-axis [Jan, Feb, Mar, Apr, May, Jun]",
      '    y-axis "Sales" 0 --> 100',
      "    line [20, 35, 50, 65, 80, 90]",
    ].join("\n"),
    gantt: [
      "gantt",
      "    title Launch plan",
      "    dateFormat YYYY-MM-DD",
      "    section Build",
      "        Design :a, 2026-03-02, 5d",
      "        Code :b, after a, 10d",
      "    section Release",
      "        Test :crit, c, after b, 4d",
      "        Launch :milestone, m, after c, 0d",
    ].join("\n"),
    sequence: [
      "sequenceDiagram",
      "    participant U as User",
      "    participant S as Shop",
      "    participant P as Payments",
      "    U->>S: Place order",
      "    S->>P: Charge card",
      "    P-->>S: Approved",
      "    S-->>U: Confirmation",
    ].join("\n"),
  };

  const mm = { latest: 0, counter: 0, timer: null };

  function mmIsStale(token) {
    return token !== mm.latest;
  }

  // A failed render leaves a div behind in the page: one with the id we gave
  // and one with "d" in front. Remove both.
  function mmCleanUp(id) {
    for (const name of [id, "d" + id]) {
      const leftover = byId(name);
      if (leftover) leftover.remove();
    }
  }

  function mmShowError(error) {
    byId("mm-message").hidden = false;
    byId("mm-error-text").textContent = String((error && error.message) || error);

    const code = byId("mm-code");
    code.setAttribute("aria-invalid", "true");
    code.setAttribute("aria-describedby", "mm-message-text mm-help");
  }

  function mmClearError() {
    byId("mm-message").hidden = true;
    byId("mm-error-text").textContent = "";

    const code = byId("mm-code");
    code.removeAttribute("aria-invalid");
    code.setAttribute("aria-describedby", "mm-help");
  }

  async function mmRun() {
    window.clearTimeout(mm.timer);
    const token = ++mm.latest;
    const code = byId("mm-code").value;
    const id = "cdm" + ++mm.counter;

    try {
      const rendered = await window.mermaid.render(id, code);
      if (mmIsStale(token)) return;

      // Build the drawing in a host first, so nothing on the page changes
      // until the description is ready too.
      const host = document.createElement("div");
      host.innerHTML = rendered.svg;
      const svg = host.querySelector("svg");

      // Only after render has finished, and never with a hand-typed type.
      const type = window.MermaidDiagramDetection.detectDiagramType(code);
      const result = await window.MermaidAccessibility.getDiagramDescriptions(svg, code, type);
      if (mmIsStale(token)) return;

      byId("mm-diagram").replaceChildren(svg);
      showDescription(byId("mm-short"), byId("mm-detailed"), result);
      mmClearError();
      refreshScrollBoxes();
    } catch (error) {
      mmCleanUp(id);
      if (mmIsStale(token)) return;
      mmShowError(error);
    }
  }

  function mmScheduleRun() {
    window.clearTimeout(mm.timer);
    mm.timer = window.setTimeout(mmRun, DEBOUNCE_MS);
  }

  function mmStart() {
    window.mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });

    const radios = document.querySelectorAll('input[name="mm-type"]');
    for (const radio of radios) {
      radio.addEventListener("change", () => {
        if (!radio.checked) return;
        byId("mm-code").value = MERMAID_STARTERS[radio.value];
        mmRun();
      });
    }

    byId("mm-code").addEventListener("input", mmScheduleRun);
    byId("mm-code").value = MERMAID_STARTERS.flowchart;
    mmRun();
  }

  // ---- Start -------------------------------------------------------------

  document.addEventListener("DOMContentLoaded", () => {
    cjStart();
    mmStart();
  });

  // A small door for the page's own test script, which types into the page
  // state without a keyboard. Nothing on the page uses it.
  window.chartDescribeDemo = {
    setChartJs(title, labels) {
      cj.title = title;
      cj.labels = labels.slice();
      cjBuildFields(cj.inputs.map((input) => input.value).slice(0, labels.length));
      cjRun();
    },
    runMermaid: mmRun,
  };
})();
