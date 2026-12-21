# Room Climate Card

Eine eigenständige [Home-Assistant-Card](https://www.home-assistant.io/dashboards/) für ein Raumklima-Dashboard. Die Card sucht in einer Home-Assistant-**Area** nach Temperatur- und Luftfeuchtigkeitssensoren, zeigt die aktuellen Werte und macht Verlauf und Trend auf einen Blick sichtbar.

![Room Climate Card – Atmosphere Demo](docs/room-climate-atmosphere.png)

## Was die Card kann

- **Automatische Sensorerkennung:** Area-, Entity- und Device-Registry von Home Assistant werden ausgewertet.
- **Aktuelle Werte:** Temperatur und relative Luftfeuchtigkeit mit eigenen Farben und Sensorname.
- **Verlauf und Trend:** 24 Stunden, 7 Tage oder 30 Tage; zwei getrennte Y-Achsen sowie kleine Sparklines.
- **Wohlfühlstatus:** beispielsweise „Wohlfühlklima“, „Zu warm“, „Zu trocken“ oder „Zu feucht“.
- **Mehrere Sensoren:** Werte desselben Typs werden als Mittelwert aus den verfügbaren Sensoren gebildet.
- **Einheitenumrechnung:** °C, °F und K werden in die in Home Assistant eingestellte Temperatureinheit umgerechnet.
- **Visueller Editor:** Area, Name, optionale Entities und Standardverlauf lassen sich direkt in der Dashboard-Bearbeitung einstellen.
- **Manuelle Fallbacks:** Explicit Entities funktionieren auch, wenn der Registry-Zugriff für den Benutzer eingeschränkt ist.
- **Atmosphere-Kern:** animierter Klima-Orb mit Komfort-Score von 0–100, dynamischer Farbwelt und Tageszeit-Stimmung.
- **Intelligente Empfehlungen:** reagiert auf Komfortgrenzen, Trends und Tageszeit mit konkreten Raumtipps.
- **Sensor-Funk:** aufklappbare Einzelwerte aller erkannten Sensoren statt nur eines Mittelwerts.
- **Optionale Actions:** Lüfter, Szenen und bis zu vier weitere Home-Assistant-Services direkt aus der Card auslösen.
- **Interaktive Zeitmaschine:** Perioden-Umschaltung und Hover-Details im Verlaufsdiagramm.
- **Responsive und theme-fähig:** verwendet Home-Assistant-Farben, funktioniert auf dem Smartphone und respektiert `prefers-reduced-motion`.

> Die Card benötigt für Verlaufsdaten den Home-Assistant-Rekorder (`recorder`). Aktuelle Werte funktionieren auch ohne gespeicherten Verlauf.

## Installation über Marketplace / HACS

Für den Marketplace wird ein **öffentliches GitHub-Repository** benötigt. Ab Home Assistant 2026.11 ist der Marketplace unter **Einstellungen → Marketplace** verfügbar; ältere Installationen können die Card weiterhin über HACS als custom repository hinzufügen.

1. Stelle dieses Repository auf GitHub öffentlich bereit.
2. Füge es im Marketplace über den Repository-Link oder die GitHub-Verbindung als custom repository mit der Kategorie **plugin / Dashboard** hinzu. Bei älterer HACS-Version findest du den Punkt unter **HACS → Frontend → Explore & Add Repositories**.
3. Installiere die Card und lade das Home-Assistant-Frontend neu.

Das Repository enthält die für Marketplace/HACS notwendige `hacs.json` und das Modul unter `dist/room-climate-card.js`. Der Eintrag `filename` in `hacs.json` verweist ausdrücklich auf diese Datei.

### Manuelle Installation (alternativ)

1. Kopiere `dist/room-climate-card.js` nach `<home-assistant-config>/www/community/<repository-name>/room-climate-card.js`.
2. Trage in der `configuration.yaml` unter `lovelace` eine Resource ein. Ersetze `<repository-name>` durch den Namen deines GitHub-Repositories:

   ```yaml
   lovelace:
     resources:
       - url: /local/community/<repository-name>/room-climate-card.js
         type: module
   ```

3. Lade das Frontend neu. Die Card ist vollständig eigenständig und benötigt keine weiteren JavaScript-Abhängigkeiten.

## Konfiguration

### Automatisch über eine Area

```yaml
type: custom:room-climate-card
area: living_room
name: Wohnzimmer
history_hours: 24
comfort_temperature: [18, 24]
comfort_humidity: [40, 60]
fan_entity: switch.living_room_fan       # optional
scene_entity: scene.living_room_relax    # optional
```

`area` ist die Area-ID aus Home Assistant, nicht unbedingt der Anzeigename. Die Area kann auch über den visuellen Editor ausgewählt werden.

### Manuell mit Entities

```yaml
type: custom:room-climate-card
name: Schlafzimmer
temperature_entity: sensor.schlafzimmer_temperature
humidity_entity: sensor.schlafzimmer_humidity
history_hours: 168
```

Du kannst eine Area und zusätzlich manuelle Entities verwenden. Für einen Typ mit manueller Entity hat diese Entity Vorrang vor der automatischen Erkennung.

### Optionale Komfortgrenzen

```yaml
comfort_temperature: [18, 24]  # °C in der konfigurierten Anzeigeeinheit
comfort_humidity: [40, 60]     # relative Luftfeuchtigkeit in %
```

Die Grenzen können auch als `min`/`max`-Objekt angegeben werden. `history_hours` akzeptiert `24`, `168` oder `720`; in der Card kann der Zeitraum jederzeit umgeschaltet werden.

### Optionale Actions

`fan_entity` und `scene_entity` sind die kurze Schreibweise für zwei Buttons. Für individuelle Actions kannst du stattdessen oder zusätzlich eine `actions`-Liste verwenden:

```yaml
actions:
  - entity: switch.living_room_fan
    name: Lüften
    icon: fan
    service: toggle
  - entity: scene.living_room_relax
    name: Abendmodus
    icon: moon
    service: turn_on
  - entity: light.living_room
    name: Licht
    icon: light
    service: toggle
```

Unterstützte Icons sind `fan`, `moon`, `wind`, `light`, `sparkles`, `temperature` und `humidity`. Es werden maximal vier Actions angezeigt. Die Card ruft dabei `hass.callService(domain, service, { entity_id })` auf; ohne konfigurierte Actions bleiben die Buttons komplett aus.

## Dashboard hinzufügen

1. Dashboard bearbeiten → **Karte hinzufügen**.
2. Nach **Room Climate Card** suchen oder **Manuell** und `custom:room-climate-card` wählen.
3. Die Konfiguration über den Editor oder YAML übernehmen.

## GitHub Actions

Die Workflows sind bereits im Repository vorbereitet:

- `.github/workflows/hacs.yml` führt die offizielle HACS-Validierung mit `category: plugin` bei Pushs, Pull Requests, täglich und manuell aus.
- `.github/workflows/test.yml` führt die Unit-Tests und die JavaScript-Syntaxprüfung aus.
- `.github/workflows/release.yml` erstellt bei einem Tag wie `v1.0.0` ein vollständiges GitHub-Release und hängt `dist/room-climate-card.js` als Release-Asset an.

Das Projekt steht unter der MIT-Lizenz (`LICENSE`). Für einen Eintrag im öffentlichen Catalog sind zusätzlich ein vollständiges GitHub-Release sowie Repository-Metadaten wie Beschreibung, Topics, aktivierte Issues und Bilder in der README erforderlich. Diese Angaben müssen auf GitHub beziehungsweise in der README gepflegt werden.

## Lokale Demo und Tests

Die Demo benötigt keinen Build-Schritt und keine npm-Abhängigkeiten:

```bash
# Im Projektordner einen kleinen statischen Server starten, z. B.:
python3 -m http.server 8080
# Dann http://localhost:8080/demo.html öffnen
```

Die Demo simuliert Areas, Registries, aktuelle States und History-Antworten. Über die Buttons „Ideal“, „Zu warm“, „Zu trocken“ und „Zu feucht“ siehst du den Klima-Kern und die Empfehlungen live wechseln; Lüfter und Szene sind anklickbar. Sie ist nicht Teil der für Home Assistant benötigten Card-Datei.

Tests und Syntaxprüfung:

```bash
npm test
npm run check
```

## Projektstruktur

```text
LICENSE                                           # MIT-Lizenz
hacs.json                                         # Marketplace/HACS-Metadaten
dist/room-climate-card.js                         # Card + visueller Editor
.github/workflows/
  hacs.yml                                        # offizielle HACS-Validierung
  test.yml                                        # Unit-Tests und Syntaxprüfung
  release.yml                                     # Release mit Card-Asset
demo.html                                         # interaktive lokale Vorschau
docs/room-climate-atmosphere.png                  # Screenshot für README/Marketplace
tests/room-climate-core.test.js                   # Unit-Tests
package.json                                      # Test-Skripte, keine Dependencies
```

## Fehlerbehebung

- **„Sensoren nicht gefunden“:** Prüfe, ob die Sensoren in der Area oder an einem Gerät mit Area-Zuordnung liegen. Alternativ die Entitys manuell eintragen.
- **Registry-Fehler:** Der Benutzer benötigt lesenden Zugriff auf die Area-/Entity-/Device-Registrierung. Manuelle Entities bleiben als Fallback verfügbar.
- **Keine Verlaufsdaten:** recorder muss laufen und die Entities müssen historisch gespeichert werden. Nach dem Hinzufügen kann es einen Moment dauern, bis genügend Daten vorhanden sind.
- **Alte Card nach Update:** Frontend-Cache mit Strg+F5 (bzw. Cmd+Shift+R) leeren oder Browser neu laden.
