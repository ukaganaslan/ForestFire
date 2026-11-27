import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { clamp, scoreRisk, STATION_SEEDS, type Alarm, type Event, type Preferences, type Reading, type Scenario, type Station } from './model';
type State = {
  stations: Station[];
  selectedId: string;
  scenario: Scenario;
  scenarioStationId: string;
  running: boolean;
  speed: number;
  ticks: number;
  lastSync: number;
  seed: number;
  alarms: Alarm[];
  events: Event[];
  preferences: Preferences;
};
type Action = {
  type: 'tick';
  at: number;
} | {
  type: 'select';
  id: string;
} | {
  type: 'scenario';
  scenario: Scenario;
  stationId: string;
} | {
  type: 'running';
  value: boolean;
} | {
  type: 'speed';
  value: number;
} | {
  type: 'reset';
} | {
  type: 'ack';
  id: string;
  at: number;
} | {
  type: 'mute';
  id: string;
} | {
  type: 'resolve';
  id: string;
  at: number;
} | {
  type: 'preferences';
  value: Partial<Preferences>;
} | {
  type: 'clearHistory';
};
type Context = {
  state: State;
  dispatch: React.Dispatch<Action>;
};
const SimulationContext = createContext<Context | null>(null);
const PREF_KEY = 'forestguard-preferences-v1',
  HISTORY_KEY = 'forestguard-history-v1',
  ALARM_KEY = 'forestguard-alarms-v1';
