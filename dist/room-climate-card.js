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
    sparkles: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="m19 16 .7 2.3L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7L19 16Z" fill="currentColor"/></svg>`,
    fan: `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M12 10c-3-5-7-4-7-1 0 2 3 3 7 1Zm2 2c5-3 4-7 1-7-2 0-3 3-1 7Zm-2 2c3 5 7 4 7 1 0-2-3-3-7-1Zm-2-2c-5 3-4 7-1 7 2 0 3-3 1-7Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
    moon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m17 4 .5 1.5L19 6l-1.5.5L17 8l-.5-1.5L15 6l1.5-.5L17 4Z" fill="currentColor"/></svg>`,
    wind: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h11c3 0 3-4 0-4-1.5 0-2 .7-2 1.5M3 12h15c3 0 3 4 0 4-1.5 0-2-.7-2-1.5M3 16h7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
    light: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 .8-1 1.5-1 2H9c0-.5 0-1.2-1-2Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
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

  function getComfortScore(temperature, humidity, config = {}) {
    const temp = finiteNumber(temperature);
    const hum = finiteNumber(humidity);
    const temperatureRange = normalizeRange(config.comfort_temperature, [18, 24]);
    const humidityRange = normalizeRange(config.comfort_humidity, [40, 60]);
    let score = 100;
    let available = 0;
    const applyPenalty = (value, range, weight, spanFloor) => {
      if (value === null) return;
      available += 1;
      const [min, max] = range;
      const distance = value < min ? min - value : value > max ? value - max : 0;
      const span = Math.max(max - min, spanFloor);
      score -= Math.min(weight, (distance / span) * weight * 2);
    };
    applyPenalty(temp, temperatureRange, 60, 2);
    applyPenalty(hum, humidityRange, 40, 10);
    return available ? Math.round(Math.max(0, Math.min(100, score))) : null;
  }

  function getClimatePalette(temperature, humidity, config = {}) {
    const temp = finiteNumber(temperature);
    const hum = finiteNumber(humidity);
    const temperatureRange = normalizeRange(config.comfort_temperature, [18, 24]);
    const humidityRange = normalizeRange(config.comfort_humidity, [40, 60]);
    let palette = { a: "#8b9dff", b: "#62e6c5", accent: "#8b9dff" };
    if (temp !== null && temp < temperatureRange[0]) {
      palette = { a: "#72a7ff", b: "#8bd8ff", accent: "#72a7ff" };
    } else if (temp !== null && temp > temperatureRange[1]) {
      palette = { a: "#ff8a65", b: "#ffc66d", accent: "#ff9b71" };
    }
    if (hum !== null && hum < humidityRange[0]) {
      palette = { a: "#ffb86b", b: "#ffe08a", accent: "#ffb86b" };
    } else if (hum !== null && hum > humidityRange[1]) {
      palette = { a: "#9b8cff", b: "#62c7ff", accent: "#9b8cff" };
    }
    if (
      temp !== null && hum !== null
      && temp >= temperatureRange[0] && temp <= temperatureRange[1]
      && hum >= humidityRange[0] && hum <= humidityRange[1]
    ) {
      palette = { a: "#62e6c5", b: "#a5a0ff", accent: "#62e6c5" };
    }
    return palette;
  }

  function getClimateInsight(
    temperature,
    humidity,
    temperatureTrend = null,
    humidityTrend = null,
    config = {},
    hour = new Date().getHours(),
  ) {
    const temp = finiteNumber(temperature);
    const hum = finiteNumber(humidity);
    const temperatureRange = normalizeRange(config.comfort_temperature, [18, 24]);
    const humidityRange = normalizeRange(config.comfort_humidity, [40, 60]);
    if (temp === null && hum === null) {
      return { title: "Der Raum wacht auf", text: "Sobald die ersten Sensorwerte eintreffen, erwacht hier die Atmosphäre.", tone: "neutral", icon: "sparkles" };
    }
    if (temp !== null && temp > temperatureRange[1]) {
      return { title: "Frische Luft tut not", text: "Die Temperatur liegt über deinem Komfortfenster. Lüften oder sanft kühlen wäre jetzt stimmig.", tone: "warm", icon: "wind" };
    }
    if (temp !== null && temp < temperatureRange[0]) {
      return { title: "Kuschelmodus", text: "Es ist etwas kühler als gewünscht. Eine warme Decke oder sanftes Heizen passt besser.", tone: "cold", icon: "moon" };
    }
    if (hum !== null && hum < humidityRange[0]) {
      return { title: "Feuchtigkeit auffüllen", text: "Die Luft ist eher trocken. Ein Befeuchter oder ein paar Grünpflanzen helfen.", tone: "dry", icon: "humidity" };
    }
    if (hum !== null && hum > humidityRange[1]) {
      return { title: "Feuchtigkeit abziehen", text: "Die Luft ist recht feucht. Lüften oder Entfeuchten bringt das Klima wieder ins Gleichgewicht.", tone: "humid", icon: "wind" };
    }
    if (temp === null || hum === null) {
      return { title: "Fast komplett", text: "Ein Sensor fehlt noch für ein komplettes Klima-Bild. Die vorhandenen Werte sind bereits aktiv.", tone: "neutral", icon: "sparkles" };
    }
    if (temperatureTrend?.direction === "up" && humidityTrend?.direction === "down") {
      return { title: "Trockene Aufwärtsbewegung", text: "Temperatur steigt und Feuchtigkeit sinkt. Behalte das Raumklima im Auge.", tone: "warning", icon: "wind" };
    }
    if (temperatureTrend?.direction === "down" && humidityTrend?.direction === "up") {
      return { title: "Kühle Feuchtfront", text: "Es wird kühler und feuchter. Gut für Ruhe, aber nicht zu viel des Guten.", tone: "warning", icon: "humidity" };
    }
    if (hour >= 22 || hour < 6) {
      return { title: "Nacht atmet mit", text: "Perfekte Balance für einen ruhigen Schlaf. Die Atmosphäre bleibt im Wohlfühlmodus.", tone: "good", icon: "moon" };
    }
    return { title: "Perfekte Balance", text: "Temperatur und Feuchtigkeit tanzen im Takt. Der Raum fühlt sich rundum wohl an.", tone: "good", icon: "sparkles" };
  }

  function getDaypart(hour = new Date().getHours()) {
    if (hour >= 5 && hour < 12) return "Morgen";
    if (hour >= 12 && hour < 18) return "Tag";
    if (hour >= 18 && hour < 22) return "Abend";
    return "Nacht";
  }

  function normalizeActions(config = {}) {
    const configured = Array.isArray(config.actions) ? config.actions : [];
    const candidates = [
      ...configured,
      ...(config.fan_entity ? [{ entity: config.fan_entity, name: "Lüften", icon: "fan", service: "toggle" }] : []),
      ...(config.scene_entity ? [{ entity: config.scene_entity, name: "Raumscene", icon: "moon", service: "turn_on" }] : []),
    ];
    const seen = new Set();
    const allowedIcons = ["sparkles", "fan", "moon", "wind", "light", "temperature", "humidity"];
    return candidates
      .filter((item) => item && typeof item.entity === "string" && item.entity.includes("."))
      .map((item) => {
        const entity = item.entity.trim();
        const fallbackService = entity.startsWith("scene.") ? "turn_on" : "toggle";
        const service = typeof item.service === "string"
          ? item.service
          : typeof item.action === "string" ? item.action : fallbackService;
        return {
          entity,
          name: item.name || entity.split(".").pop().replaceAll("_", " "),
          icon: allowedIcons.includes(item.icon) ? item.icon : "sparkles",
          service,
        };
      })
      .filter((item) => {
        if (seen.has(item.entity)) return false;
        seen.add(item.entity);
        return true;
      })
      .slice(0, 4);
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
      const hits = points.map((point, index) => `<circle class="chart-hit" cx="${point.x}" cy="${point.y}" r="9" fill="transparent" pointer-events="all"><title>${escapeHtml(formatDate(series[index].time, 168) + " · " + formatNumber(series[index].value))}</title></circle>`).join("");
      return `<defs><linearGradient id="${gradientId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".16"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs><path d="${area}" fill="url(#${gradientId})"/><path d="${line}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${last.x}" cy="${last.y}" r="4" fill="${color}" stroke="var(--card-background-color, #fff)" stroke-width="2"/>${hits}`;
    };

    return `<svg class="history-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="Temperatur- und Luftfeuchtigkeitsverlauf">${grid}${makeLine(temperatureSeries, tempScale, "#ef8354", `temp-fill-${id}`)}${makeLine(humiditySeries, humScale, "#35b8b2", `hum-fill-${id}`)}<text x="${left}" y="${height - 7}" class="axis-label">${escapeHtml(endMs - startMs <= 86400000 ? "vor 24 Std." : formatDate(startMs, 168))}</text><text x="${width - right}" y="${height - 7}" text-anchor="end" class="axis-label">${escapeHtml(endMs - startMs <= 86400000 ? "jetzt" : formatDate(endMs, 168))}</text><text x="${left - 8}" y="10" text-anchor="end" class="axis-unit">${escapeHtml(temperatureUnit)}</text><text x="${width - right + 8}" y="10" class="axis-unit">%</text></svg>`;
  }

  function climateCoreSvg(score, palette, id) {
    const value = score === null ? 0 : Math.max(0, Math.min(100, score));
    return `<svg class="climate-core ${score === null ? "empty" : ""}" viewBox="0 0 220 220" role="img" aria-label="Komfort-Score ${score === null ? "nicht verfügbar" : `${score} von 100`}">
      <defs>
        <radialGradient id="orb-${id}" cx="32%" cy="25%" r="78%"><stop offset="0" stop-color="${palette.b}"/><stop offset=".42" stop-color="${palette.a}"/><stop offset="1" stop-color="#172039"/></radialGradient>
        <filter id="glow-${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      <circle class="core-aura" cx="110" cy="110" r="91" fill="${palette.a}"/>
      <circle class="orbit orbit-one" cx="110" cy="110" r="96" pathLength="100"/>
      <circle class="orbit orbit-two" cx="110" cy="110" r="82" pathLength="100"/>
      <circle class="score-track" cx="110" cy="110" r="73" pathLength="100"/>
      <circle class="score-progress" cx="110" cy="110" r="73" pathLength="100" stroke="${palette.b}" stroke-dasharray="${value} 100"/>
      <circle class="core-orb" cx="110" cy="110" r="61" fill="url(#orb-${id})" filter="url(#glow-${id})"/>
      <ellipse class="core-shine" cx="88" cy="82" rx="24" ry="13" fill="${palette.b}"/>
      <circle class="core-particle particle-one" cx="157" cy="70" r="3" fill="${palette.b}"/>
      <circle class="core-particle particle-two" cx="60" cy="145" r="2" fill="${palette.a}"/>
      <circle class="core-particle particle-three" cx="110" cy="28" r="2.5" fill="${palette.b}"/>
    </svg>`;
  }

  function starField() {
    return Array.from({ length: 16 }, (_, index) => {
      const x = (index * 37 + 11) % 100;
      const y = (index * 53 + 7) % 100;
      const delay = (index % 7) * 0.7;
      return `<i style="--x:${x}%;--y:${y}%;--delay:${delay}s"></i>`;
    }).join("");
  }

  const cardStyles = `
    :host { display: block; }
    * { box-sizing: border-box; }
    ha-card {
      position: relative; isolation: isolate; display: block; height: 100%; overflow: hidden; padding: 24px;
      color: var(--primary-text-color, #f4f7fb);
      background:
        radial-gradient(circle at 8% 0%, rgba(98, 230, 197, .10), transparent 34%),
        radial-gradient(circle at 96% 12%, rgba(139, 157, 255, .13), transparent 38%),
        var(--card-background-color, #111827);
      border: 1px solid var(--divider-color, rgba(255, 255, 255, .12));
      border-radius: 28px; box-shadow: var(--ha-card-box-shadow, 0 20px 60px rgba(3, 8, 20, .22));
      font-family: var(--primary-font-family, inherit);
    }
    button, input, select { font: inherit; }
    .aurora { position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
    .aurora::before, .aurora::after { content: ""; position: absolute; width: 280px; height: 280px; border-radius: 50%; filter: blur(70px); opacity: .12; animation: aurora-drift 14s ease-in-out infinite alternate; }
    .aurora::before { top: -130px; left: -80px; background: #62e6c5; }
    .aurora::after { right: -100px; bottom: -150px; background: #8b9dff; animation-delay: -6s; }
    .aurora i { position: absolute; left: var(--x); top: var(--y); width: 2px; height: 2px; border-radius: 50%; background: #fff; opacity: .35; animation: twinkle 4s ease-in-out infinite; animation-delay: var(--delay); }
    .topbar, .hero, .metrics, .history-section, .sensor-details, .footer, .notice { position: relative; z-index: 1; }
    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 14px; }
    .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
    .brand-mark { display: grid; place-items: center; flex: 0 0 auto; width: 39px; height: 39px; color: #62e6c5; background: rgba(98, 230, 197, .10); border: 1px solid rgba(98, 230, 197, .18); border-radius: 13px; }
    .brand-mark svg { width: 21px; height: 21px; }
    .eyebrow { color: var(--secondary-text-color, #a5b4c8); font-size: 9px; font-weight: 750; letter-spacing: .16em; text-transform: uppercase; }
    h2 { margin: 4px 0 0; overflow: hidden; font-size: 22px; line-height: 1.15; letter-spacing: -.035em; font-weight: 650; text-overflow: ellipsis; white-space: nowrap; }
    .top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .live-pill { display: inline-flex; align-items: center; gap: 6px; padding: 6px 9px; color: #62e6c5; background: rgba(98, 230, 197, .09); border: 1px solid rgba(98, 230, 197, .14); border-radius: 999px; font-size: 9px; font-weight: 800; letter-spacing: .12em; }
    .live-pill i { width: 6px; height: 6px; border-radius: 50%; background: currentColor; box-shadow: 0 0 0 0 currentColor; animation: live-pulse 2s infinite; }
    .icon-button { display: grid; place-items: center; width: 34px; height: 34px; padding: 0; color: var(--secondary-text-color, #a5b4c8); background: rgba(127, 143, 170, .08); border: 1px solid var(--divider-color, rgba(255, 255, 255, .12)); border-radius: 50%; cursor: pointer; transition: transform .2s, color .2s, background .2s; }
    .icon-button:hover { color: var(--primary-text-color, #f4f7fb); background: rgba(127, 143, 170, .16); transform: rotate(25deg); }
    .icon-button svg { width: 16px; height: 16px; }
    .notice { display: flex; gap: 8px; align-items: flex-start; margin-top: 14px; padding: 10px 12px; border-radius: 11px; font-size: 12px; line-height: 1.45; }
    .notice svg { flex: 0 0 auto; width: 16px; height: 16px; margin-top: 1px; }
    .notice.warning { color: #ffc08a; background: rgba(239, 131, 84, .10); }
    .notice.error { color: #ff9b9b; background: rgba(190, 80, 80, .12); }
    .hero { display: grid; grid-template-columns: 220px minmax(0, 1fr); align-items: center; gap: 24px; margin-top: 20px; padding: 19px 22px; background: linear-gradient(120deg, rgba(127, 143, 170, .10), rgba(127, 143, 170, .035)); border: 1px solid var(--divider-color, rgba(255, 255, 255, .10)); border-radius: 22px; }
    .core-wrap { position: relative; width: 220px; height: 220px; margin: auto; }
    .climate-core { display: block; width: 100%; height: 100%; overflow: visible; }
    .core-aura { opacity: .13; filter: blur(14px); animation: aura-breathe 5s ease-in-out infinite; }
    .orbit { fill: none; stroke: rgba(180, 200, 225, .25); stroke-width: 1; stroke-dasharray: 2 8; transform-origin: center; animation: orbit-spin 22s linear infinite; }
    .orbit-two { stroke: rgba(98, 230, 197, .25); stroke-dasharray: 1 12; animation-direction: reverse; animation-duration: 30s; }
    .score-track, .score-progress { fill: none; stroke-width: 5; transform: rotate(-90deg); transform-origin: center; }
    .score-track { stroke: rgba(180, 200, 225, .13); }
    .score-progress { stroke-linecap: round; transition: stroke-dasharray .8s ease; }
    .core-orb { transform-origin: center; animation: core-breathe 5s ease-in-out infinite; }
    .core-shine { opacity: .23; filter: blur(8px); }
    .core-particle { animation: particle-float 4s ease-in-out infinite; }
    .particle-two { animation-delay: -1.4s; }
    .particle-three { animation-delay: -2.8s; }
    .climate-core.empty { opacity: .55; filter: saturate(.4); }
    .core-readout { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; pointer-events: none; color: #fff; text-align: center; text-shadow: 0 2px 15px rgba(0, 0, 0, .25); }
    .core-readout span { font-size: 8px; font-weight: 800; letter-spacing: .18em; opacity: .75; }
    .core-readout strong { margin: 3px 0 0; font-size: 51px; font-weight: 650; letter-spacing: -.07em; line-height: 1; }
    .core-readout small { margin-top: 4px; font-size: 10px; opacity: .65; }
    .hero-copy { min-width: 0; }
    .hero-kicker { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; }
    .status, .mood { display: inline-flex; align-items: center; gap: 5px; padding: 6px 9px; border-radius: 999px; font-size: 10px; font-weight: 700; }
    .status svg { width: 13px; height: 13px; }
    .status.good { color: #62e6c5; background: rgba(98, 230, 197, .11); }
    .status.warning { color: #ffc08a; background: rgba(239, 131, 84, .12); }
    .status.neutral { color: var(--secondary-text-color, #a5b4c8); background: rgba(127, 143, 170, .12); }
    .mood { color: var(--secondary-text-color, #a5b4c8); background: rgba(127, 143, 170, .08); }
    .hero-copy h3 { margin: 13px 0 5px; overflow-wrap: anywhere; font-size: 25px; line-height: 1.1; letter-spacing: -.04em; font-weight: 650; }
    .insight-text { max-width: 470px; margin: 0; color: var(--secondary-text-color, #a5b4c8); font-size: 12px; line-height: 1.55; }
    .hero-meta { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 12px; }
    .meta-chip { padding: 5px 8px; color: var(--secondary-text-color, #a5b4c8); background: rgba(127, 143, 170, .07); border-radius: 7px; font-size: 10px; }
    .action-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    .action-button { display: flex; align-items: center; gap: 8px; min-width: 125px; padding: 8px 10px; color: var(--primary-text-color, #f4f7fb); text-align: left; background: rgba(127, 143, 170, .08); border: 1px solid var(--divider-color, rgba(255, 255, 255, .12)); border-radius: 12px; cursor: pointer; transition: transform .2s, border-color .2s, background .2s; }
    .action-button:hover { transform: translateY(-2px); border-color: #62e6c5; background: rgba(98, 230, 197, .08); }
    .action-button.active { border-color: rgba(98, 230, 197, .35); background: rgba(98, 230, 197, .10); }
    .action-button:disabled { cursor: wait; opacity: .6; transform: none; }
    .action-icon { display: grid; place-items: center; flex: 0 0 auto; width: 27px; height: 27px; color: #62e6c5; }
    .action-icon svg { width: 19px; height: 19px; }
    .action-button strong, .action-button small { display: block; }
    .action-button strong { font-size: 11px; font-weight: 650; }
    .action-button small { margin-top: 2px; color: var(--secondary-text-color, #a5b4c8); font-size: 9px; }
    .metrics { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
    .metric { position: relative; min-width: 0; padding: 16px; overflow: hidden; background: rgba(127, 143, 170, .07); border: 1px solid var(--divider-color, rgba(255, 255, 255, .10)); border-radius: 18px; }
    .metric::after { content: ""; position: absolute; top: -60px; right: -45px; width: 140px; height: 140px; border-radius: 50%; filter: blur(35px); opacity: .10; pointer-events: none; }
    .metric.temperature::after { background: #ef8354; }
    .metric.humidity::after { background: #35b8b2; }
    .metric-label { position: relative; z-index: 1; display: flex; align-items: center; gap: 7px; color: var(--secondary-text-color, #a5b4c8); font-size: 11px; font-weight: 650; }
    .metric-label svg { width: 17px; height: 17px; }
    .temperature .metric-label { color: #ffab8a; }
    .humidity .metric-label { color: #79d6d1; }
    .sensor-count { margin-left: auto; font-size: 10px; font-weight: 500; opacity: .8; }
    .value-row { position: relative; z-index: 1; display: flex; align-items: baseline; gap: 5px; margin-top: 10px; }
    .value { font-size: clamp(32px, 5vw, 44px); font-weight: 650; letter-spacing: -.06em; line-height: 1; }
    .unit { font-size: 16px; font-weight: 500; opacity: .65; }
    .metric-bottom { position: relative; z-index: 1; display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 20px; margin-top: 9px; }
    .trend { display: inline-flex; align-items: center; gap: 4px; font-size: 10px; font-weight: 650; }
    .trend.up { color: #ffab8a; }
    .trend.down { color: #79c9e8; }
    .trend.flat { color: var(--secondary-text-color, #a5b4c8); }
    .trend-detail { opacity: .75; font-weight: 500; }
    .sensor-name { overflow: hidden; color: var(--secondary-text-color, #a5b4c8); font-size: 10px; text-overflow: ellipsis; white-space: nowrap; }
    .sparkline { position: relative; z-index: 1; display: block; width: 100%; height: 55px; margin-top: 10px; overflow: visible; }
    .spark-empty { display: grid; place-items: center; height: 55px; margin-top: 10px; color: var(--secondary-text-color, #a5b4c8); font-size: 11px; opacity: .75; }
    .history-section { margin-top: 14px; padding: 17px; background: rgba(127, 143, 170, .055); border: 1px solid var(--divider-color, rgba(255, 255, 255, .10)); border-radius: 20px; }
    .history-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    h3 { margin: 0; font-size: 14px; font-weight: 650; }
    .history-header p { margin: 3px 0 0; color: var(--secondary-text-color, #a5b4c8); font-size: 10px; }
    .period-switch { display: flex; padding: 3px; background: rgba(127, 143, 170, .10); border-radius: 9px; }
    .period-button { padding: 5px 8px; color: var(--secondary-text-color, #a5b4c8); background: transparent; border: 0; border-radius: 6px; cursor: pointer; font-size: 10px; font-weight: 650; }
    .period-button.active { color: var(--primary-text-color, #f4f7fb); background: rgba(255, 255, 255, .12); box-shadow: 0 1px 4px rgba(0, 0, 0, .12); }
    .legend { display: flex; flex-wrap: wrap; gap: 15px; margin: 14px 0 2px; color: var(--secondary-text-color, #a5b4c8); font-size: 10px; }
    .legend span { display: inline-flex; align-items: center; gap: 5px; }
    .legend-dot { width: 7px; height: 7px; border-radius: 50%; }
    .legend-dot.temperature { background: #ef8354; }
    .legend-dot.humidity { background: #35b8b2; }
    .history-chart { display: block; width: 100%; height: auto; min-height: 145px; overflow: visible; }
    .grid-line { stroke: var(--divider-color, rgba(255, 255, 255, .10)); stroke-width: 1; stroke-dasharray: 3 5; }
    .axis-label, .axis-unit { fill: var(--secondary-text-color, #a5b4c8); font-size: 9px; }
    .axis-unit { font-weight: 700; }
    .chart-hit { cursor: crosshair; }
    .chart-hit:hover { fill: rgba(255, 255, 255, .18); }
    .chart-message { display: grid; place-items: center; min-height: 145px; color: var(--secondary-text-color, #a5b4c8); font-size: 12px; text-align: center; }
    .sensor-details { margin-top: 14px; overflow: hidden; background: rgba(127, 143, 170, .055); border: 1px solid var(--divider-color, rgba(255, 255, 255, .10)); border-radius: 16px; }
    .sensor-details summary { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 13px 15px; cursor: pointer; list-style: none; font-size: 12px; font-weight: 650; }
    .sensor-details summary::-webkit-details-marker { display: none; }
    .sensor-details summary::after { content: "+"; color: var(--secondary-text-color, #a5b4c8); font-size: 18px; font-weight: 400; }
    .sensor-details[open] summary::after { content: "−"; }
    .summary-meta { margin-left: auto; color: var(--secondary-text-color, #a5b4c8); font-size: 10px; font-weight: 500; }
    .sensor-list { display: grid; gap: 7px; padding: 0 12px 12px; }
    .sensor-node { display: grid; grid-template-columns: 7px minmax(0, 1fr) auto auto; align-items: center; gap: 9px; padding: 9px 10px; background: rgba(127, 143, 170, .06); border-radius: 10px; }
    .node-dot { width: 7px; height: 7px; border-radius: 50%; box-shadow: 0 0 10px currentColor; }
    .node-dot.temperature { color: #ef8354; background: currentColor; }
    .node-dot.humidity { color: #35b8b2; background: currentColor; }
    .node-name { min-width: 0; }
    .node-name strong, .node-name small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .node-name strong { font-size: 11px; font-weight: 600; }
    .node-name small { margin-top: 2px; color: var(--secondary-text-color, #a5b4c8); font-size: 9px; }
    .node-value { font-size: 15px; font-weight: 650; white-space: nowrap; }
    .node-value small { margin-left: 2px; color: var(--secondary-text-color, #a5b4c8); font-size: 9px; font-weight: 500; }
    .signal { display: flex; align-items: flex-end; gap: 2px; width: 14px; height: 14px; }
    .signal i { width: 3px; border-radius: 2px; background: #62e6c5; opacity: .75; }
    .signal i:nth-child(1) { height: 5px; }
    .signal i:nth-child(2) { height: 9px; }
    .signal i:nth-child(3) { height: 13px; }
    .sensor-empty { margin: 0; padding: 0 15px 14px; color: var(--secondary-text-color, #a5b4c8); font-size: 11px; }
    .footer { display: flex; justify-content: space-between; gap: 10px; margin-top: 14px; color: var(--secondary-text-color, #a5b4c8); font-size: 10px; }
    .footer span:last-child { text-align: right; }
    @keyframes aurora-drift { to { transform: translate(35px, 25px) scale(1.15); } }
    @keyframes twinkle { 0%, 100% { opacity: .15; transform: scale(.7); } 50% { opacity: .7; transform: scale(1.4); } }
    @keyframes live-pulse { 70% { box-shadow: 0 0 0 6px transparent; } 100% { box-shadow: 0 0 0 0 transparent; } }
    @keyframes orbit-spin { to { transform: rotate(360deg); } }
    @keyframes core-breathe { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.035); } }
    @keyframes aura-breathe { 0%, 100% { opacity: .10; transform: scale(.95); } 50% { opacity: .20; transform: scale(1.08); } }
    @keyframes particle-float { 0%, 100% { transform: translate(0, 0); opacity: .55; } 50% { transform: translate(5px, -8px); opacity: 1; } }
    @media (max-width: 600px) {
      ha-card { padding: 17px; border-radius: 22px; }
      .hero { grid-template-columns: 165px minmax(0, 1fr); gap: 13px; padding: 14px; }
      .core-wrap { width: 165px; height: 165px; }
      .core-readout strong { font-size: 39px; }
      .hero-copy h3 { font-size: 21px; }
      .metric { padding: 13px; }
      .value { font-size: 34px; }
      .sensor-name { display: none; }
      .history-header { align-items: flex-start; flex-direction: column; }
      .period-switch { align-self: stretch; justify-content: space-between; }
      .period-button { flex: 1; }
    }
    @media (max-width: 480px) {
      .hero { grid-template-columns: 1fr; text-align: center; }
      .core-wrap { width: 150px; height: 150px; }
      .core-readout strong { font-size: 36px; }
      .hero-kicker, .hero-meta, .action-row { justify-content: center; }
      .insight-text { margin-inline: auto; }
      .hero-copy h3 { font-size: 21px; }
      .action-button { min-width: 140px; }
    }
    @media (max-width: 390px) {
      .topbar { align-items: flex-start; }
      .live-pill { display: none; }
      .hero { gap: 10px; }
      .core-wrap { width: 125px; height: 125px; }
      .core-readout strong { font-size: 31px; }
      .core-readout span { font-size: 6px; }
      .hero-copy h3 { margin-top: 9px; font-size: 18px; }
      .insight-text { font-size: 11px; }
      .metrics { gap: 8px; }
      .metric { padding: 11px; }
      .value { font-size: 29px; }
      .unit { font-size: 13px; }
      .trend-detail { display: none; }
      .footer { flex-direction: column; }
      .footer span:last-child { text-align: left; }
    }
    @media (max-width: 310px) {
      .hero { grid-template-columns: 1fr; text-align: center; }
      .hero-kicker, .hero-meta, .action-row { justify-content: center; }
      .insight-text { margin-inline: auto; }
      .metrics { grid-template-columns: 1fr; }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation: none !important; transition: none !important; }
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
      this._actionPending = -1;
      this._actionError = "";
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
      return 9;
    }

    getGridOptions() {
      return { columns: 12, rows: 9, min_columns: 4, min_rows: 6 };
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
      const button = event.target.closest?.("[data-period], [data-action], [data-service-action]");
      if (!button) return;
      if (button.dataset.period) {
        this._periodHours = Number(button.dataset.period);
        this._historyKey = "";
        this._loadHistory(true);
      } else if (button.dataset.action === "refresh") {
        this._discover(true);
      } else if (button.hasAttribute("data-service-action")) {
        this._runAction(Number(button.dataset.serviceAction));
      }
    }

    async _runAction(index) {
      const action = normalizeActions(this._config)[index];
      if (!action || typeof this._hass?.callService !== "function" || this._actionPending >= 0) return;
      const domain = action.entity.split(".")[0];
      this._actionPending = index;
      this._actionError = "";
      this._render();
      try {
        await this._hass.callService(domain, action.service, { entity_id: action.entity });
      } catch (error) {
        this._actionError = `Die Aktion „${action.name}“ konnte nicht ausgeführt werden.`;
        console.warn("Room Climate Card: action failed", error);
      } finally {
        this._actionPending = -1;
        this._render();
      }
    }

    _actionStateLabel(action, state, pending = false) {
      if (!state) return "Nicht verfügbar";
      if (pending) return "Wird ausgeführt …";
      if (action.entity.startsWith("scene.")) return "Aktivieren";
      if (state.state === "on") return "Ein · tippen zum Ausschalten";
      if (state.state === "off") return "Aus · tippen zum Einschalten";
      return state.state;
    }

    _renderActions(actions) {
      if (!actions.length) return "";
      return `<div class="action-row">${actions.map((action, index) => {
        const state = this._hass?.states?.[action.entity];
        const active = state?.state === "on";
        const pending = this._actionPending === index;
        return `<button type="button" class="action-button ${active ? "active" : ""}" data-service-action="${index}" ${pending ? "disabled" : ""} title="${escapeHtml(action.entity)}">
          <span class="action-icon">${icons[action.icon] || icons.sparkles}</span>
          <span><strong>${escapeHtml(action.name)}</strong><small>${escapeHtml(this._actionStateLabel(action, state, pending))}</small></span>
        </button>`;
      }).join("")}</div>`;
    }

    _renderSensorDetails(temperature, humidity) {
      const rows = [];
      for (const [kind, metric] of [["temperature", temperature], ["humidity", humidity]]) {
        const unit = kind === "temperature" ? this._temperatureUnit() : "%";
        for (const entityId of this._sensorIds[kind]) {
          const state = this._hass?.states?.[entityId];
          const value = state ? readStateValue(state, kind, unit) : null;
          const name = state?.attributes?.friendly_name || entityId;
          rows.push(`<div class="sensor-node">
            <span class="node-dot ${kind}"></span>
            <span class="node-name"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(entityId)}${state?.last_changed ? ` · ${escapeHtml(relativeTime(state.last_changed))}` : ""}</small></span>
            <span class="node-value">${escapeHtml(formatNumber(value))}<small>${escapeHtml(unit)}</small></span>
            <span class="signal" aria-label="Sensor aktiv"><i></i><i></i><i></i></span>
          </div>`);
        }
      }
      return `<details class="sensor-details">
        <summary><span>Sensor-Funk</span><span class="summary-meta">${rows.length} Knoten · Einzelwerte</span></summary>
        ${rows.length ? `<div class="sensor-list">${rows.join("")}</div>` : `<p class="sensor-empty">Noch keine Sensor-Knoten sichtbar.</p>`}
      </details>`;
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
      const detailsOpen = this.shadowRoot.querySelector(".sensor-details")?.open;
      const temperature = this._metric("temperature");
      const humidity = this._metric("humidity");
      const temperatureSeries = this._history.temperature || [];
      const humiditySeries = this._history.humidity || [];
      const temperatureTrend = this._trend(temperatureSeries, temperature.value, "temperature");
      const humidityTrend = this._trend(humiditySeries, humidity.value, "humidity");
      const status = getComfortStatus(temperature.value, humidity.value, this._config);
      const score = getComfortScore(temperature.value, humidity.value, this._config);
      const palette = getClimatePalette(temperature.value, humidity.value, this._config);
      const insight = getClimateInsight(temperature.value, humidity.value, temperatureTrend, humidityTrend, this._config);
      const actions = normalizeActions(this._config);
      const totalSensors = temperature.count + humidity.count;
      const title = this._config.name || this._areaName || "Raumklima";
      const daypart = getDaypart();
      const mood = score === null ? "Unbekannt" : score >= 90 ? "Harmonisch" : score >= 70 ? "Stimmig" : score >= 40 ? "Ausgleich nötig" : "Außer Takt";
      const lastUpdate = [temperature.lastChanged, humidity.lastChanged].filter(Boolean).sort().pop();
      const showDiscoveryNotice = this._discoveryError || (!this._discoveryLoading && totalSensors === 0 && !this._configError);
      let notice = "";
      if (this._configError) {
        notice = `<div class="notice warning" role="status">${icons.warning}<span>${escapeHtml(this._configError)}</span></div>`;
      } else if (this._discoveryError) {
        notice = `<div class="notice warning" role="status">${icons.warning}<span>${escapeHtml(this._discoveryError)}</span></div>`;
      } else if (showDiscoveryNotice) {
        notice = `<div class="notice warning" role="status">${icons.warning}<span><strong>Sensoren nicht gefunden.</strong> Prüfe die Area oder trage <code>temperature_entity</code> und <code>humidity_entity</code> manuell ein.</span></div>`;
      }
      if (this._actionError) {
        notice += `<div class="notice error" role="alert">${icons.warning}<span>${escapeHtml(this._actionError)}</span></div>`;
      }
      const historyMessage = this._historyLoading
        ? "Verlauf wird geladen …"
        : this._historyError || "Noch keine Verlaufsdaten für diesen Zeitraum.";
      const now = Date.now();
      const start = now - this._periodHours * 3600000;
      const chart = !temperatureSeries.length && !humiditySeries.length
        ? `<div class="chart-message">${escapeHtml(historyMessage)}</div>`
        : chartSvg(
          temperatureSeries,
          humiditySeries,
          temperature.value,
          humidity.value,
          temperature.unit,
          start,
          now,
          this._instanceId,
        );
      const historyNotice = this._historyError && (temperatureSeries.length || humiditySeries.length)
        ? `<div class="notice error" role="status">${icons.warning}<span>${escapeHtml(this._historyError)}</span></div>`
        : "";
      const periodButtons = PERIODS.map((hours) => `<button type="button" class="period-button ${hours === this._periodHours ? "active" : ""}" data-period="${hours}" aria-pressed="${hours === this._periodHours}">${hours === 24 ? "24 h" : hours === 168 ? "7 T" : "30 T"}</button>`).join("");
      const core = climateCoreSvg(score, palette, this._instanceId);
      const stars = starField();
      const sensorDetails = this._renderSensorDetails(temperature, humidity);
      const actionButtons = this._renderActions(actions);

      this.shadowRoot.innerHTML = `<style>${cardStyles}</style><ha-card>
        <div class="aurora" aria-hidden="true">${stars}</div>
        <header class="topbar">
          <div class="brand">
            <span class="brand-mark">${icons.room}</span>
            <div><div class="eyebrow">Room Climate / ${escapeHtml(daypart)}</div><h2>${escapeHtml(title)}</h2></div>
          </div>
          <div class="top-actions">
            <span class="live-pill"><i></i> LIVE</span>
            <button type="button" class="icon-button" data-action="refresh" title="Sensoren und Verlauf aktualisieren" aria-label="Aktualisieren">${icons.refresh}</button>
          </div>
        </header>
        ${notice}
        <section class="hero">
          <div class="core-wrap">${core}<div class="core-readout"><span>KOMFORT</span><strong>${escapeHtml(score ?? "—")}</strong><small>/ 100</small></div></div>
          <div class="hero-copy">
            <div class="hero-kicker"><span class="status ${status.tone}">${status.icon}${escapeHtml(status.label)}</span><span class="mood">${escapeHtml(mood)}</span></div>
            <h3>${escapeHtml(insight.title)}</h3>
            <p class="insight-text">${escapeHtml(insight.text)}</p>
            <div class="hero-meta">
              <span class="meta-chip">${totalSensors} Sensor${totalSensors === 1 ? "" : "en"}</span>
              <span class="meta-chip">${temperature.availableCount + humidity.availableCount} Werte live</span>
              ${this._areaName && this._config.name ? `<span class="meta-chip">${escapeHtml(this._areaName)}</span>` : ""}
            </div>
            ${actionButtons}
          </div>
        </section>
        <div class="metrics">${this._renderMetric("temperature", temperature, temperatureSeries)}${this._renderMetric("humidity", humidity, humiditySeries)}</div>
        <section class="history-section">
          <div class="history-header">
            <div><h3>Zeitmaschine</h3><p>${escapeHtml(formatPeriod(this._periodHours))} · getrennte Achsen · Hover für Details</p></div>
            <div class="period-switch" role="group" aria-label="Verlaufszeitraum">${periodButtons}</div>
          </div>
          <div class="legend"><span><i class="legend-dot temperature"></i>Temperatur (${escapeHtml(temperature.unit)})</span><span><i class="legend-dot humidity"></i>Luftfeuchtigkeit (%)</span></div>
          ${historyNotice}
          ${chart}
        </section>
        ${sensorDetails}
        <div class="footer"><span>${lastUpdate ? `Zuletzt ${escapeHtml(relativeTime(lastUpdate))}` : "Warte auf Sensorwerte"}</span><span>${totalSensors ? "Sensor-Funk aktiv" : "Manuelle Konfiguration möglich"}</span></div>
      </ha-card>`;
      if (detailsOpen) this.shadowRoot.querySelector(".sensor-details")?.setAttribute("open", "");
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
        <p class="hint">Die Area wird über die Home-Assistant-Registrierung aufgelöst. Entities sind optional und haben Vorrang. Erweiterte Actions sind per YAML möglich.</p>
        <div class="row">
          <label>Temperatur-Entity<input data-key="temperature_entity" value="${escapeHtml(this._config.temperature_entity || "")}" placeholder="sensor.wohnzimmer_temperature"></label>
          <label>Feuchtigkeits-Entity<input data-key="humidity_entity" value="${escapeHtml(this._config.humidity_entity || "")}" placeholder="sensor.wohnzimmer_humidity"></label>
        </div>
        <div class="row">
          <label>Lüfter-Entity (optional)<input data-key="fan_entity" value="${escapeHtml(this._config.fan_entity || "")}" placeholder="switch.wohnzimmer_fan"></label>
          <label>Szene-Entity (optional)<input data-key="scene_entity" value="${escapeHtml(this._config.scene_entity || "")}" placeholder="scene.wohnzimmer_abend"></label>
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
      getComfortScore,
      getClimateInsight,
      getClimatePalette,
      getDaypart,
      normalizeActions,
      getSensorKind,
      normalizeHistoryResponse,
      readStateValue,
    };
  }
})();
