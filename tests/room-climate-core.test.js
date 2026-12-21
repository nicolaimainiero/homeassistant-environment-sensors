const test = require("node:test");
const assert = require("node:assert/strict");

const {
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
} = require("../dist/room-climate-card.js");

function state(entityId, value, unit, extra = {}) {
  return {
    entity_id: entityId,
    state: String(value),
    last_changed: new Date().toISOString(),
    attributes: { unit_of_measurement: unit, ...extra },
  };
}

test("temperature conversion supports Celsius, Fahrenheit and Kelvin", () => {
  assert.equal(convertTemperature(20, "°C", "°C"), 20);
  assert.equal(convertTemperature(68, "°F", "°C"), 20);
  assert.equal(convertTemperature(293.15, "K", "°C"), 20);
  assert.equal(convertTemperature(20, "°C", "°F"), 68);
  assert.equal(convertTemperature("unavailable", "°C", "°C"), null);
});

test("sensor kind uses device class and useful fallbacks", () => {
  assert.equal(getSensorKind(state("sensor.a", 21, "°C")), "temperature");
  assert.equal(getSensorKind(state("sensor.b", 45, "%")), "humidity");
  assert.equal(getSensorKind({ entity_id: "sensor.wohnzimmer_temperatur", attributes: { friendly_name: "Wohnzimmer Temperatur" } }), "temperature");
  assert.equal(getSensorKind({ entity_id: "sensor.unknown", attributes: {} }), null);
});

test("discovery resolves area through device registry and honors explicit entities", () => {
  const hass = {
    states: {
      "sensor.auto_temperature": state("sensor.auto_temperature", 21, "°C", { device_class: "temperature" }),
      "sensor.auto_humidity": state("sensor.auto_humidity", 45, "%", { device_class: "humidity" }),
      "sensor.manual_temperature": state("sensor.manual_temperature", 22, "°C", { device_class: "temperature" }),
    },
  };
  const registries = {
    areas: [{ area_id: "living_room", name: "Wohnzimmer" }],
    devices: [{ id: "device-1", area_id: "living_room" }],
    entities: [
      { entity_id: "sensor.auto_temperature", device_id: "device-1" },
      { entity_id: "sensor.auto_humidity", device_id: "device-1" },
      { entity_id: "sensor.manual_temperature", area_id: "living_room" },
      { entity_id: "sensor.other_room", area_id: "bedroom" },
    ],
  };
  const result = discoverSensors(hass, {
    area: "living_room",
    temperature_entity: "sensor.manual_temperature",
  }, registries);
  assert.deepEqual(result.temperature, ["sensor.manual_temperature"]);
  assert.deepEqual(result.humidity, ["sensor.auto_humidity"]);
  assert.equal(result.areaName, "Wohnzimmer");
});

test("discovery can use area_id state attributes as a restricted-access fallback", () => {
  const hass = {
    states: {
      "sensor.room_temperature": state("sensor.room_temperature", 20, "°C", { device_class: "temperature", area_id: "room" }),
      "sensor.room_humidity": state("sensor.room_humidity", 50, "%", { device_class: "humidity", area_id: "room" }),
    },
  };
  const result = discoverSensors(hass, { area: "room" });
  assert.deepEqual(result.temperature, ["sensor.room_temperature"]);
  assert.deepEqual(result.humidity, ["sensor.room_humidity"]);
});

test("history response is mapped to entities even without entity ids in rows", () => {
  const rows = [[{ state: "20" }], [{ state: "45" }]];
  const result = normalizeHistoryResponse(rows, ["sensor.temp", "sensor.humidity"]);
  assert.equal(result["sensor.temp"][0].state, "20");
  assert.equal(result["sensor.humidity"][0].state, "45");
});

test("series forward-fills and averages multiple sensors", () => {
  const start = Date.parse("2026-01-01T00:00:00.000Z");
  const middle = start + 5000;
  const end = start + 10000;
  const at = (time, value, entityId) => ({
    entity_id: entityId,
    state: String(value),
    last_changed: new Date(time).toISOString(),
    attributes: { unit_of_measurement: "°C" },
  });
  const history = {
    "sensor.a": [at(start, 20, "sensor.a"), at(middle, 22, "sensor.a")],
    "sensor.b": [at(start, 22, "sensor.b"), at(middle, 24, "sensor.b")],
  };
  const series = buildSeries(history, ["sensor.a", "sensor.b"], "temperature", start, end, "°C");
  assert.equal(series.length, 2);
  assert.equal(series[0].value, 21);
  assert.equal(series[1].value, 23);
});

test("comfort status reports missing, comfortable and out-of-range values", () => {
  assert.equal(getComfortStatus(null, null).label, "Keine Daten");
  assert.equal(getComfortStatus(21, 45).label, "Wohlfühlklima");
  assert.equal(getComfortStatus(26, 45).label, "Zu warm");
  assert.equal(getComfortStatus(21, 35).label, "Zu trocken");
  assert.equal(getComfortStatus(21, null).label, "Teilweise erfasst");
});

test("dynamic text is escaped before entering the card template", () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">'), "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
});

test("comfort score rewards the ideal range and penalizes deviations", () => {
  assert.equal(getComfortScore(21, 45), 100);
  assert.equal(getComfortScore(null, null), null);
  assert.ok(getComfortScore(27, 45) < 100);
  assert.ok(getComfortScore(21, 75) < 100);
  assert.equal(getComfortScore(21, 45, { comfort_temperature: [20, 22], comfort_humidity: [40, 50] }), 100);
});

test("climate insights react to values, trends and time of day", () => {
  assert.equal(getClimateInsight(21, 45, null, null, {}, 13).title, "Perfekte Balance");
  assert.equal(getClimateInsight(27, 45, null, null, {}, 13).title, "Frische Luft tut not");
  assert.equal(getClimateInsight(21, 45, null, null, {}, 23).title, "Nacht atmet mit");
  assert.equal(getClimateInsight(21, 45, { direction: "up" }, { direction: "down" }, {}, 13).title, "Trockene Aufwärtsbewegung");
});

test("climate palette and daypart provide distinct atmospheric states", () => {
  assert.equal(getClimatePalette(21, 45).a, "#62e6c5");
  assert.notEqual(getClimatePalette(10, 45).a, getClimatePalette(21, 45).a);
  assert.equal(getDaypart(7), "Morgen");
  assert.equal(getDaypart(13), "Tag");
  assert.equal(getDaypart(19), "Abend");
  assert.equal(getDaypart(23), "Nacht");
});

test("actions support shorthand, generic services and deduplication", () => {
  const actions = normalizeActions({
    fan_entity: "switch.room_fan",
    scene_entity: "scene.room_relax",
    actions: [
      { entity: "light.room", name: "Licht", icon: "light", service: "toggle" },
      { entity: "switch.room_fan", name: "Duplikat" },
      { entity: "invalid" },
    ],
  });
  assert.deepEqual(actions.map((action) => action.entity), ["light.room", "switch.room_fan", "scene.room_relax"]);
  assert.equal(actions[0].icon, "light");
  assert.equal(actions[2].service, "turn_on");
});