const defaultPreferences: Preferences = {
  theme: 'dark',
  audioEnabled: false,
  riskOverlay: true,
  compactSidebar: false
};
const readStored = <T,>(key: string, fallback: T): T => {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
};
function nextRandom(seed: number): [number, number] {
  const s = Math.imul(seed, 1664525) + 1013904223 >>> 0;
  return [s, s / 4294967296];
}
const round = (n: number, d = 1) => Number(n.toFixed(d));
function baseReading(i: number): Reading {
  return {
    temperature: round(27.1 + i % 6 * 1.18),
    humidity: round(53 - i % 5 * 3.1),
    oxygen: round(20.9 - i % 3 * .04, 2),
    co2: Math.round(407 + i % 4 * 17),
    co: round(.7 + i % 4 * .22),
    smoke: round(7 + i % 5 * 2.1),
    wind: round(8 + i % 6 * 1.9)
  };
}
function makeStations(): Station[] {
  const at = Date.now();
  return STATION_SEEDS.map(([id, name, region, lat, lng], i) => {
    const reading = baseReading(i);
    if (i === 3) {
      reading.temperature = 33.4;
      reading.humidity = 32;
      reading.smoke = 17;
      reading.wind = 19;
    }
    if (i === 9) {
      reading.temperature = 32.3;
      reading.humidity = 33;
      reading.smoke = 19;
    }
    const {
      score,
      factors
    } = scoreRisk(reading);
    const history = Array.from({
      length: 30
    }, (_, j) => ({
      ...reading,
      temperature: round(reading.temperature + Math.sin(j * .34 + i) * .6),
      humidity: round(reading.humidity + Math.cos(j * .26 + i) * 1.4),
      smoke: round(Math.max(0, reading.smoke + Math.sin(j * .41 + i) * 1.4)),
      time: at - (29 - j) * 2000,
      risk: score
    }));
    return {
      id,
      name,
      region,
      lat,
      lng,
      battery: Math.max(65, 98 - i),
      online: true,
      reading,
      history,
      risk: score,
      factors
    };
  });
}
function initialState(): State {
  return {
    stations: makeStations(),
    selectedId: 'ANT-04',
    scenario: 'normal',
    scenarioStationId: 'ANT-04',
    running: true,
    speed: 1,
    ticks: 0,
    lastSync: Date.now(),
    seed: 271828,
    alarms: readStored<Alarm[]>(ALARM_KEY, []).slice(0, 100).map(a => a.resolvedAt ? a : {
      ...a,
      resolvedAt: Date.now()
    }),
    events: readStored<Event[]>(HISTORY_KEY, []).slice(0, 300),
    preferences: {
      ...defaultPreferences,
      ...readStored<Partial<Preferences>>(PREF_KEY, {})
    }
  };
}
function targetReading(base: Reading, scenario: Scenario, progress: number): Reading {
  const p = clamp(progress, 0, 1);
  switch (scenario) {
    case 'heatwave':
      return {
        ...base,
        temperature: base.temperature + 14 * p,
        humidity: base.humidity - 25 * p,
        wind: base.wind + 4 * p
      };
    case 'rapid':
      return {
        ...base,
        temperature: base.temperature + 18 * p,
        humidity: base.humidity - 16 * p
      };
    case 'smoke':
      return {
        ...base,
        smoke: base.smoke + 155 * p,
        co: base.co + 20 * p,
        co2: base.co2 + 340 * p,
        temperature: base.temperature + 4 * p
      };
    case 'wildfire':
      return {
        ...base,
        temperature: base.temperature + 23 * p,
        humidity: base.humidity - 33 * p,
        smoke: base.smoke + 220 * p,
        co: base.co + 28 * p,
        co2: base.co2 + 540 * p,
        oxygen: base.oxygen - .45 * p,
        wind: base.wind + 9 * p
      };
    case 'wind':
      return {
        ...base,
        wind: base.wind + 42 * p,
        humidity: base.humidity - 33 * p,
        temperature: base.temperature + 6 * p
      };
    default:
      return base;
  }
}
function step(state: State, at: number): State {
  let seed = state.seed;
  const random = () => {
    let r;
    [seed, r] = nextRandom(seed);
    return r;
  };
  const progress = Math.min(1, (state.ticks + 1) / 11);
  const target = state.scenarioStationId;
  const region = state.stations.find(s => s.id === target)?.region;
  const stations = state.stations.map((station, i) => {
    const impacted = station.id === target;
    const base = baseReading(i);
    const scenario = impacted ? state.scenario : 'normal';
    const desired = targetReading(base, scenario, progress);
    const prev = station.reading;
    const drift = (scale: number) => (random() - .5) * scale;
    const approach = (key: keyof Reading, rate: number, jitter: number) => round(prev[key] + (desired[key] - prev[key]) * rate + drift(jitter), key === 'co2' || key === 'smoke' ? 0 : key === 'oxygen' ? 2 : 1);
    const reading: Reading = {
      temperature: clamp(approach('temperature', .34, .28), -5, 65),
      humidity: clamp(approach('humidity', .34, 1.1), 4, 100),
      oxygen: clamp(approach('oxygen', .24, .025), 19, 21.2),
      co2: clamp(approach('co2', .38, 6), 350, 2500),
      co: clamp(approach('co', .42, .15), 0, 100),
      smoke: clamp(approach('smoke', .43, 2.5), 0, 500),
      wind: clamp(approach('wind', .32, 1), 0, 100)
    };
    let online = station.online;
    if (state.scenario === 'malfunction' && impacted) online = false;else if (state.scenario === 'network' && station.region === region) online = false;else if (!online && random() < .2) online = true;else if (online && random() < .0005) online = false;
    const battery = clamp(round(station.battery - (random() < .09 ? .1 : 0), 1), 0, 100);
    if (battery < 5) online = false;
    const {
      score,
      factors
    } = scoreRisk(reading, prev);
    const sample = {
      ...reading,
      time: at,
      risk: score
    };
    return {
      ...station,
      reading,
      history: [...station.history.slice(-59), sample],
      risk: score,
      factors,
      online,
      battery
    };
  });
  const alarms = [...state.alarms];
  const events = [...state.events];
  stations.forEach(station => {
    if (!station.online || station.risk < 80) return;
    const existing = alarms.find(a => a.stationId === station.id && !a.resolvedAt);
    const last = alarms.find(a => a.stationId === station.id);
    if (existing || last && at - last.startedAt < 60000) return;
    const id = `alarm-${station.id}-${at}`;
    alarms.unshift({
      id,
      stationId: station.id,
      stationName: station.name,
      startedAt: at,
      muted: false,
      score: station.risk,
      reading: {
        ...station.reading
      },
      factors: [...station.factors]
    });
    events.unshift({
      id: `event-${id}`,
      at,
      type: 'critical',
      stationId: station.id,
      title: `Critical risk · ${station.id}`,
      detail: `Risk ${station.risk}/100. ${station.factors.join(', ')}.`
    });
  });
  return {
    ...state,
    stations,
    alarms: alarms.slice(0, 100),
    events: events.slice(0, 300),
    lastSync: at,
    ticks: state.ticks + 1,
    seed
  };
}
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'tick':
      return state.running ? step(state, action.at) : state;
    case 'select':
      return {
        ...state,
        selectedId: action.id
      };
    case 'scenario':
      return {
        ...state,
        scenario: action.scenario,
        scenarioStationId: action.stationId,
        selectedId: action.stationId,
        ticks: 0,
        running: true,
        events: [{
          id: `scenario-${Date.now()}`,
          at: Date.now(),
          type: 'system' as const,
          stationId: action.stationId,
          title: `Scenario started · ${action.scenario}`,
          detail: `Target station ${action.stationId}.`
        }, ...state.events].slice(0, 300)
      };
    case 'running':
      return {
        ...state,
        running: action.value
      };
    case 'speed':
      return {
        ...state,
        speed: action.value
      };
    case 'reset':
      {
        const fresh = initialState();
        return {
          ...fresh,
          preferences: state.preferences,
          events: state.events,
          alarms: state.alarms.map(a => a.resolvedAt ? a : {
            ...a,
            resolvedAt: Date.now()
          }),
          running: true
        };
      }
    case 'ack':
      return {
        ...state,
        alarms: state.alarms.map(a => a.id === action.id ? {
          ...a,
          acknowledgedAt: action.at
        } : a),
        events: [{
          id: `ack-${action.id}`,
          at: action.at,
          type: 'acknowledged' as const,
          stationId: state.alarms.find(a => a.id === action.id)?.stationId,
          title: 'Alarm acknowledged',
          detail: state.alarms.find(a => a.id === action.id)?.stationName || ''
        }, ...state.events].slice(0, 300)
      };
    case 'mute':
      return {
        ...state,
        alarms: state.alarms.map(a => a.id === action.id ? {
          ...a,
          muted: !a.muted
        } : a)
      };
    case 'resolve':
      return {
        ...state,
        alarms: state.alarms.map(a => a.id === action.id ? {
          ...a,
          resolvedAt: action.at
        } : a),
        events: [{
          id: `resolve-${action.id}`,
          at: action.at,
          type: 'resolved' as const,
          stationId: state.alarms.find(a => a.id === action.id)?.stationId,
          title: 'Alarm resolved',
          detail: state.alarms.find(a => a.id === action.id)?.stationName || ''
        }, ...state.events].slice(0, 300)
      };
    case 'preferences':
      return {
        ...state,
        preferences: {
          ...state.preferences,
          ...action.value
        }
      };
    case 'clearHistory':
      return {
        ...state,
        events: []
      };
  }
}
export function SimulationProvider({
  children
}: {
  children: ReactNode;
}) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState);
  useEffect(() => {
    const timer = window.setInterval(() => dispatch({
      type: 'tick',
      at: Date.now()
    }), 2000 / state.speed);
    return () => window.clearInterval(timer);
  }, [state.speed]);
  useEffect(() => {
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(state.preferences));
    } catch {/* Storage can be disabled. */}
  }, [state.preferences]);
  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(state.events));
    } catch {/* Storage can be disabled. */}
  }, [state.events]);
  useEffect(() => {
    try {
      localStorage.setItem(ALARM_KEY, JSON.stringify(state.alarms));
    } catch {/* Storage can be disabled. */}
  }, [state.alarms]);
  const value = useMemo(() => ({
    state,
    dispatch
  }), [state]);
  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>;
}
export function useSimulation() {
  const context = useContext(SimulationContext);
  if (!context) throw new Error('Simulation provider missing');
  return context;
}
