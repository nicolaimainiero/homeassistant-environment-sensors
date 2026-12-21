(() => {
  "use strict";

  const BaseElement = typeof HTMLElement !== "undefined" ? HTMLElement : class {};
  const CARD_TAG = "room-climate-card";
  const EDITOR_TAG = "room-climate-card-editor";
  const PERIODS = [24, 168, 720];
  let instanceCounter = 0;

  const icons = {
    temperature: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14.8V5a2 2 0 1 1 4 0v9.8a4 4 0 1 1-4 0Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M12 8v8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="18" r="1.5" fill="currentColor"/></svg>`,
    humidity: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.2 6 11a6 6 0 0 1-12 0c0-4.8 6-11 6-11Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 15.5c.5 1.3 1.5 2 3 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
    room: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-6h6v6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    refresh: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    check: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
    warning: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2.8 20h18.4L12 3Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 9v5m0 3v.1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  };

  function escapeHtml(value) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");
  }

  function finiteNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }

  function average(values) {
    if (!values.length) return null;
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  }

  function normalizeUnit(unit) {
    return String(unit || "")
      .trim()
      .toLowerCase()
      .replaceAll(" ", "")
      .replace("°", "");
  }

  function convertTemperature(value, fromUnit, toUnit = "°C") {
    const number = finiteNumber(value);
    if (number === null) return null;
    const from = normalizeUnit(fromUnit) || "c";
    const to = normalizeUnit(toUnit) || "c";
    let celsius;
    if (["c", "celsius"].includes(from)) celsius = number;
    else if (["f", "fahrenheit"].includes(from)) celsius = ((number - 32) * 5) / 9;
    else if (["k", "kelvin"].includes(from)) celsius = number - 273.15;
    else return null;

    if (["c", "celsius"].includes(to)) return celsius;
    if (["f", "fahrenheit"].includes(to)) return (celsius * 9) / 5 + 32;
    if (["k", "kelvin"].includes(to)) return celsius + 273.15;
    return null;
  }

  function getSensorKind(state) {
    if (!state) return null;
    const attributes = state.attributes || {};
    const deviceClass = String(
      state.device_class || attributes.device_class || state.original_device_class || "",
    ).toLowerCase();
    if (deviceClass === "temperature") return "temperature";
    if (deviceClass === "humidity") return "humidity";

    const unit = normalizeUnit(attributes.unit_of_measurement);
    if (["c", "f", "k", "celsius", "fahrenheit", "kelvin"].includes(unit)) {
      return "temperature";
    }
    if (["%", "pct", "percent", "prozent"].includes(unit)) return "humidity";

    const name = `${state.entity_id || ""} ${attributes.friendly_name || ""}`;
    if (/luftfeucht|feuchtigkeit|humidity|humid/i.test(name)) return "humidity";
    if (/temperatur|temperature|temp/i.test(name)) return "temperature";
    return null;
  }

  function explicitEntityIds(config, kind) {
    const value = config[`${kind}_entity`] ?? config.entities?.[kind];
    return (Array.isArray(value) ? value : [value]).filter(
      (entityId) => typeof entityId === "string" && entityId.trim(),
    );
  }

  function normalizeText(value) {
    return String(value || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
  }

  /**
   * Resolve entities through the area, entity and device registries. Explicit
   * entities always win and also work when registry access is unavailable.
   */
  function discoverSensors(hass, config, registries = {}) {
    const explicit = {
      temperature: explicitEntityIds(config, "temperature"),
      humidity: explicitEntityIds(config, "humidity"),
    };
    const result = {
      temperature: new Set(explicit.temperature),
      humidity: new Set(explicit.humidity),
      areaName: "",
    };
    const areaValue = config.area || config.area_id || "";
    const areas = Array.isArray(registries.areas) ? registries.areas : [];
    const area = areas.find(
      (item) => item.area_id === areaValue || String(item.name || "").toLowerCase() === String(areaValue).toLowerCase(),
    );
    const areaId = area?.area_id || areaValue;
    result.areaName = area?.name || "";

    const devices = new Map(
      (Array.isArray(registries.devices) ? registries.devices : []).map((device) => [device.id, device]),
    );
    const entityRegistry = Array.isArray(registries.entities)
      ? registries.entities
      : Array.isArray(registries.entityRegistry)
        ? registries.entityRegistry
        : [];
    const states = hass?.states || {};
    let usedRegistry = false;

    for (const entry of entityRegistry) {
      if (!entry?.entity_id || entry.disabled_by) continue;
      const device = devices.get(entry.device_id);
      const entryAreaId = entry.area_id || device?.area_id;
      if (areaId && entryAreaId !== areaId) continue;
      if (!areaId && !entryAreaId) continue;

      const state = states[entry.entity_id];
      const kind = getSensorKind(state) || getSensorKind(entry);
      if (kind && result[kind] && !explicit[kind].length) {
        result[kind].add(entry.entity_id);
        usedRegistry = true;
      }
    }

    // Some installations expose area_id directly on state attributes. This is
    // a useful fallback for restricted registry connections and simple demos.
    if (areaId && !usedRegistry) {
      for (const [entityId, state] of Object.entries(states)) {
        if (!entityId.startsWith("sensor.") || state.attributes?.area_id !== areaId) continue;
        const kind = getSensorKind(state);
        if (kind && result[kind] && !explicit[kind].length) result[kind].add(entityId);
      }
    }

    // Last resort for a restricted connection: match a normalized area name
    // against entity names. Registry-based discovery remains the primary path.
    if (!usedRegistry && areaValue && !entityRegistry.length) {
      const areaToken = normalizeText(area?.name || areaValue);
      if (areaToken) {
        for (const [entityId, state] of Object.entries(states)) {
          if (!entityId.startsWith("sensor.")) continue;
          const haystack = normalizeText(`${entityId} ${state.attributes?.friendly_name || ""}`);
          if (!haystack.includes(areaToken)) continue;
          const kind = getSensorKind(state);
          if (kind && result[kind] && !explicit[kind].length) result[kind].add(entityId);
        }
      }
    }

    return {
      temperature: [...result.temperature].sort(),
      humidity: [...result.humidity].sort(),
      areaName: result.areaName,
    };
  }

  function readStateValue(state, kind, targetUnit, fallbackUnit) {
    if (!state) return null;
    const value = finiteNumber(state.state);
    if (value === null) return null;
    if (kind === "temperature") {
      const unit = convertTemperature(
        value,
        state.attributes?.unit_of_measurement || fallbackUnit || "°C",
        targetUnit || "°C",
      );
      return unit;
    }
    if (kind === "humidity") return value;
    return null;
  }

  function normalizeHistoryResponse(response, entityIds) {
    const result = {};
    const rows = Array.isArray(response) ? response : Array.isArray(response?.data) ? response.data : [];
    rows.forEach((states, index) => {
      if (!Array.isArray(states)) return;
      const entityId = states.find((state) => state?.entity_id)?.entity_id || entityIds[index];
      if (entityId) result[entityId] = states;
    });
    return result;
  }

  function downsample(points, maxPoints) {
    if (points.length <= maxPoints) return points;
    const result = [];
    for (let index = 0; index < maxPoints; index += 1) {
      const sourceIndex = Math.round((index * (points.length - 1)) / (maxPoints - 1));
      result.push(points[sourceIndex]);
    }
    return result;
  }

  /**
   * Sample and forward-fill each sensor, then average sensors of the same kind.
   * This keeps the chart meaningful when a room has more than one sensor.
   */
  function buildSeries(
    historyByEntity,
    entityIds,
    kind,
    startMs,
    endMs,
    targetUnit,
    currentStates = {},
    maxPoints = 64,
  ) {
    const sensorPoints = entityIds
      .map((entityId) => {
        const current = currentStates[entityId];
        const fallbackUnit = current?.attributes?.unit_of_measurement;
        const states = [...(historyByEntity[entityId] || [])];
        if (current) states.push(current);
        const points = states
          .map((state) => {
            const time = Date.parse(state.last_changed || state.last_updated || "");
            const value = readStateValue(state, kind, targetUnit, fallbackUnit);
            return Number.isFinite(time) && value !== null ? { time, value } : null;
          })
          .filter(Boolean)
          .sort((a, b) => a.time - b.time);
        return points;
      })
      .filter((points) => points.length);

    if (!sensorPoints.length) return [];
    const duration = Math.max(1, endMs - startMs);
    const sampleCount = Math.min(maxPoints, Math.max(2, Math.ceil(duration / 3600000) + 1));
    const pointers = sensorPoints.map(() => 0);
    const series = [];

    for (let index = 0; index < sampleCount; index += 1) {
      const time = startMs + (duration * index) / (sampleCount - 1);
      const values = [];
      sensorPoints.forEach((points, sensorIndex) => {
        while (pointers[sensorIndex] < points.length && points[pointers[sensorIndex]].time <= time) {
          pointers[sensorIndex] += 1;
        }
        if (pointers[sensorIndex] > 0) values.push(points[pointers[sensorIndex] - 1].value);
      });
      if (values.length) series.push({ time, value: average(values) });
    }

    if (!series.length) {
      return downsample(
        sensorPoints.flat().sort((a, b) => a.time - b.time),
        maxPoints,
      );
    }
    return series;
  }

  function normalizeRange(value, fallback) {
    if (Array.isArray(value) && value.length >= 2) {
      const min = finiteNumber(value[0]);
      const max = finiteNumber(value[1]);
      if (min !== null && max !== null && min <= max) return [min, max];
    }
    if (value && typeof value === "object") {
      const min = finiteNumber(value.min);
      const max = finiteNumber(value.max);
      if (min !== null && max !== null && min <= max) return [min, max];
    }
    return fallback;
  }

  function getComfortStatus(temperature, humidity, config = {}) {
    const temperatureRange = normalizeRange(config.comfort_temperature, [18, 24]);
    const humidityRange = normalizeRange(config.comfort_humidity, [40, 60]);
    const issues = [];
    if (temperature !== null && temperature !== undefined) {
      if (temperature < temperatureRange[0]) issues.push("Zu kalt");
      else if (temperature > temperatureRange[1]) issues.push("Zu warm");
    }
    if (humidity !== null && humidity !== undefined) {
      if (humidity < humidityRange[0]) issues.push("Zu trocken");
      else if (humidity > humidityRange[1]) issues.push("Zu feucht");
    }
    if (issues.length) {
      return { label: issues.join(" · "), tone: "warning", icon: icons.warning };
    }
    if ((temperature === null || temperature === undefined) && (humidity === null || humidity === undefined)) {
      return { label: "Keine Daten", tone: "neutral", icon: icons.warning };
    }
    if (temperature === null || temperature === undefined || humidity === null || humidity === undefined) {
      return { label: "Teilweise erfasst", tone: "neutral", icon: icons.warning };
    }
    return { label: "Wohlfühlklima", tone: "good", icon: icons.check };
  }

  function formatNumber(value, maximumFractionDigits = 1) {
    if (value === null || value === undefined || !Number.isFinite(value)) return "—";
    return new Intl.NumberFormat("de-DE", { maximumFractionDigits }).format(value);
  }

  function formatPeriod(hours) {
    if (hours === 24) return "24 Stunden";
    if (hours === 168) return "7 Tage";
    if (hours === 720) return "30 Tage";
    return `${hours} Stunden`;
  }

  function formatDate(time, hours, includeYear = false) {
    const options = hours <= 24
      ? { hour: "2-digit", minute: "2-digit" }
      : { day: "2-digit", month: "2-digit", ...(includeYear ? { year: "numeric" } : {}) };
    return new Intl.DateTimeFormat("de-DE", options).format(new Date(time));
  }

  function relativeTime(value) {
    const time = Date.parse(value || "");
    if (!Number.isFinite(time)) return "";
    const seconds = Math.max(0, Math.round((Date.now() - time) / 1000));
    if (seconds < 60) return "gerade eben";
    if (seconds < 3600) return `vor ${Math.floor(seconds / 60)} Min.`;
    if (seconds < 86400) return `vor ${Math.floor(seconds / 3600)} Std.`;
    return formatDate(time, 168, true);
  }

  function makeScale(series, current, kind) {
    const values = series.map((point) => point.value);
    if (current !== null && current !== undefined) values.push(current);
    if (!values.length) return null;
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (kind === "humidity") {
      min = Math.max(0, min - 5);
      max = Math.min(100, max + 5);
    } else {
      const padding = Math.max(0.5, (max - min) * 0.15);
      min -= padding;
      max += padding;
    }
    if (max - min < 0.1) {
      min -= 0.5;
      max += 0.5;
    }
    return { min, max };
  }

  function sparkline(series, color, id) {
    if (!series.length) return `<div class="spark-empty">Verlauf wird gesucht</div>`;
    const width = 240;
    const height = 58;
    const values = series.map((point) => point.value);
    let min = Math.min(...values);
    let max = Math.max(...values);
    if (max - min < 0.01) {
      min -= 0.5;
      max += 0.5;
    } else {
      const padding = (max - min) * 0.12;
      min -= padding;
      max += padding;
    }
    const start = series[0].time;
    const end = series[series.length - 1].time || start + 1;
    const points = series.map((point) => ({
      x: 4 + ((point.time - start) / Math.max(1, end - start)) * (width - 8),
      y: 5 + ((max - point.value) / (max - min)) * (height - 10),
    }));
    const line = points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
    const area = `${line} L${points[points.length - 1].x.toFixed(2)},${height} L${points[0].x.toFixed(2)},${height} Z`;
    return `<svg class="sparkline" viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="spark-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#spark-${id})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`;
  }

  function chartSvg(temperatureSeries, humiditySeries, temperature, humidity, temperatureUnit, startMs, endMs, id) {
    if (!temperatureSeries.length && !humiditySeries.length) return "";
    const width = 640;
    const height = 206;
    const left = 43;
    const right = 45;
    const top = 17;
    const bottom = 31;
    const plotWidth = width - left - right;
    const plotHeight = height - top - bottom;
    const tempScale = makeScale(temperatureSeries, temperature, "temperature");
    const humScale = makeScale(humiditySeries, humidity, "humidity");
    const x = (time) => left + ((time - startMs) / Math.max(1, endMs - startMs)) * plotWidth;
    const y = (value, scale) => top + ((scale.max - value) / (scale.max - scale.min)) * plotHeight;
    const grid = [0, 1, 2, 3].map((index) => {
      const lineY = top + (plotHeight * index) / 3;
      const tempValue = tempScale ? tempScale.max - ((tempScale.max - tempScale.min) * index) / 3 : null;
      const humValue = humScale ? humScale.max - ((humScale.max - humScale.min) * index) / 3 : null;
      return `<line x1="${left}" y1="${lineY}" x2="${width - right}" y2="${lineY}" class="grid-line"/><text x="${left - 8}" y="${lineY + 4}" text-anchor="end" class="axis-label">${tempValue === null ? "" : escapeHtml(formatNumber(tempValue, 0))}</text><text x="${width - right + 8}" y="${lineY + 4}" class="axis-label">${humValue === null ? "" : escapeHtml(formatNumber(humValue, 0))}</text>`;
    }).join("");

    const makeLine = (series, scale, color, gradientId) => {
      if (!series.length || !scale) return "";
      const points = series.map((point) => ({ x: x(point.time), y: y(point.value, scale) }));
      const line = points.map((point, index) => `${index ? "L" : "M"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
      const area = `${line} L${points[points.length - 1].x.toFixed(2)},${top + plotHeight} L${points[0].x.toFixed(2)},${top + plotHeight} Z`;
      const last = points[points.length - 1];
      return `<defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".16"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#${gradientId})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${last.x}" cy="${last.y}" r="4" fill="${color}" stroke="var(--card-background-color, #fff)" stroke-width="2"/>`;
    };

    return `<svg class="history-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Temperatur- und Luftfeuchtigkeitsverlauf">${grid}${makeLine(temperatureSeries, tempScale, "#ef8354", `temp-fill-${id}`)}${makeLine(humiditySeries, humScale, "#35b8b2", `hum-fill-${id}`)}<text x="${left}" y="${height - 7}" class="axis-label">${escapeHtml(endMs - startMs <= 86400000 ? "vor 24 Std." : formatDate(startMs, 168))}</text><text x="${width - right}" y="${height - 7}" text-anchor="end" class="axis-label">${escapeHtml(endMs - startMs <= 86400000 ? "jetzt" : formatDate(endMs, 168))}</text><text x="${left - 8}" y="10" text-anchor="end" class="axis-unit">${escapeHtml(temperatureUnit)}</text><text x="${width - right + 8}" y="10" class="axis-unit">%</text></svg>`;
  }

  const cardStyles = `
    :host { display: block; }
    * { box-sizing: border-box; }
    ha-card {
      display: block; height: 100%; overflow: hidden; padding: 22px;
      color: var(--primary-text-color, #26332f);
      background: var(--card-background-color, #fff);
      border: 1px solid var(--divider-color, rgba(38, 51, 47, .09));
      border-radius: 22px; box-shadow: var(--ha-card-box-shadow, 0 8px 30px rgba(31, 45, 40, .07));
      font-family: var(--paper-font-body1_-_font-family, var(--primary-font-family, inherit));
    }
    button, input, select { font: inherit; }
    .header { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; }
    .heading { min-width: 0; }
    .eyebrow { display: flex; align-items: center; gap: 7px; color: var(--secondary-text-color, #78847f); font-size: 10px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
    .eyebrow svg, .room-icon svg { width: 16px; height: 16px; }
    h2 { margin: 7px 0 3px; font-size: 23px; line-height: 1.15; letter-spacing: -.025em; font-weight: 650; }
    .subtitle { margin: 0; color: var(--secondary-text-color, #78847f); font-size: 12px; line-height: 1.4; }
    .header-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .status { display: inline-flex; align-items: center; gap: 5px; padding: 7px 10px; border-radius: 999px; font-size: 11px; font-weight: 650; white-space: nowrap; }
    .status svg { width: 14px; height: 14px; }
    .status.good { color: #247a5b; background: rgba(60, 160, 120, .12); }
    .status.warning { color: #a76632; background: rgba(239, 131, 84, .13); }
    .status.neutral { color: var(--secondary-text-color, #78847f); background: rgba(120, 132, 127, .12); }
    .icon-button { display: grid; place-items: center; width: 32px; height: 32px; padding: 0; color: var(--secondary-text-color, #78847f); background: transparent; border: 1px solid var(--divider-color, rgba(38, 51, 47, .12)); border-radius: 50%; cursor: pointer; }
    .icon-button:hover { color: var(--primary-text-color, #26332f); background: rgba(120, 132, 127, .1); }
    .icon-button svg { width: 16px; height: 16px; }
    .notice { display: flex; gap: 8px; align-items: flex-start; margin-top: 15px; padding: 10px 12px; border-radius: 10px; font-size: 12px; line-height: 1.45; }
    .notice svg { flex: 0 0 auto; width: 16px; height: 16px; margin-top: 1px; }
    .notice.warning { color: #9a6336; background: rgba(239, 131, 84, .09); }
    .notice.error { color: #a44b4b; background: rgba(190, 80, 80, .09); }
    .metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 20px; }
    .metric { position: relative; min-width: 0; padding: 16px; overflow: hidden; border: 1px solid transparent; border-radius: 16px; }
    .metric.temperature { background: rgba(239, 131, 84, .085); border-color: rgba(239, 131, 84, .13); }
    .metric.humidity { background: rgba(53, 184, 178, .085); border-color: rgba(53, 184, 178, .14); }
    .metric-label { display: flex; align-items: center; gap: 7px; color: var(--secondary-text-color, #78847f); font-size: 12px; font-weight: 600; }
    .metric-label svg { width: 17px; height: 17px; }
    .temperature .metric-label { color: #c76c43; }
    .humidity .metric-label { color: #268f8b; }
    .sensor-count { margin-left: auto; font-size: 10px; font-weight: 500; opacity: .8; }
    .value-row { display: flex; align-items: baseline; gap: 5px; margin-top: 10px; }
    .value { font-size: clamp(30px, 5vw, 42px); font-weight: 650; letter-spacing: -.055em; line-height: 1; }
    .unit { font-size: 16px; font-weight: 500; opacity: .65; }
    .metric-bottom { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 20px; margin-top: 9px; }
    .trend { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; }
    .trend.up { color: #c76c43; }
    .trend.down { color: #388ba0; }
    .trend.flat { color: var(--secondary-text-color, #78847f); }
    .sensor-name { overflow: hidden; color: var(--secondary-text-color, #78847f); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
    .sparkline { display: block; width: 100%; height: 52px; margin-top: 10px; overflow: visible; }
    .spark-empty { display: grid; place-items: center; height: 52px; margin-top: 10px; color: var(--secondary-text-color, #78847f); font-size: 11px; opacity: .75; }
    .history-section { margin-top: 21px; padding-top: 18px; border-top: 1px solid var(--divider-color, rgba(38, 51, 47, .1)); }
    .history-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    h3 { margin: 0; font-size: 14px; font-weight: 650; }
    .history-header p { margin: 3px 0 0; color: var(--secondary-text-color, #78847f); font-size: 11px; }
    .period-switch { display: flex; padding: 3px; background: rgba(120, 132, 127, .09); border-radius: 9px; }
    .period-button { padding: 5px 8px; color: var(--secondary-text-color, #78847f); background: transparent; border: 0; border-radius: 6px; cursor: pointer; font-size: 10px; font-weight: 600; }
    .period-button.active { color: var(--primary-text-color, #26332f); background: var(--card-background-color, #fff); box-shadow: 0 1px 4px rgba(31, 45, 40, .1); }
    .legend { display: flex; gap: 15px; margin: 15px 0 2px; color: var(--secondary-text-color, #78847f); font-size: 10px; }
    .legend span { display: inline-flex; align-items: center; gap: 5px; }
    .legend-dot { width: 7px; height: 7px; border-radius: 50%; }
    .legend-dot.temperature { background: #ef8354; }
    .legend-dot.humidity { background: #35b8b2; }
    .history-chart { display: block; width: 100%; height: auto; min-height: 145px; overflow: visible; }
    .grid-line { stroke: var(--divider-color, rgba(38, 51, 47, .1)); stroke-width: 1; stroke-dasharray: 3 5; }
    .axis-label, .axis-unit { fill: var(--secondary-text-color, #78847f); font-size: 9px; }
    .axis-unit { font-weight: 700; }
    .chart-message { display: grid; place-items: center; min-height: 145px; color: var(--secondary-text-color, #78847f); font-size: 12px; text-align: center; }
    .footer { display: flex; justify-content: space-between; gap: 10px; margin-top: 13px; color: var(--secondary-text-color, #78847f); font-size: 10px; }
    .footer span:last-child { text-align: right; }
    @media (max-width: 420px) {
      ha-card { padding: 17px; border-radius: 18px; }
      .header { flex-wrap: wrap; }
      .header-actions { width: 100%; justify-content: space-between; }
      .metrics { gap: 8px; }
      .metric { padding: 13px; }
      .value { font-size: 32px; }
      .sensor-name { display: none; }
      .history-header { align-items: flex-start; flex-direction: column; }
      .period-switch { align-self: stretch; justify-content: space-between; }
      .period-button { flex: 1; }
      .footer { flex-direction: column; }
      .footer span:last-child { text-align: left; }
    }
    @media (prefers-color-scheme: dark) {
      .status.good { color: #79d6ac; background: rgba(60, 160, 120, .16); }
      .temperature .metric-label { color: #f2a183; }
      .humidity .metric-label { color: #79d6d1; }
      .period-button.active { background: rgba(255, 255, 255, .1); }
    }
  `;

  class RoomClimateCard extends BaseElement {
    constructor() {
      super();
      this._config = {};
      this._configReady = false;
      this._configError = "";
      this._hass = null;
      this._sensorIds = { temperature: [], humidity: [] };
      this._areaName = "";
      this._history = { temperature: [], humidity: [] };
      this._historyLoading = false;
      this._historyError = "";
      this._historyKey = "";
      this._historyRequest = 0;
      this._discoveryLoading = false;
      this._discoveryError = "";
      this._discoveryKey = "";
      this._discoveryRequest = 0;
      this._periodHours = 24;
      this._instanceId = ++instanceCounter;
      if (this.attachShadow) {
        this.attachShadow({ mode: "open" });
        this.shadowRoot.addEventListener("click", (event) => this._onClick(event));
      }
    }

    getConfigElement() {
      return document.createElement(EDITOR_TAG);
    }

    static getStubConfig() {
      return { name: "Raumklima", history_hours: 24 };
    }

    setConfig(config) {
      if (!config || typeof config !== "object") throw new Error("Ungültige Kartenkonfiguration");
      const hasArea = Boolean(config.area || config.area_id);
      const hasExplicit = Boolean(
        explicitEntityIds(config, "temperature").length || explicitEntityIds(config, "humidity").length,
      );
      this._configError = !hasArea && !hasExplicit
        ? "Wähle eine Area oder trage mindestens eine Sensor-Entity ein."
        : "";
      this._config = { ...config };
      this._configReady = true;
      this._periodHours = PERIODS.includes(Number(config.history_hours)) ? Number(config.history_hours) : 24;
      this._sensorIds = {
        temperature: explicitEntityIds(config, "temperature"),
        humidity: explicitEntityIds(config, "humidity"),
      };
      this._areaName = "";
      this._history = { temperature: [], humidity: [] };
      this._historyKey = "";
      this._historyError = "";
      this._discoveryKey = "";
      this._discoveryError = "";
      this._discoveryRequest += 1;
      this._render();
      if (this._hass && !this._configError) this._discover(true);
    }

    set hass(hass) {
      this._hass = hass;
      if (!this._configReady) return;
      const key = this._getDiscoveryKey();
      if (!this._configError && key !== this._discoveryKey && !this._discoveryLoading) this._discover();
      this._render();
    }

    getCardSize() {
      return 6;
    }

    getGridOptions() {
      return { columns: 12, rows: 6, min_columns: 4, min_rows: 4 };
    }

    connectedCallback() {
      this._render();
      if (this._configReady && this._hass && !this._configError) this._discover(true);
    }

    disconnectedCallback() {
      this._historyRequest += 1;
      this._discoveryRequest += 1;
    }

    _getDiscoveryKey() {
      return JSON.stringify([
        this._config.area || this._config.area_id || "",
        explicitEntityIds(this._config, "temperature"),
        explicitEntityIds(this._config, "humidity"),
      ]);
    }

    _temperatureUnit() {
      return this._config.temperature_unit
        || this._hass?.config?.units?.temperature
        || this._hass?.config?.unit_system?.temperature
        || "°C";
    }

    _onClick(event) {
      const button = event.target.closest?.("[data-period], [data-action]");
      if (!button) return;
      if (button.dataset.period) {
        this._periodHours = Number(button.dataset.period);
        this._historyKey = "";
        this._loadHistory(true);
      } else if (button.dataset.action === "refresh") {
        this._discover(true);
      }
    }

    async _discover(force = false) {
      if (!this._hass || !this._configReady || this._configError) return;
      const key = this._getDiscoveryKey();
      if (!force && key === this._discoveryKey) return;
      const request = ++this._discoveryRequest;
      this._discoveryKey = key;
      this._discoveryLoading = true;
      this._discoveryError = "";
      this._render();

      let registries = { areas: [], entities: [], devices: [] };
      const areaConfigured = Boolean(this._config.area || this._config.area_id);
      if (areaConfigured && typeof this._hass.callWS === "function") {
        try {
          const [areas, entities, devices] = await Promise.all([
            this._hass.callWS({ type: "config/area_registry/list" }),
            this._hass.callWS({ type: "config/entity_registry/list" }),
            this._hass.callWS({ type: "config/device_registry/list" }),
          ]);
          if (request !== this._discoveryRequest) return;
          registries = { areas: areas || [], entities: entities || [], devices: devices || [] };
        } catch (error) {
          if (request !== this._discoveryRequest) return;
          this._discoveryError = "Die Raumregistrierung ist nicht erreichbar. Manuelle Entities werden weiterhin verwendet.";
          console.warn("Room Climate Card: registry discovery failed", error);
        }
      }

      if (request !== this._discoveryRequest) return;
      const discovered = discoverSensors(this._hass, this._config, registries);
      this._sensorIds = { temperature: discovered.temperature, humidity: discovered.humidity };
      this._areaName = discovered.areaName;
      this._discoveryLoading = false;
      this._render();
      this._loadHistory(true);
    }

    _statesFor(kind) {
      const states = this._hass?.states || {};
      return this._sensorIds[kind].map((entityId) => states[entityId]).filter(Boolean);
    }

    _metric(kind) {
      const states = this._statesFor(kind);
      const unit = kind === "temperature" ? this._temperatureUnit() : "%";
      const readings = states
        .map((state) => readStateValue(state, kind, unit))
        .filter((value) => value !== null);
      const lastChanged = states
        .map((state) => Date.parse(state.last_changed || state.last_updated || ""))
        .filter(Number.isFinite)
        .sort((a, b) => b - a)[0];
      return {
        value: average(readings),
        unit,
        states,
        count: this._sensorIds[kind].length,
        availableCount: readings.length,
        lastChanged: lastChanged ? new Date(lastChanged).toISOString() : "",
      };
    }

    _trend(series, current, kind) {
      if (!series.length || current === null || current === undefined || series.length < 2) return null;
      const first = series[0].value;
      const last = series[series.length - 1].value;
      const delta = current - first;
      const threshold = kind === "temperature" ? 0.05 : 0.5;
      const direction = Math.abs(delta) < threshold ? "flat" : delta > 0 ? "up" : "down";
      const arrow = direction === "up" ? "↗" : direction === "down" ? "↘" : "→";
      const sign = delta > 0 ? "+" : "";
      return {
        direction,
        text: `${arrow} ${sign}${formatNumber(delta)} ${kind === "temperature" ? this._temperatureUnit() : "%"}`,
        detail: ` / ${formatPeriod(this._periodHours)}`,
        last,
      };
    }

    _renderMetric(kind, metric, series) {
      const isTemperature = kind === "temperature";
      const color = isTemperature ? "#ef8354" : "#35b8b2";
      const trend = this._trend(series, metric.value, kind);
      const names = metric.states.map((state) => state.attributes?.friendly_name || state.entity_id);
      const sensorLabel = metric.count > 1
        ? `Ø aus ${metric.count} Sensoren`
        : names[0] || (metric.count ? "Sensor nicht verfügbar" : "Kein Sensor");
      const trendText = trend
        ? `<span class="trend ${trend.direction}" title="Veränderung über ${escapeHtml(formatPeriod(this._periodHours))}">${escapeHtml(trend.text)}<span class="trend-detail">${escapeHtml(trend.detail)}</span></span>`
        : `<span class="trend flat">→ <span class="trend-detail">Trend wird geladen</span></span>`;
      return `<article class="metric ${kind}">
        <div class="metric-label">${icons[kind]}<span>${isTemperature ? "Temperatur" : "Luftfeuchtigkeit"}</span>${metric.count > 1 ? `<span class="sensor-count">${metric.count}×</span>` : ""}</div>
        <div class="value-row"><span class="value">${escapeHtml(formatNumber(metric.value))}</span><span class="unit">${escapeHtml(metric.unit)}</span></div>
        <div class="metric-bottom">${trendText}<span class="sensor-name" title="${escapeHtml(sensorLabel)}">${escapeHtml(sensorLabel)}</span></div>
        ${sparkline(series, color, `${this._instanceId}-${kind}`)}
      </article>`;
    }

    _render() {
      if (!this.shadowRoot) return;
      const temperature = this._metric("temperature");
      const humidity = this._metric("humidity");
      const temperatureSeries = this._history.temperature || [];
      const humiditySeries = this._history.humidity || [];
      const status = getComfortStatus(temperature.value, humidity.value, this._config);
      const totalSensors = temperature.count + humidity.count;
      const title = this._config.name || this._areaName || "Raumklima";
      const subtitle = this._configError
        ? "Noch nicht vollständig konfiguriert"
        : this._discoveryLoading
          ? "Sensoren werden im Raum gesucht …"
          : totalSensors
            ? `${totalSensors} Sensor${totalSensors === 1 ? "" : "en"} für diesen Raum`
            : "Keine Sensoren für diesen Raum gefunden";
      const lastUpdate = [temperature.lastChanged, humidity.lastChanged].filter(Boolean).sort().pop();
      const showDiscoveryNotice = this._discoveryError || (!this._discoveryLoading && totalSensors === 0);
      const notice = this._configError
        ? `<div class="notice warning" role="status">${icons.warning}<span>${escapeHtml(this._configError)}</span></div>`
        : this._discoveryError
          ? `<div class="notice warning" role="status">${icons.warning}<span>${escapeHtml(this._discoveryError)}</span></div>`
          : showDiscoveryNotice
            ? `<div class="notice warning" role="status">${icons.warning}<span><strong>Sensoren nicht gefunden.</strong> Prüfe die Area oder trage <code>temperature_entity</code> und <code>humidity_entity</code> manuell ein.</span></div>`
            : "";
      const historyMessage = this._historyLoading
        ? "Verlauf wird geladen …"
        : this._historyError || "Noch keine Verlaufsdaten für diesen Zeitraum.";
      const chart = !temperatureSeries.length && !humiditySeries.length
        ? `<div class="chart-message">${escapeHtml(historyMessage)}</div>`
        : chartSvg(
          temperatureSeries,
          humiditySeries,
          temperature.value,
          humidity.value,
          temperature.unit,
          Date.now() - this._periodHours * 3600000,
          Date.now(),
          this._instanceId,
        );
      const historyNotice = this._historyError && (temperatureSeries.length || humiditySeries.length)
        ? `<div class="notice error" role="status">${icons.warning}<span>${escapeHtml(this._historyError)}</span></div>`
        : "";
      const periodButtons = PERIODS.map((hours) => `<button type="button" class="period-button ${hours === this._periodHours ? "active" : ""}" data-period="${hours}" aria-pressed="${hours === this._periodHours}">${hours === 24 ? "24 h" : hours === 168 ? "7 T" : "30 T"}</button>`).join("");

      this.shadowRoot.innerHTML = `<style>${cardStyles}</style><ha-card>
        <div class="header">
          <div class="heading">
            <div class="eyebrow"><span class="room-icon">${icons.room}</span> Raumklima</div>
            <h2>${escapeHtml(title)}</h2>
            <p class="subtitle">${escapeHtml(subtitle)}</p>
          </div>
          <div class="header-actions">
            <span class="status ${status.tone}">${status.icon}${escapeHtml(status.label)}</span>
            <button type="button" class="icon-button" data-action="refresh" title="Sensoren und Verlauf aktualisieren" aria-label="Aktualisieren">${icons.refresh}</button>
          </div>
        </div>
        ${notice}
        <div class="metrics">${this._renderMetric("temperature", temperature, temperatureSeries)}${this._renderMetric("humidity", humidity, humiditySeries)}</div>
        <section class="history-section">
          <div class="history-header">
            <div><h3>Verlauf</h3><p>${escapeHtml(formatPeriod(this._periodHours))} · getrennt skaliert</p></div>
            <div class="period-switch" role="group" aria-label="Verlaufszeitraum">${periodButtons}</div>
          </div>
          <div class="legend"><span><i class="legend-dot temperature"></i>Temperatur (${escapeHtml(temperature.unit)})</span><span><i class="legend-dot humidity"></i>Luftfeuchtigkeit (%)</span></div>
          ${historyNotice}
          ${chart}
        </section>
        <div class="footer"><span>${lastUpdate ? `Aktualisiert ${escapeHtml(relativeTime(lastUpdate))}` : "Warte auf Sensorwerte"}</span><span>${totalSensors ? "Automatische Erkennung aktiv" : "Manuelle Konfiguration möglich"}</span></div>
      </ha-card>`;
    }

    async _loadHistory(force = false) {
      if (!this._hass || !this._configReady || this._configError) return;
      const entityIds = [...this._sensorIds.temperature, ...this._sensorIds.humidity];
      if (!entityIds.length) {
        this._history = { temperature: [], humidity: [] };
        this._historyLoading = false;
        this._historyKey = "empty";
        this._render();
        return;
      }
      const key = JSON.stringify([this._periodHours, this._sensorIds.temperature, this._sensorIds.humidity]);
      if (!force && key === this._historyKey && (this._historyLoading || this._historyError || this._history.temperature.length || this._history.humidity.length)) return;
      const request = ++this._historyRequest;
      const hass = this._hass;
      const periodHours = this._periodHours;
      const end = new Date();
      const start = new Date(end.getTime() - periodHours * 3600000);
      const query = new URLSearchParams({
        filter_entity_id: entityIds.join(","),
        end_time: end.toISOString(),
        significant_changes_only: "0",
      });
      this._historyKey = key;
      this._historyLoading = true;
      this._historyError = "";
      this._render();

      try {
        if (typeof hass.callApi !== "function") throw new Error("History API nicht verfügbar");
        const response = await hass.callApi("GET", `history/period/${encodeURIComponent(start.toISOString())}?${query.toString()}`);
        if (request !== this._historyRequest) return;
        const historyByEntity = normalizeHistoryResponse(response, entityIds);
        const states = hass.states || {};
        const temperatureUnit = this._temperatureUnit();
        this._history = {
          temperature: buildSeries(
            historyByEntity,
            this._sensorIds.temperature,
            "temperature",
            start.getTime(),
            end.getTime(),
            temperatureUnit,
            states,
          ),
          humidity: buildSeries(
            historyByEntity,
            this._sensorIds.humidity,
            "humidity",
            start.getTime(),
            end.getTime(),
            "%",
            states,
          ),
        };
      } catch (error) {
        if (request !== this._historyRequest) return;
        this._historyError = "Verlauf konnte nicht geladen werden. Bitte erneut versuchen.";
        console.warn("Room Climate Card: history request failed", error);
      } finally {
        if (request === this._historyRequest) {
          this._historyLoading = false;
          this._render();
        }
      }
    }
  }

  class RoomClimateCardEditor extends BaseElement {
    constructor() {
      super();
      this._config = {};
      this._hass = null;
      this._areas = [];
      this._areasRequested = false;
      if (this.attachShadow) {
        this.attachShadow({ mode: "open" });
        this.shadowRoot.addEventListener("change", (event) => this._onChange(event));
      }
    }

    setConfig(config) {
      this._config = { ...(config || {}) };
      this._render();
    }

    set hass(hass) {
      this._hass = hass;
      if (!this._areasRequested) this._loadAreas();
    }

    async _loadAreas() {
      if (typeof this._hass?.callWS !== "function") return;
      this._areasRequested = true;
      try {
        this._areas = await this._hass.callWS({ type: "config/area_registry/list" }) || [];
        this._render();
      } catch (_) {
        // A free-text area id remains available if registry access is restricted.
      }
    }

    _onChange(event) {
      const key = event.target.dataset?.key;
      if (!key) return;
      const value = event.target.value.trim();
      const config = { ...this._config };
      if (key === "history_hours") config.history_hours = Number(value);
      else if (value) config[key] = value;
      else delete config[key];
      if (key === "area") delete config.area_id;
      this._config = config;
      this.dispatchEvent(new CustomEvent("config-changed", {
        detail: { config },
        bubbles: true,
        composed: true,
      }));
    }

    _render() {
      if (!this.shadowRoot) return;
      const areaOptions = this._areas.map((area) => `<option value="${escapeHtml(area.area_id)}">${escapeHtml(area.name)}</option>`).join("");
      this.shadowRoot.innerHTML = `<style>
        :host { display: block; }
        * { box-sizing: border-box; }
        .editor { display: grid; gap: 13px; padding: 4px; color: var(--primary-text-color, #26332f); }
        label { display: grid; gap: 5px; color: var(--primary-text-color, #26332f); font-size: 12px; font-weight: 600; }
        input, select { width: 100%; padding: 9px 10px; color: var(--primary-text-color, #26332f); background: var(--card-background-color, #fff); border: 1px solid var(--divider-color, #d8dfdc); border-radius: 8px; outline: none; }
        input:focus, select:focus { border-color: var(--primary-color, #35b8b2); }
        .hint { margin: -5px 0 0; color: var(--secondary-text-color, #78847f); font-size: 11px; line-height: 1.4; }
        .row { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        @media (max-width: 400px) { .row { grid-template-columns: 1fr; } }
      </style><div class="editor">
        <label>Name<input data-key="name" value="${escapeHtml(this._config.name || "")}" placeholder="Raumklima"></label>
        <label>Area / Raum<input data-key="area" list="area-options" value="${escapeHtml(this._config.area || this._config.area_id || "")}" placeholder="z. B. living_room"><datalist id="area-options">${areaOptions}</datalist></label>
        <p class="hint">Die Area wird über die Home-Assistant-Registrierung aufgelöst. Entities sind optional und haben Vorrang.</p>
        <div class="row">
          <label>Temperatur-Entity<input data-key="temperature_entity" value="${escapeHtml(this._config.temperature_entity || "")}" placeholder="sensor.wohnzimmer_temperature"></label>
          <label>Feuchtigkeits-Entity<input data-key="humidity_entity" value="${escapeHtml(this._config.humidity_entity || "")}" placeholder="sensor.wohnzimmer_humidity"></label>
        </div>
        <label>Standardverlauf<select data-key="history_hours">
          <option value="24" ${Number(this._config.history_hours || 24) === 24 ? "selected" : ""}>24 Stunden</option>
          <option value="168" ${Number(this._config.history_hours) === 168 ? "selected" : ""}>7 Tage</option>
          <option value="720" ${Number(this._config.history_hours) === 720 ? "selected" : ""}>30 Tage</option>
        </select></label>
      </div>`;
    }
  }

  if (typeof customElements !== "undefined") {
    if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, RoomClimateCardEditor);
    if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, RoomClimateCard);
  }

  // Exported only for the dependency-free Node test suite; harmless in HA.
  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      buildSeries,
      convertTemperature,
      discoverSensors,
      escapeHtml,
      getComfortStatus,
      getSensorKind,
      normalizeHistoryResponse,
      readStateValue,
    };
  }
})();
