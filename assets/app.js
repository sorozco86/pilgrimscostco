(() => {
  "use strict";

  const payload = window.PILGRIMS_DASHBOARD_DATA;
  if (!payload || !Array.isArray(payload.records)) {
    document.body.innerHTML = '<main class="page"><div class="no-results-banner">No fue posible cargar la base de datos.</div></main>';
    return;
  }

  const allRecords = payload.records;
  const meta = payload.meta;
  const $ = (id) => document.getElementById(id);

  const palette = ["#0d6fb8", "#d22630", "#2f8f63", "#e7a92f", "#7557c7", "#36a9e1", "#8d9aaa"];
  const sentimentColors = {
    "Positiva": "#2f8f63",
    "Neutral / desconocimiento": "#8d9aaa",
    "Negativa": "#d22630",
    "Mixta": "#e7a92f"
  };
  const yesNoColors = { "Sí": "#2f8f63", "No": "#d22630" };
  const colorColors = {
    "Amarillo": "#e7a92f",
    "Blanco": "#9aa7b2",
    "Rosa": "#d9788b",
    "Naranja": "#e57b25",
    "Otros": "#7557c7",
    "Sin preferencia / no definido": "#8d9aaa"
  };
  const stateColors = {
    "CDMX": "#0d6fb8",
    "Jalisco": "#2f8f63",
    "Nuevo León": "#e7a92f",
    "Baja California": "#d22630"
  };

  const stateFilter = $("stateFilter");
  const storeFilter = $("storeFilter");
  const decisionFilter = $("decisionFilter");
  const genderFilter = $("genderFilter");
  const ageMinInput = $("ageMin");
  const ageMaxInput = $("ageMax");

  const ages = allRecords.map(d => d.age).filter(Number.isFinite);
  const absoluteMinAge = Math.min(...ages);
  const absoluteMaxAge = Math.max(...ages);
  ageMinInput.value = absoluteMinAge;
  ageMaxInput.value = absoluteMaxAge;
  ageMinInput.min = absoluteMinAge;
  ageMinInput.max = absoluteMaxAge;
  ageMaxInput.min = absoluteMinAge;
  ageMaxInput.max = absoluteMaxAge;

  const unique = (values) => [...new Set(values)].sort((a, b) => String(a).localeCompare(String(b), "es"));
  const pct = (count, total, digits = 0) => total ? `${(count * 100 / total).toFixed(digits)}%` : "0%";
  const number = (value, digits = 0) => new Intl.NumberFormat("es-MX", { maximumFractionDigits: digits }).format(value);
  const average = (values) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  function formatDate(dateString) {
    const date = new Date(`${dateString}T12:00:00`);
    return new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", year: "numeric" }).format(date);
  }

  function countBy(records, field, transform = null) {
    const counts = new Map();
    records.forEach(record => {
      let value = record[field];
      if (transform) value = transform(value, record);
      if (value === null || value === undefined || value === "") return;
      counts.set(value, (counts.get(value) || 0) + 1);
    });
    return counts;
  }

  function countMulti(records, field) {
    const counts = new Map();
    records.forEach(record => {
      const values = Array.isArray(record[field]) ? record[field] : [];
      values.forEach(value => counts.set(value, (counts.get(value) || 0) + 1));
    });
    return counts;
  }

  function entriesFromMap(map, order = null, sort = true) {
    let entries = [...map.entries()].map(([label, count]) => ({ label, count }));
    if (order) {
      const orderMap = new Map(order.map((v, i) => [v, i]));
      entries.sort((a, b) => (orderMap.get(a.label) ?? 999) - (orderMap.get(b.label) ?? 999));
    } else if (sort) {
      entries.sort((a, b) => b.count - a.count || String(a.label).localeCompare(String(b.label), "es"));
    }
    return entries;
  }

  function topCategory(records, field, transform = null) {
    const entries = entriesFromMap(countBy(records, field, transform));
    return entries[0] || { label: "Sin datos", count: 0 };
  }

  function mainColor(value) {
    return ["Amarillo", "Blanco", "Rosa", "Naranja"].includes(value) ? value : "Otros";
  }

  function setHero() {
    $("heroMeta").innerHTML =       '<div class="hero-stat"><strong>' + number(meta.sample) + '</strong><span>encuestas</span></div>' +
      '<div class="hero-stat"><strong>' + number(meta.stores) + '</strong><span>tiendas</span></div>' +
      '<div class="hero-stat"><strong>' + number(meta.states) + '</strong><span>estados</span></div>';
    $("methodBase").innerHTML =       '<li><strong>' + number(meta.sample) + '</strong> encuestas presenciales.</li>' +
      '<li><strong>' + number(meta.stores) + '</strong> tiendas Costco en <strong>' + number(meta.states) + '</strong> estados.</li>' +
      '<li>Fuente procesada: <strong>' + escapeHtml(meta.source) + '</strong>.</li>';
  }

  function populateFilters() {
    unique(allRecords.map(d => d.state)).forEach(state => {
      stateFilter.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(state)}">${escapeHtml(state)}</option>`);
    });
    updateStoreOptions();
  }

  function updateStoreOptions() {
    const selected = storeFilter.value;
    const state = stateFilter.value;
    const stores = unique(allRecords.filter(d => !state || d.state === state).map(d => d.store));
    storeFilter.innerHTML = '<option value="">Todas las tiendas</option>' +
      stores.map(store => `<option value="${escapeHtml(store)}">${escapeHtml(store)}</option>`).join("");
    if (stores.includes(selected)) storeFilter.value = selected;
  }

  function getFilters() {
    let minAge = Number(ageMinInput.value);
    let maxAge = Number(ageMaxInput.value);
    if (!Number.isFinite(minAge)) minAge = absoluteMinAge;
    if (!Number.isFinite(maxAge)) maxAge = absoluteMaxAge;
    if (minAge > maxAge) [minAge, maxAge] = [maxAge, minAge];
    return {
      state: stateFilter.value,
      store: storeFilter.value,
      decision: decisionFilter.value,
      gender: genderFilter.value,
      minAge,
      maxAge
    };
  }

  function getFilteredRecords() {
    const f = getFilters();
    return allRecords.filter(record =>
      (!f.state || record.state === f.state) &&
      (!f.store || record.store === f.store) &&
      (!f.decision || record.switchDecision === f.decision) &&
      (!f.gender || record.gender === f.gender) &&
      record.age >= f.minAge &&
      record.age <= f.maxAge
    );
  }

  function renderActiveFilters(records) {
    const f = getFilters();
    const chips = [];
    if (f.state) chips.push(`Estado: ${f.state}`);
    if (f.store) chips.push(`Tienda: ${f.store}`);
    if (f.decision) chips.push(`Otro color: ${f.decision}`);
    if (f.gender) chips.push(`Sexo: ${f.gender}`);
    if (f.minAge !== absoluteMinAge || f.maxAge !== absoluteMaxAge) chips.push(`Edad: ${f.minAge}–${f.maxAge}`);
    $("activeFilters").innerHTML = chips.length
      ? chips.map(c => `<span class="filter-chip">${escapeHtml(c)}</span>`).join("")
      : '<span class="filter-chip">Muestra completa</span>';
    $("sampleStatus").textContent = `${number(records.length)} de ${number(allRecords.length)} encuestas`;
  }

  function empty(target, message = "No hay datos para la selección actual.") {
    target.innerHTML = `<div class="empty-state">${escapeHtml(message)}</div>`;
  }

  function renderBar(targetId, entries, options = {}) {
    const target = $(targetId);
    const total = options.denominator ?? entries.reduce((sum, item) => sum + item.count, 0);
    const max = Math.max(0, ...entries.map(item => item.count));
    if (!entries.length || max === 0) return empty(target);
    const maxItems = options.maxItems || entries.length;
    const shown = entries.slice(0, maxItems);
    const color = options.color || "#0d6fb8";
    target.innerHTML = `
      <div class="hbar-chart">
        ${shown.map((item, index) => {
          const barColor = options.colorMap?.[item.label] || palette[index % palette.length] || color;
          return `
          <div class="hbar-row" title="${escapeHtml(item.label)}: ${item.count}">
            <div class="hbar-label">${escapeHtml(item.label)}</div>
            <div class="hbar-track"><div class="hbar-fill" style="width:${item.count * 100 / max}%;--bar-color:${barColor}"></div></div>
            <div class="hbar-value">${number(item.count)} · ${pct(item.count, total)}</div>
          </div>`;
        }).join("")}
      </div>
      ${options.caption ? `<p class="chart-caption">${escapeHtml(options.caption)}</p>` : ""}
    `;
  }

  function renderDonut(targetId, entries, options = {}) {
    const target = $(targetId);
    const total = entries.reduce((sum, item) => sum + item.count, 0);
    if (!entries.length || total === 0) return empty(target);
    let cursor = 0;
    const gradient = entries.map((item, index) => {
      const start = cursor;
      cursor += item.count * 100 / total;
      const color = options.colorMap?.[item.label] || palette[index % palette.length];
      return `${color} ${start}% ${cursor}%`;
    }).join(",");
    target.innerHTML = `
      <div class="donut-wrap">
        <div class="donut" style="background:conic-gradient(${gradient})" role="img" aria-label="${entries.map(i => `${i.label} ${pct(i.count, total)}`).join(", ")}">
          <div class="donut__center"><strong>${options.centerValue || number(total)}</strong><span>${options.centerLabel || "respuestas"}</span></div>
        </div>
        <div class="legend">
          ${entries.map((item, index) => {
            const color = options.colorMap?.[item.label] || palette[index % palette.length];
            return `<div class="legend-item"><span class="legend-swatch" style="background:${color}"></span><span>${escapeHtml(item.label)}</span><strong>${pct(item.count, total)}</strong></div>`;
          }).join("")}
        </div>
      </div>
      ${options.caption ? `<p class="chart-caption">${escapeHtml(options.caption)}</p>` : ""}
    `;
  }

  function renderVerticalBars(targetId, entries, options = {}) {
    const target = $(targetId);
    const total = entries.reduce((sum, item) => sum + item.count, 0);
    const max = Math.max(0, ...entries.map(item => item.count));
    if (!entries.length || !max) return empty(target);
    target.innerHTML = `
      <div class="vbar-chart" style="--bars:${entries.length}">
        ${entries.map(item => `
          <div class="vbar-item" title="${escapeHtml(item.label)}: ${item.count}">
            <div class="vbar-column">
              <div class="vbar-fill" style="height:${item.count * 100 / max}%"><span>${number(item.count)} · ${pct(item.count, total)}</span></div>
            </div>
            <div class="vbar-label">${escapeHtml(item.label)}</div>
          </div>
        `).join("")}
      </div>
      ${options.caption ? `<p class="chart-caption">${escapeHtml(options.caption)}</p>` : ""}
    `;
  }

  function renderFunnel(records) {
    const target = $("colorFunnel");
    if (!records.length) return empty(target);
    const steps = [
      { label: "Conoce que existen diferentes tonos", count: records.filter(d => d.knowsColors === "Sí").length, color: "#0d6fb8" },
      { label: "Declara estar muy influido por el color", count: records.filter(d => d.influence === "Muy influido").length, color: "#e7a92f" },
      { label: "Se llevaría un color diferente", count: records.filter(d => d.switchDecision === "Sí").length, color: "#2f8f63" }
    ];
    target.innerHTML = `
      <div class="funnel">
        ${steps.map(step => `
          <div class="funnel-step" style="--funnel-width:${step.count * 100 / records.length}%;--step-color:${step.color}">
            <div class="funnel-step__top"><span>${escapeHtml(step.label)}</span><strong>${pct(step.count, records.length)}</strong></div>
            <small>${number(step.count)} de ${number(records.length)} personas</small>
          </div>
        `).join("")}
      </div>
      <p class="chart-caption">Los tres indicadores son independientes y se calculan sobre la misma muestra filtrada.</p>
    `;
  }

  function renderStackedRows(targetId, records, groupAccessor, categoryAccessor, options = {}) {
    const target = $(targetId);
    if (!records.length) return empty(target);
    const grouped = new Map();
    records.forEach(record => {
      const group = groupAccessor(record);
      const category = categoryAccessor(record);
      if (!group || !category) return;
      if (!grouped.has(group)) grouped.set(group, []);
      grouped.get(group).push(category);
    });

    let groups = [...grouped.entries()].map(([label, values]) => ({ label, values, n: values.length }));
    if (options.groupOrder) {
      const om = new Map(options.groupOrder.map((v, i) => [v, i]));
      groups.sort((a, b) => (om.get(a.label) ?? 999) - (om.get(b.label) ?? 999));
    } else {
      groups.sort((a, b) => b.n - a.n);
    }
    if (options.minN) groups = groups.filter(g => g.n >= options.minN);
    if (options.maxGroups) groups = groups.slice(0, options.maxGroups);
    if (!groups.length) return empty(target, "No hay grupos con base suficiente.");

    const categories = options.categories || unique(groups.flatMap(g => g.values));
    const colorMap = options.colorMap || Object.fromEntries(categories.map((c, i) => [c, palette[i % palette.length]]));

    target.innerHTML = `
      <div class="stacked-chart">
        ${groups.map(group => {
          const counts = new Map();
          group.values.forEach(v => counts.set(v, (counts.get(v) || 0) + 1));
          return `
            <div class="stacked-row">
              <div class="stacked-label">${escapeHtml(group.label)} <small>(n=${group.n})</small></div>
              <div class="stacked-track">
                ${categories.map(category => {
                  const count = counts.get(category) || 0;
                  const share = count * 100 / group.n;
                  return count ? `<div class="stacked-segment" style="width:${share}%;background:${colorMap[category]}" title="${escapeHtml(category)}: ${pct(count, group.n)}">${share >= 12 ? `${Math.round(share)}%` : ""}</div>` : "";
                }).join("")}
              </div>
            </div>`;
        }).join("")}
      </div>
      <div class="stacked-legend">
        ${categories.map(category => `<div class="legend-item"><span class="legend-swatch" style="background:${colorMap[category]}"></span><span>${escapeHtml(category)}</span></div>`).join("")}
      </div>
      ${options.caption ? `<p class="chart-caption">${escapeHtml(options.caption)}</p>` : ""}
    `;
  }

  function renderKpis(records) {
    if (!records.length) {
      ["Sample","Awareness","Influence","Switch","Color","Attribute"].forEach(key => {
        $(`kpi${key}`).textContent = "—";
        $(`kpi${key}Detail`).textContent = "Sin datos";
      });
      return;
    }
    const awareness = records.filter(d => d.knowsColors === "Sí").length;
    const influenced = records.filter(d => d.influence === "Muy influido").length;
    const switchYes = records.filter(d => d.switchDecision === "Sí").length;
    const topColor = topCategory(records, "preferredColor");
    const topAttribute = topCategory(records, "attribute");
    const stores = unique(records.map(d => d.store)).length;
    const states = unique(records.map(d => d.state)).length;

    $("kpiSample").textContent = number(records.length);
    $("kpiSampleDetail").textContent = `${stores} tiendas · ${states} estados`;
    $("kpiAwareness").textContent = pct(awareness, records.length);
    $("kpiAwarenessDetail").textContent = `${awareness} personas`;
    $("kpiInfluence").textContent = pct(influenced, records.length);
    $("kpiInfluenceDetail").textContent = `${influenced} personas`;
    $("kpiSwitch").textContent = pct(switchYes, records.length);
    $("kpiSwitchDetail").textContent = `${switchYes} personas`;
    $("kpiColor").textContent = topColor.label;
    $("kpiColorDetail").textContent = `${pct(topColor.count, records.length)} de la muestra`;
    $("kpiAttribute").textContent = topAttribute.label;
    $("kpiAttributeDetail").textContent = `${pct(topAttribute.count, records.length)} de la muestra`;
  }

  function groupRate(records, field, value) {
    return records.length ? records.filter(d => d[field] === value).length / records.length : 0;
  }

  function renderInsights(records) {
    const target = $("insightsList");
    if (!records.length) {
      target.innerHTML = "<li>No hay encuestas para la combinación de filtros seleccionada.</li>";
      return;
    }
    const topAttribute = topCategory(records, "attribute");
    const topColor = topCategory(records, "preferredColor");
    const aware = records.filter(d => d.knowsColors === "Sí");
    const unaware = records.filter(d => d.knowsColors === "No");
    const switchRate = groupRate(records, "switchDecision", "Sí");
    const influenceRate = groupRate(records, "influence", "Muy influido");
    const wpPositive = groupRate(records, "whitePinkSentiment", "Positiva");
    const wpNegative = groupRate(records, "whitePinkSentiment", "Negativa");
    const yoPositive = groupRate(records, "yellowOrangeSentiment", "Positiva");
    const yoNegative = groupRate(records, "yellowOrangeSentiment", "Negativa");
    const insights = [];

    insights.push(`<strong>${escapeHtml(topAttribute.label)}</strong> es el principal criterio de elección, mencionado por <strong>${pct(topAttribute.count, records.length)}</strong> de la muestra filtrada.`);
    insights.push(`<strong>${escapeHtml(topColor.label)}</strong> lidera la elección habitual con <strong>${pct(topColor.count, records.length)}</strong>; el resto se distribuye entre otras tonalidades y elecciones múltiples.`);
    insights.push(`El color tiene un papel relevante: <strong>${pct(Math.round(influenceRate * records.length), records.length)}</strong> se declara muy influido y <strong>${pct(Math.round(switchRate * records.length), records.length)}</strong> aceptaría llevar un tono diferente.`);

    if (aware.length >= 5 && unaware.length >= 5) {
      const awareSwitch = groupRate(aware, "switchDecision", "Sí");
      const unawareSwitch = groupRate(unaware, "switchDecision", "Sí");
      const diff = Math.round((awareSwitch - unawareSwitch) * 100);
      insights.push(`La apertura a otro color es <strong>${Math.abs(diff)} puntos porcentuales ${diff >= 0 ? "mayor" : "menor"}</strong> entre quienes conocen la diversidad de tonos (${pct(Math.round(awareSwitch * aware.length), aware.length)}) que entre quienes no la conocen (${pct(Math.round(unawareSwitch * unaware.length), unaware.length)}).`);
    }

    insights.push(`La percepción positiva es similar entre las dos familias: <strong>${pct(Math.round(wpPositive * records.length), records.length)}</strong> para blanco/rosa y <strong>${pct(Math.round(yoPositive * records.length), records.length)}</strong> para amarillo/naranja. La negatividad es ${wpNegative > yoNegative ? "más alta en blanco/rosa" : "más alta en amarillo/naranja"} (${pct(Math.round(wpNegative * records.length), records.length)} vs. ${pct(Math.round(yoNegative * records.length), records.length)}).`);

    const stateGroups = unique(records.map(d => d.state)).map(state => {
      const subset = records.filter(d => d.state === state);
      return { state, n: subset.length, openness: groupRate(subset, "switchDecision", "Sí") };
    }).filter(d => d.n >= 10).sort((a, b) => b.openness - a.openness);
    if (stateGroups.length > 1) {
      insights.push(`<strong>${escapeHtml(stateGroups[0].state)}</strong> registra la mayor apertura descriptiva a un color diferente entre los estados con al menos 10 entrevistas: <strong>${pct(Math.round(stateGroups[0].openness * stateGroups[0].n), stateGroups[0].n)}</strong>.`);
    }

    if (records.length < 30) {
      insights.push(`<strong>Precaución de lectura:</strong> la selección actual tiene menos de 30 casos; las diferencias deben interpretarse de forma direccional.`);
    }

    target.innerHTML = insights.slice(0, 6).map(text => `<li>${text}</li>`).join("");
  }

  function renderPerceptionComparison(records) {
    const target = $("perceptionCompare");
    if (!records.length) return empty(target);
    const metrics = [
      { label: "Percepción positiva", wp: d => d.whitePinkSentiment === "Positiva", yo: d => d.yellowOrangeSentiment === "Positiva" },
      { label: "Percepción negativa", wp: d => d.whitePinkSentiment === "Negativa", yo: d => d.yellowOrangeSentiment === "Negativa" },
      { label: "Asociación con frescura", wp: d => d.whitePinkThemes.includes("Frescura"), yo: d => d.yellowOrangeThemes.includes("Frescura") },
      { label: "Asociación con refrigeración", wp: d => d.whitePinkThemes.includes("Congelación / refrigeración"), yo: d => d.yellowOrangeThemes.includes("Congelación / refrigeración") },
      { label: "Asociación con natural / granja", wp: d => d.whitePinkThemes.includes("Natural / granja"), yo: d => d.yellowOrangeThemes.includes("Natural / granja") },
      { label: "Desconocimiento / indiferencia", wp: d => d.whitePinkThemes.includes("Desconocimiento / indiferencia"), yo: d => d.yellowOrangeThemes.includes("Desconocimiento / indiferencia") }
    ];
    target.innerHTML = `
      <div class="compare-grid">
        <div class="compare-cell compare-cell--head">Indicador</div>
        <div class="compare-cell compare-cell--head">Blanco / rosa</div>
        <div class="compare-cell compare-cell--head">Amarillo / naranja</div>
        ${metrics.map(metric => {
          const wp = records.filter(metric.wp).length;
          const yo = records.filter(metric.yo).length;
          return `
            <div class="compare-cell">${escapeHtml(metric.label)}</div>
            <div class="compare-cell"><div><strong>${pct(wp, records.length)}</strong><small>${wp} menciones</small></div></div>
            <div class="compare-cell"><div><strong>${pct(yo, records.length)}</strong><small>${yo} menciones</small></div></div>`;
        }).join("")}
      </div>
    `;
  }

  function renderVerbatims(targetId, records, field) {
    const target = $(targetId);
    const counts = countBy(records, field);
    const entries = entriesFromMap(counts).slice(0, 6);
    if (!entries.length) return empty(target);
    target.innerHTML = `<div class="verbatim-list">${entries.map((item, index) => `
      <div class="verbatim-item">
        <span class="verbatim-rank">${index + 1}</span>
        <span class="verbatim-text">${escapeHtml(item.label)}</span>
        <span class="verbatim-count">${item.count} ${item.count === 1 ? "mención" : "menciones"}</span>
      </div>`).join("")}</div>`;
  }

  function renderStateSummary(records) {
    const target = $("stateSummary");
    const states = unique(records.map(d => d.state));
    if (!states.length) return empty(target);
    const cards = states.map(state => {
      const subset = records.filter(d => d.state === state);
      const topColor = topCategory(subset, "preferredColor");
      return {
        state,
        n: subset.length,
        awareness: subset.filter(d => d.knowsColors === "Sí").length,
        influence: subset.filter(d => d.influence === "Muy influido").length,
        openness: subset.filter(d => d.switchDecision === "Sí").length,
        topColor
      };
    }).sort((a, b) => b.n - a.n);
    target.innerHTML = cards.map(card => `
      <article class="state-card">
        <h3>${escapeHtml(card.state)} <span>n=${card.n}</span></h3>
        <div class="state-card__metrics">
          <div class="state-mini"><strong>${pct(card.awareness, card.n)}</strong><span>conoce tonos</span></div>
          <div class="state-mini"><strong>${pct(card.influence, card.n)}</strong><span>muy influido</span></div>
          <div class="state-mini"><strong>${pct(card.openness, card.n)}</strong><span>aceptaría otro</span></div>
        </div>
        <div class="state-card__footer">Color principal: <strong>${escapeHtml(card.topColor.label)}</strong> (${pct(card.topColor.count, card.n)})</div>
      </article>
    `).join("");
  }

  function ratePill(count, total) {
    const rate = total ? count / total : 0;
    const cls = rate >= .7 ? "rate-pill--high" : rate < .45 ? "rate-pill--low" : "";
    return `<span class="rate-pill ${cls}">${pct(count, total)}</span>`;
  }

  function renderStoreTable(records) {
    const target = $("storeTableBody");
    const stores = unique(records.map(d => d.store)).map(store => {
      const subset = records.filter(d => d.store === store);
      const topColor = topCategory(subset, "preferredColor");
      const topAttribute = topCategory(subset, "attribute");
      return {
        store,
        state: subset[0]?.state || "",
        n: subset.length,
        awareness: subset.filter(d => d.knowsColors === "Sí").length,
        influence: subset.filter(d => d.influence === "Muy influido").length,
        openness: subset.filter(d => d.switchDecision === "Sí").length,
        topColor: topColor.label,
        topAttribute: topAttribute.label,
        avgAge: average(subset.map(d => d.age))
      };
    }).sort((a, b) => b.n - a.n || b.openness - a.openness || a.store.localeCompare(b.store, "es"));

    if (!stores.length) {
      target.innerHTML = '<tr><td colspan="9">No hay datos para la selección actual.</td></tr>';
      return;
    }

    target.innerHTML = stores.map(row => `
      <tr>
        <td><strong>${escapeHtml(row.store)}</strong></td>
        <td>${escapeHtml(row.state)}</td>
        <td><span class="n-badge">${row.n}</span></td>
        <td>${ratePill(row.awareness, row.n)}</td>
        <td>${ratePill(row.influence, row.n)}</td>
        <td>${ratePill(row.openness, row.n)}</td>
        <td>${escapeHtml(row.topColor)}</td>
        <td>${escapeHtml(row.topAttribute)}</td>
        <td>${number(row.avgAge, 1)}</td>
      </tr>
    `).join("");
  }

  
  function abbreviateStore(store) {
    return String(store || "").replace(/^Costcos+/i, "").trim();
  }

  function aggregateGeo(records) {
    const groups = new Map();
    records.forEach(record => {
      if (!Number.isFinite(record.lat) || !Number.isFinite(record.lon)) return;
      const key = record.state + "__" + record.store;
      if (!groups.has(key)) {
        groups.set(key, { store: record.store, state: record.state, latSum: 0, lonSum: 0, n: 0, records: [] });
      }
      const item = groups.get(key);
      item.latSum += Number(record.lat);
      item.lonSum += Number(record.lon);
      item.n += 1;
      item.records.push(record);
    });

    return [...groups.values()].map(item => {
      const openness = item.records.filter(d => d.switchDecision === "Sí").length;
      const awareness = item.records.filter(d => d.knowsColors === "Sí").length;
      const topColor = topCategory(item.records, "preferredColor").label;
      return {
        store: item.store,
        shortStore: abbreviateStore(item.store),
        state: item.state,
        lat: item.latSum / item.n,
        lon: item.lonSum / item.n,
        n: item.n,
        openness,
        awareness,
        opennessRate: item.n ? openness / item.n : 0,
        awarenessRate: item.n ? awareness / item.n : 0,
        topColor
      };
    }).sort((a, b) => b.n - a.n || a.store.localeCompare(b.store, "es"));
  }

  function getGeoBounds(points) {
    const items = points.filter(point => Number.isFinite(point.lat) && Number.isFinite(point.lon));
    if (!items.length) return null;
    let minLat = Math.min(...items.map(point => point.lat));
    let maxLat = Math.max(...items.map(point => point.lat));
    let minLon = Math.min(...items.map(point => point.lon));
    let maxLon = Math.max(...items.map(point => point.lon));
    const latSpan = Math.max(maxLat - minLat, 0.01);
    const lonSpan = Math.max(maxLon - minLon, 0.01);
    const latPad = Math.max(latSpan * 0.18, 0.6);
    const lonPad = Math.max(lonSpan * 0.18, 0.8);
    return {
      minLat: minLat - latPad,
      maxLat: maxLat + latPad,
      minLon: minLon - lonPad,
      maxLon: maxLon + lonPad
    };
  }

  function geoProject(lat, lon, bounds, width, height, padding = 44) {
    const usableWidth = width - padding * 2;
    const usableHeight = height - padding * 2;
    const x = padding + ((lon - bounds.minLon) / Math.max(bounds.maxLon - bounds.minLon, 0.0001)) * usableWidth;
    const y = height - padding - ((lat - bounds.minLat) / Math.max(bounds.maxLat - bounds.minLat, 0.0001)) * usableHeight;
    return { x, y };
  }

  function geoTicks(min, max, steps) {
    return Array.from({ length: steps + 1 }, (_, index) => min + ((max - min) * index / steps));
  }

  function stateCenters(points) {
    return unique(points.map(point => point.state)).map(state => {
      const subset = points.filter(point => point.state === state);
      return {
        state,
        lat: average(subset.map(point => point.lat)),
        lon: average(subset.map(point => point.lon)),
        n: subset.reduce((sum, point) => sum + point.n, 0)
      };
    });
  }

  function renderGeoPins(records) {
    const target = $("geoPinMap");
    if (!target) return;
    const points = aggregateGeo(records);
    if (!points.length) return empty(target);

    const width = 860;
    const height = 430;
    const bounds = getGeoBounds(points);
    const maxN = Math.max(...points.map(point => point.n));
    const states = stateCenters(points);

    const lonLines = geoTicks(bounds.minLon, bounds.maxLon, 4).map(value => {
      const { x } = geoProject(bounds.minLat, value, bounds, width, height);
      return '<line x1="' + x.toFixed(1) + '" y1="32" x2="' + x.toFixed(1) + '" y2="' + (height - 32) + '" />' +
        '<text x="' + x.toFixed(1) + '" y="22" text-anchor="middle">' + value.toFixed(1) + '°</text>';
    }).join("");

    const latLines = geoTicks(bounds.minLat, bounds.maxLat, 3).map(value => {
      const { y } = geoProject(value, bounds.minLon, bounds, width, height);
      return '<line x1="32" y1="' + y.toFixed(1) + '" x2="' + (width - 32) + '" y2="' + y.toFixed(1) + '" />' +
        '<text x="18" y="' + (y + 4).toFixed(1) + '" text-anchor="start">' + value.toFixed(1) + '°</text>';
    }).join("");

    const pins = points.map(point => {
      const projected = geoProject(point.lat, point.lon, bounds, width, height);
      const size = 10 + (point.n / Math.max(maxN, 1)) * 12;
      const color = stateColors[point.state] || "#0d6fb8";
      const label = escapeHtml(point.shortStore);
      const title = escapeHtml(point.store + ' · ' + point.state + ' · ' + point.n + ' encuestas · ' + pct(point.openness, point.n) + ' aceptaría otro color');
      return '<g transform="translate(' + projected.x.toFixed(1) + ' ' + projected.y.toFixed(1) + ')" class="geo-pin">' +
        '<title>' + title + '</title>' +
        '<path d="M0,-' + (size + 7).toFixed(1) + ' C' + (size * 0.78).toFixed(1) + ',-' + (size + 7).toFixed(1) + ' ' + size.toFixed(1) + ',-' + (size * 0.2).toFixed(1) + ' 0,' + (size + 10).toFixed(1) + ' C-' + size.toFixed(1) + ',-' + (size * 0.2).toFixed(1) + ' -' + (size * 0.78).toFixed(1) + ',-' + (size + 7).toFixed(1) + ' 0,-' + (size + 7).toFixed(1) + ' Z" fill="' + color + '" stroke="#ffffff" stroke-width="2" opacity="0.92"></path>' +
        '<circle cx="0" cy="-' + (size * 0.55).toFixed(1) + '" r="' + (size * 0.42).toFixed(1) + '" fill="#ffffff" opacity="0.95"></circle>' +
      '</g>';
    }).join("");

    const labels = states.map(state => {
      const projected = geoProject(state.lat, state.lon, bounds, width, height);
      return '<g class="geo-state-label"><rect x="' + (projected.x - 54).toFixed(1) + '" y="' + (projected.y - 16).toFixed(1) + '" width="108" height="28" rx="14"></rect>' +
        '<text x="' + projected.x.toFixed(1) + '" y="' + (projected.y + 4).toFixed(1) + '" text-anchor="middle">' + escapeHtml(state.state) + '</text></g>';
    }).join("");

    const legend = unique(points.map(point => point.state)).map(state => {
      const total = points.filter(point => point.state === state).reduce((sum, point) => sum + point.n, 0);
      return '<div class="geo-legend-item"><span class="geo-swatch" style="background:' + (stateColors[state] || '#0d6fb8') + '"></span><span>' + escapeHtml(state) + '</span><strong>' + total + '</strong></div>';
    }).join('');

    const storeCards = points.slice(0, 8).map(point =>
      '<div class="geo-store-item"><strong>' + escapeHtml(point.shortStore) + '</strong><span>' + escapeHtml(point.state) + '</span><small>' + number(point.n) + ' encuestas · ' + pct(point.openness, point.n) + ' apertura</small></div>'
    ).join('');

    target.innerHTML = '<div class="geo-map-wrap">' +
      '<svg class="geo-map" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Mapa georreferenciado de tiendas con pines por tienda">' +
        '<rect x="0" y="0" width="' + width + '" height="' + height + '" rx="20" fill="#f8fbfd"></rect>' +
        '<rect x="16" y="16" width="' + (width - 32) + '" height="' + (height - 32) + '" rx="18" fill="#ffffff" stroke="#dbe4ec"></rect>' +
        '<g class="geo-grid-lines">' + lonLines + latLines + '</g>' +
        '<g class="geo-state-layer">' + labels + '</g>' +
        '<g class="geo-pin-layer">' + pins + '</g>' +
      '</svg>' +
      '<div class="geo-note">Cada pin representa una tienda; el tamaño del pin crece con el número de entrevistas incluidas por los filtros activos.</div>' +
      '<div class="geo-legend">' + legend + '</div>' +
      '<div class="geo-store-list">' + storeCards + '</div>' +
    '</div>';
  }

  function renderGeoHeat(records) {
    const target = $("geoHeatMap");
    if (!target) return;
    const points = aggregateGeo(records);
    if (!points.length) return empty(target);

    const width = 860;
    const height = 430;
    const bounds = getGeoBounds(points);
    const maxN = Math.max(...points.map(point => point.n));
    const states = stateCenters(points);

    const lonLines = geoTicks(bounds.minLon, bounds.maxLon, 4).map(value => {
      const { x } = geoProject(bounds.minLat, value, bounds, width, height);
      return '<line x1="' + x.toFixed(1) + '" y1="32" x2="' + x.toFixed(1) + '" y2="' + (height - 32) + '" />';
    }).join("");

    const latLines = geoTicks(bounds.minLat, bounds.maxLat, 3).map(value => {
      const { y } = geoProject(value, bounds.minLon, bounds, width, height);
      return '<line x1="32" y1="' + y.toFixed(1) + '" x2="' + (width - 32) + '" y2="' + y.toFixed(1) + '" />';
    }).join("");

    const heat = points.map(point => {
      const projected = geoProject(point.lat, point.lon, bounds, width, height);
      const scale = point.n / Math.max(maxN, 1);
      const outer = 34 + scale * 36;
      const inner = 18 + scale * 20;
      return '<g>' +
        '<circle cx="' + projected.x.toFixed(1) + '" cy="' + projected.y.toFixed(1) + '" r="' + outer.toFixed(1) + '" fill="rgba(231,169,47,0.35)"></circle>' +
        '<circle cx="' + projected.x.toFixed(1) + '" cy="' + projected.y.toFixed(1) + '" r="' + inner.toFixed(1) + '" fill="rgba(210,38,48,0.48)"></circle>' +
      '</g>';
    }).join("");

    const centers = points.map(point => {
      const projected = geoProject(point.lat, point.lon, bounds, width, height);
      return '<g class="geo-center-dot"><title>' + escapeHtml(point.store + ' · ' + point.n + ' encuestas') + '</title><circle cx="' + projected.x.toFixed(1) + '" cy="' + projected.y.toFixed(1) + '" r="4.5" fill="#0f172a" opacity="0.75"></circle></g>';
    }).join("");

    const labels = states.map(state => {
      const projected = geoProject(state.lat, state.lon, bounds, width, height);
      return '<text class="geo-state-text" x="' + projected.x.toFixed(1) + '" y="' + (projected.y - 18).toFixed(1) + '" text-anchor="middle">' + escapeHtml(state.state) + '</text>';
    }).join("");

    target.innerHTML = '<div class="geo-map-wrap">' +
      '<svg class="geo-map" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="Mapa de calor de entrevistas por tienda">' +
        '<defs><filter id="heatBlur"><feGaussianBlur stdDeviation="18"></feGaussianBlur></filter></defs>' +
        '<rect x="0" y="0" width="' + width + '" height="' + height + '" rx="20" fill="#f8fbfd"></rect>' +
        '<rect x="16" y="16" width="' + (width - 32) + '" height="' + (height - 32) + '" rx="18" fill="#ffffff" stroke="#dbe4ec"></rect>' +
        '<g class="geo-grid-lines">' + lonLines + latLines + '</g>' +
        '<g filter="url(#heatBlur)" class="geo-heat-layer">' + heat + '</g>' +
        '<g>' + centers + '</g>' +
        '<g>' + labels + '</g>' +
      '</svg>' +
      '<div class="geo-note">La intensidad del mapa refleja la concentración de encuestas usando las coordenadas de latitud y longitud capturadas en la base.</div>' +
      '<div class="heat-legend"><span>Baja concentración</span><div class="heat-legend__bar"></div><span>Alta concentración</span></div>' +
    '</div>';
  }

  function renderAll() {
    const records = getFilteredRecords();
    renderActiveFilters(records);
    renderKpis(records);
    renderInsights(records);
    renderFunnel(records);

    renderBar("chartState", entriesFromMap(countBy(records, "state")), { denominator: records.length });
    renderDonut("chartDecision", entriesFromMap(countBy(records, "switchDecision"), ["Sí", "No"]), { colorMap: yesNoColors, centerLabel: "encuestas" });
    renderBar("chartPreferredOverview", entriesFromMap(countBy(records, "preferredColor")), { denominator: records.length, maxItems: 7, colorMap: colorColors });

    renderDonut("chartBuyer", entriesFromMap(countBy(records, "buyer"), ["Yo", "Ambos", "Otra persona"]), { centerLabel: "encuestas" });
    renderDonut("chartGender", entriesFromMap(countBy(records, "gender"), ["Mujer", "Hombre"]), { centerLabel: "encuestas" });
    renderVerticalBars("chartAge", entriesFromMap(countBy(records, "ageGroup"), ["18–24", "25–34", "35–44", "45–54", "55–64", "65+"]));
    renderBar("chartFrequency", entriesFromMap(countBy(records, "frequency"), ["Semanal", "Quincenal", "Mensual", "Ocasional"]), { denominator: records.length });
    renderBar("chartAttribute", entriesFromMap(countBy(records, "attribute")), { denominator: records.length, maxItems: 10 });

    renderDonut("chartAwareness", entriesFromMap(countBy(records, "knowsColors"), ["Sí", "No"]), { colorMap: yesNoColors, centerLabel: "encuestas" });
    renderDonut("chartInfluence", entriesFromMap(countBy(records, "influence"), ["Muy influido", "Poco influido", "Me es igual"]), { centerLabel: "encuestas" });

    const awareRecords = records.filter(d => d.knowsColors === "Sí");
    renderBar("chartKnownColors", entriesFromMap(countMulti(awareRecords, "knownColors"), ["Amarillo", "Blanco", "Rosa", "Naranja", "Negro", "Crema"]), {
      denominator: awareRecords.length,
      caption: `Base: ${awareRecords.length} personas que conocen la diversidad de tonos. Respuesta múltiple.`,
      colorMap: colorColors
    });
    renderBar("chartCauses", entriesFromMap(countMulti(awareRecords, "causeThemes")), {
      denominator: awareRecords.length,
      maxItems: 10,
      caption: "Respuesta múltiple codificada; la suma puede superar 100%."
    });
    renderBar("chartPreferred", entriesFromMap(countBy(records, "preferredColor")), { denominator: records.length, maxItems: 10, colorMap: colorColors });

    renderStackedRows("chartOpennessByColor", records, d => d.preferredColor, d => d.switchDecision, {
      categories: ["Sí", "No"],
      colorMap: yesNoColors,
      minN: 2,
      maxGroups: 8,
      caption: "Se muestran preferencias con al menos 2 entrevistas."
    });
    renderStackedRows("chartColorByAge", records, d => d.ageGroup, d => mainColor(d.preferredColor), {
      groupOrder: ["18–24", "25–34", "35–44", "45–54", "55–64", "65+"],
      categories: ["Amarillo", "Blanco", "Rosa", "Naranja", "Otros"],
      colorMap: colorColors
    });

    renderPerceptionComparison(records);
    renderDonut("chartWPSentiment", entriesFromMap(countBy(records, "whitePinkSentiment"), ["Positiva", "Neutral / desconocimiento", "Negativa", "Mixta"]), { colorMap: sentimentColors, centerLabel: "respuestas" });
    renderBar("chartWPThemes", entriesFromMap(countMulti(records, "whitePinkThemes")), { denominator: records.length, maxItems: 8, caption: "Una respuesta puede contener más de un tema." });
    renderVerbatims("wpVerbatims", records, "whitePinkRaw");

    renderDonut("chartYOSentiment", entriesFromMap(countBy(records, "yellowOrangeSentiment"), ["Positiva", "Neutral / desconocimiento", "Negativa", "Mixta"]), { colorMap: sentimentColors, centerLabel: "respuestas" });
    renderBar("chartYOThemes", entriesFromMap(countMulti(records, "yellowOrangeThemes")), { denominator: records.length, maxItems: 8, caption: "Una respuesta puede contener más de un tema." });
    renderVerbatims("yoVerbatims", records, "yellowOrangeRaw");

    renderStateSummary(records);
    renderGeoPins(records);
    renderGeoHeat(records);
    renderStackedRows("chartColorByState", records, d => d.state, d => mainColor(d.preferredColor), {
      categories: ["Amarillo", "Blanco", "Rosa", "Naranja", "Otros"],
      colorMap: colorColors
    });
    renderStoreTable(records);
  }

  function resetFilters() {
    stateFilter.value = "";
    updateStoreOptions();
    storeFilter.value = "";
    decisionFilter.value = "";
    genderFilter.value = "";
    ageMinInput.value = absoluteMinAge;
    ageMaxInput.value = absoluteMaxAge;
    renderAll();
  }

  function exportCsv() {
    const records = getFilteredRecords();
    const columns = [
      ["Estado", "state"],
      ["Tienda", "store"],
      ["Fecha", "date"],
      ["Responsable de compra", "buyer"],
      ["Edad", "age"],
      ["Rango de edad", "ageGroup"],
      ["Sexo", "gender"],
      ["Frecuencia", "frequency"],
      ["Atributo principal", "attribute"],
      ["Conoce tonos", "knowsColors"],
      ["Tonos conocidos", record => record.knownColors.join(", ")],
      ["Causas atribuidas", record => record.causeThemes.join(", ")],
      ["Influencia del color", "influence"],
      ["Color elegido", "preferredColorRaw"],
      ["Percepción blanco/rosa", "whitePinkRaw"],
      ["Percepción amarillo/naranja", "yellowOrangeRaw"],
      ["Aceptaría otro color", "switchDecision"]
    ];
    const quote = value => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const lines = [
      columns.map(([label]) => quote(label)).join(","),
      ...records.map(record => columns.map(([, key]) => quote(typeof key === "function" ? key(record) : record[key])).join(","))
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pilgrims_encuestas_filtradas_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  stateFilter.addEventListener("change", () => {
    updateStoreOptions();
    renderAll();
  });
  [storeFilter, decisionFilter, genderFilter].forEach(control => control.addEventListener("change", renderAll));
  [ageMinInput, ageMaxInput].forEach(control => {
    control.addEventListener("change", renderAll);
    control.addEventListener("keyup", event => { if (event.key === "Enter") renderAll(); });
  });
  $("resetFilters").addEventListener("click", resetFilters);
  $("exportCsv").addEventListener("click", exportCsv);

  setHero();
  populateFilters();
  renderAll();
})();
