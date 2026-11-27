# wildfire early warning and environmental monitoring prototype

An interactive, browser-only wildfire early warning and environmental monitoring prototype. All stations, readings, incidents, and insights are simulated locally. No account, API key, sensor, server, or database is needed.

## Run locally

Requires Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev
```

Open the local URL shown by Vite (usually `http://localhost:5173`).

## Checks

```bash
npm run typecheck
npm run lint
npm run build
```

The production bundle is written to `dist/`. Use `npm run preview` to inspect it locally.

## Demonstration walkthrough

1. Open **Simulation center** and select station `ANT-04`.
2. Enable audible alarms on **Settings** or **Alerts & notifications** if you want sound.
3. Choose **Wildfire outbreak**. The selected station's temperature, smoke, CO, and CO₂ rise gradually while humidity falls. The 2 second tick interval can be accelerated with the speed control.
4. Watch the risk gauge, charts, station marker, critical banner, toast, and alert counter update.
5. Open **Alerts & notifications** to acknowledge, mute, view, or resolve the incident. Review the persistent audit trail in **Event history**.
6. Choose **Normal conditions** for gradual recovery or **Reset simulation** for a fresh baseline.

## Architecture

- `src/model.ts`: station catalog, metric definitions, risk scoring, and scenario types.
- `src/simulation.tsx`: centralized seeded simulation reducer, independent station histories, scenario progression, alarms, events, and local persistence.
- `src/MapView.tsx`: Leaflet station and risk map, plus a clickable schematic fallback when tiles fail.
- `src/App.tsx`: eight page views, charts, alarm actions, Web Audio, CSV export, and navigation.
- `src/styles.css`: responsive dark and light visual system. Tailwind CSS is available for utility styling; the component visual system uses explicit CSS classes.

Preferences and event history are stored in browser `localStorage`. Current simulation state resets on refresh. Map tiles use the free CARTO/OSM tile service when available; the app switches to its local schematic map if tile loading fails. The rest of the dashboard works offline after the app assets have loaded.

## Safety and scope

Risk scores (0–29 low, 30–59 moderate, 60–79 high, 80–100 critical) use illustrative rules for a product demonstration. They are **not scientifically validated wildfire detection criteria**. ForestGuard AI is not an operational emergency warning service. 

## Academic Project Context

This prototype is developed as part of the SENG 491–492
Graduation Project at Çankaya University, Department of
Software Engineering.

- **Project:** Forest Fire Indicator Monitoring and Warning System
- **Group:** 10
- **Advisor:** Sacip Toker

### Team Members

- Ümit Kağan Aslan
- Ülkü İlayda Ay
- Mustafa Yusuf Onur

### Current Prototype and Future Development

The current running skeleton demonstrates the monitoring
interface and warning workflow using simulated environmental
data.

The planned system includes ESP32-based sensor stations,
LoRa communication, a FastAPI backend, PostgreSQL storage,
and a React monitoring interface.

A separate machine-learning research component will evaluate
Random Forest, Support Vector Machine, Logistic Regression,
and Soft Voting using the published Industrial Hall dataset.

The current simulation is a preliminary demonstration and
does not represent the final hardware configuration or
validated machine-learning results.

