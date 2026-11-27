import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Activity, AlertCircle, AlertTriangle, ArrowDownRight, ArrowUpRight, Battery, BarChart3, Bell, BellOff, Check, CheckCheck, ChevronLeft, ChevronRight, Clock3, CloudFog, Download, Flame, Gauge, History, Info, LayoutDashboard, Leaf, MapPinned, Menu, MoreHorizontal, Pause, Play, Radio, RotateCcw, Search, Settings2, ShieldCheck, SlidersHorizontal, Sun, Thermometer, Volume2, VolumeX, Wifi, WifiOff, Wind, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { MapView } from './MapView';
import { METRICS, SCENARIOS, severity, type Alarm, type Metric, type Scenario, type Station } from './model';
import { useSimulation } from './simulation';
type Page = 'overview' | 'map' | 'stations' | 'analytics' | 'alerts' | 'history' | 'simulation' | 'settings';
const nav: {
  id: Page;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [{
  id: 'overview',
  label: 'Overview',
  icon: LayoutDashboard
}, {
  id: 'map',
  label: 'Live forest map',
  icon: MapPinned
}, {
  id: 'stations',
  label: 'Sensor stations',
  icon: Radio
}, {
  id: 'analytics',
  label: 'Environmental analytics',
  icon: BarChart3
}, {
  id: 'alerts',
  label: 'Alerts & notifications',
  icon: Bell
}, {
  id: 'history',
  label: 'Event history',
  icon: History
}, {
  id: 'simulation',
  label: 'Simulation center',
  icon: SlidersHorizontal
}, {
  id: 'settings',
  label: 'Settings',
  icon: Settings2
}];
const number = (n: number, d = 0) => n.toLocaleString('en-US', {
  minimumFractionDigits: d,
  maximumFractionDigits: d
});
const time = (t: number) => new Date(t).toLocaleTimeString('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});
const dateTime = (t: number) => new Date(t).toLocaleString('en-US', {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false
});
const titleCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function StatusPill({
  score,
  online = true
}: {
  score: number;
  online?: boolean;
}) {
  const s = severity(score, online);
  return <span className={`status-pill ${s}`}><i />{s === 'moderate' ? 'Elevated' : titleCase(s)}</span>;
}
function RiskGauge({
  score,
  size = 'large'
}: {
  score: number;
  size?: 'large' | 'small';
}) {
  const s = severity(score);
  return <div className={`risk-gauge ${size} ${s}`} style={{
    background: `conic-gradient(var(--risk-color) ${score * 3.6}deg, var(--gauge-track) 0)`
  }} role="img" aria-label={`Risk score ${score} out of 100`}><div className="risk-gauge-inner"><strong>{score}</strong><span>/ 100</span></div></div>;
}
function Sparkline({
  values,
  color,
  up
}: {
  values: number[];
  color: string;
  up?: boolean;
}) {
  const min = Math.min(...values),
    max = Math.max(...values),
    range = max - min || 1;
  const points = values.map((v, i) => `${i / (values.length - 1) * 100},${30 - (v - min) / range * 24}`).join(' ');
  return <svg className="sparkline" viewBox="0 0 100 32" preserveAspectRatio="none" aria-label={up ? 'Increasing trend' : 'Recent trend'}><polyline fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" points={points} /></svg>;
}
function SectionTitle({
  eyebrow,
  title,
  action
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  return <div className="section-title"><div>{eyebrow && <span className="eyebrow">{eyebrow}</span>}<h2>{title}</h2></div>{action}</div>;
}
function MetricTile({
  label,
  value,
  foot,
  icon: Icon,
  tone
}: {
  label: string;
  value: string | number;
  foot: string;
  icon: typeof Activity;
  tone?: string;
}) {
  return <div className="metric-tile"><div className="metric-tile-top"><span>{label}</span><Icon size={17} style={{
        color: tone || 'var(--muted)'
      }} /></div><div className="metric-tile-value">{value}</div><div className="metric-tile-foot">{foot}</div></div>;
}
function SensorCard({
  station,
  metric
}: {
  station: Station;
  metric: typeof METRICS[number];
}) {
  const values = station.history.slice(-22).map(h => h[metric.key]);
  const current = station.reading[metric.key];
  const difference = current - values[0];
  const up = difference > .3;
  const down = difference < -.3;
  const danger = metric.key === 'temperature' && current > 37 || metric.key === 'humidity' && current < 28 || metric.key === 'smoke' && current > 35 || metric.key === 'co' && current > 6;
  return <div className="sensor-card"><div className="sensor-card-header"><span className="sensor-icon" style={{
        color: metric.color,
        background: `${metric.color}15`
      }}>{metric.key === 'temperature' ? <Thermometer size={17} /> : metric.key === 'wind' ? <Wind size={17} /> : metric.key === 'smoke' ? <CloudFog size={17} /> : <Activity size={17} />}</span><span className={`sensor-state ${danger ? 'danger' : ''}`}><i />{danger ? 'Elevated' : 'Normal'}</span></div><div className="sensor-name">{metric.label}</div><div className="sensor-value">{number(current, metric.decimals)}<small>{metric.unit}</small></div><div className="sensor-bottom"><span className={up ? 'trend up' : down ? 'trend down' : 'trend'}>{up ? <ArrowUpRight size={14} /> : down ? <ArrowDownRight size={14} /> : <MoreHorizontal size={14} />} {up ? 'Rising' : down ? 'Falling' : 'Stable'}</span><Sparkline values={values} color={metric.color} up={up} /></div></div>;
}
function StationDetail({
  station,
  onClose,
  showClose = false
}: {
  station: Station;
  onClose?: () => void;
  showClose?: boolean;
}) {
  const last = station.history.slice(-24);
  return <div className="station-detail"><div className="detail-head"><div><div className="eyebrow">STATION INTELLIGENCE</div><h3>{station.id}</h3><p>{station.name} · {station.region}</p></div>{showClose && <button className="icon-button" onClick={onClose} aria-label="Close station details"><X size={18} /></button>}</div><div className="detail-status"><StatusPill score={station.risk} online={station.online} /><span><Battery size={15} /> {number(station.battery, 0)}%</span><span>{station.online ? <Wifi size={15} /> : <WifiOff size={15} />} {station.online ? 'Connected' : 'Offline'}</span></div><div className="detail-risk"><RiskGauge score={station.risk} size="small" /><div><span className="eyebrow">FIRE RISK SCORE</span><strong>{titleCase(severity(station.risk, station.online))} risk</strong><p>{station.factors.join(' · ')}</p></div></div><div className="detail-chart"><div className="mini-title">Risk history <span>Latest 48 seconds</span></div><ResponsiveContainer width="100%" height={110}><AreaChart data={last}><defs><linearGradient id={`risk-${station.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#87ce91" stopOpacity={.28} /><stop offset="100%" stopColor="#87ce91" stopOpacity={0} /></linearGradient></defs><Area type="monotone" dataKey="risk" stroke="#88cf91" strokeWidth={2} fill={`url(#risk-${station.id})`} isAnimationActive={false} /><Tooltip contentStyle={{
            background: '#17211d',
            border: '1px solid #34453b',
            borderRadius: 8,
            color: '#e8eee8'
          }} formatter={(v: unknown): [string, string] => [`${v}/100`, 'Risk']} /></AreaChart></ResponsiveContainer></div><div className="detail-chart"><div className="mini-title">Environmental trends <span>Temperature & humidity</span></div><ResponsiveContainer width="100%" height={100}><LineChart data={last}><Line type="monotone" dataKey="temperature" stroke="#f4a260" strokeWidth={2} dot={false} isAnimationActive={false} /><Line type="monotone" dataKey="humidity" stroke="#60b9d4" strokeWidth={2} dot={false} isAnimationActive={false} /><Tooltip contentStyle={{
            background: '#17211d',
            border: '1px solid #34453b',
            borderRadius: 8,
            color: '#e8eee8'
          }} /></LineChart></ResponsiveContainer></div><div className="detail-readings">{METRICS.map(m => <div key={m.key}><span>{m.short}</span><strong>{number(station.reading[m.key], m.decimals)} <small>{m.unit}</small></strong></div>)}</div><div className="detail-coordinates"><MapPinned size={14} />{station.lat.toFixed(4)}° N, {station.lng.toFixed(4)}° E</div></div>;
}
function Assistant({
  station
}: {
  station: Station;
}) {
  const phrase = station.risk >= 80 ? 'immediate simulated investigation is recommended' : station.risk >= 60 ? 'closer monitoring is recommended' : station.risk >= 30 ? 'continue observing local conditions' : 'conditions remain within the normal simulated range';
  return <div className="assistant-card"><div className="assistant-heading"><span className="assistant-mark"><Activity size={18} /></span><div><strong>Risk assistant</strong><span>SIMULATED INSIGHT</span></div><span className="assistant-spark">✦</span></div><p><strong>{station.id}</strong> is currently at <strong>{station.risk}/100</strong> risk. {station.factors.length ? `${titleCase(station.factors.slice(0, 3).join(', '))} ${station.factors.length === 1 ? 'is' : 'are'} contributing; ` : ''}{phrase}.</p><div className="assistant-footer"><Info size={13} /> Generated locally from illustrative rules</div></div>;
}
function AlarmActions({
  alarm,
  onView
}: {
  alarm: Alarm;
  onView: (id: string) => void;
}) {
  const {
    dispatch
  } = useSimulation();
  return <div className="alarm-actions"><button className="button small primary" onClick={() => onView(alarm.stationId)}><MapPinned size={14} /> View station</button>{!alarm.acknowledgedAt && <button className="button small" onClick={() => dispatch({
      type: 'ack',
      id: alarm.id,
      at: Date.now()
    })}><Check size={14} /> Acknowledge</button>}<button className="button small" onClick={() => dispatch({
      type: 'mute',
      id: alarm.id
    })}>{alarm.muted ? <Volume2 size={14} /> : <VolumeX size={14} />} {alarm.muted ? 'Unmute' : 'Mute'}</button><button className="button small" onClick={() => dispatch({
      type: 'resolve',
      id: alarm.id,
      at: Date.now()
    })}><CheckCheck size={14} /> Resolve</button></div>;
}
function exportCsv(rows: Station[], metric: Metric) {
  const header = 'station_id,station_name,region,timestamp,metric,value,risk_score';
  const lines = rows.flatMap(s => s.history.map(h => [s.id, `"${s.name}"`, s.region, new Date(h.time).toISOString(), metric, h[metric], h.risk].join(',')));
  const blob = new Blob([[header, ...lines].join('\n')], {
    type: 'text/csv;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `forestguard-${metric}-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
export function App() {
  const {
    state,
    dispatch
  } = useSimulation();
  const [page, setPage] = useState<Page>('overview');
  const [mobileNav, setMobileNav] = useState(false);
  const [stationFilter, setStationFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [chartMetric, setChartMetric] = useState<Metric>('temperature');
  const [chartRange, setChartRange] = useState<30 | 60 | 120>(120);
  const [historyFilter, setHistoryFilter] = useState('all');
  const [toast, setToast] = useState<string | null>(null);
  const seenAlarm = useRef<string[]>(state.alarms.map(a => a.id));
  const audioRef = useRef<AudioContext | null>(null);
  const selected = state.stations.find(s => s.id === state.selectedId) || state.stations[0];
  const active = state.alarms.filter(a => !a.resolvedAt);
  const alarmSignature = active.map(a => `${a.id}-${a.acknowledgedAt}-${a.muted}`).join('|');
  const hasAudibleActive = active.some(a => !a.acknowledgedAt && !a.muted);
  const online = state.stations.filter(s => s.online).length;
  const critical = state.stations.filter(s => s.online && s.risk >= 80).length;
  const average = Math.round(state.stations.filter(s => s.online).reduce((sum, s) => sum + s.risk, 0) / Math.max(1, online));
  const metric = METRICS.find(m => m.key === chartMetric)!;
  const navigate = (id: Page) => {
    setPage(id);
    setMobileNav(false);
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };
  const viewStation = (id: string) => {
    dispatch({
      type: 'select',
      id
    });
    navigate('map');
  };
  const toggleSound = () => {
    if (!state.preferences.audioEnabled) {
      try {
        const ctx = audioRef.current || new AudioContext();
        audioRef.current = ctx;
        void ctx.resume();
      } catch {/* Audio unavailable on this device. */}
    }
    dispatch({
      type: 'preferences',
      value: {
        audioEnabled: !state.preferences.audioEnabled
      }
    });
  };
  useEffect(() => {
    const fresh = state.alarms.filter(a => !seenAlarm.current.includes(a.id));
    if (fresh.length) {
      setToast(`Critical risk detected at ${fresh[0].stationId} · ${fresh[0].score}/100`);
      seenAlarm.current = state.alarms.map(a => a.id);
      const timer = window.setTimeout(() => setToast(null), 6500);
      return () => window.clearTimeout(timer);
    }
  }, [state.alarms]);
  useEffect(() => {
    if (!state.preferences.audioEnabled || !hasAudibleActive) return;
    const beep = () => {
      try {
        const Ctx = window.AudioContext;
        if (!Ctx) return;
        const ctx = audioRef.current || new Ctx();
        audioRef.current = ctx;
        void ctx.resume();
        [0, .22, .44].forEach(delay => {
          const oscillator = ctx.createOscillator(),
            gain = ctx.createGain();
          oscillator.type = 'sine';
          oscillator.frequency.setValueAtTime(690, ctx.currentTime + delay);
          oscillator.frequency.linearRampToValueAtTime(880, ctx.currentTime + delay + .13);
          gain.gain.setValueAtTime(.0001, ctx.currentTime + delay);
          gain.gain.exponentialRampToValueAtTime(.07, ctx.currentTime + delay + .025);
          gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + delay + .18);
          oscillator.connect(gain).connect(ctx.destination);
          oscillator.start(ctx.currentTime + delay);
          oscillator.stop(ctx.currentTime + delay + .2);
        });
      } catch {/* Audio availability varies by browser. */}
    };
    beep();
    const timer = window.setInterval(beep, 7000);
    return () => window.clearInterval(timer);
  }, [state.preferences.audioEnabled, alarmSignature, hasAudibleActive]);
  useEffect(() => {
    if (!state.preferences.audioEnabled) return;
    const unlock = () => {
      try {
        const ctx = audioRef.current || new AudioContext();
        audioRef.current = ctx;
        void ctx.resume();
      } catch {/* Audio unavailable. */}
    };
    window.addEventListener('pointerdown', unlock, {
      once: true
    });
    window.addEventListener('keydown', unlock, {
      once: true
    });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [state.preferences.audioEnabled]);
  useEffect(() => () => {
    void audioRef.current?.close();
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = state.preferences.theme;
  }, [state.preferences.theme]);
  const chartData = selected.history.slice(-chartRange / 2).map(h => ({
    ...h,
    label: time(h.time)
  }));
  const compareData = state.stations.filter(s => s.online).map(s => ({
    name: s.id,
    risk: s.risk,
    temperature: s.reading.temperature,
    smoke: s.reading.smoke
  })).sort((a, b) => b.risk - a.risk).slice(0, 10);
  const scenarioIcon = (name: string) => name === 'flame' ? <Flame /> : name === 'sun' ? <Sun /> : name === 'wind' ? <Wind /> : name === 'cloud' ? <CloudFog /> : name === 'wifi' ? <WifiOff /> : name === 'leaf' ? <Leaf /> : <Activity />;
  return <div className={`app ${state.preferences.compactSidebar ? 'sidebar-compact' : ''}`}>
    <aside className={`sidebar ${mobileNav ? 'mobile-open' : ''}`}><div className="brand"><span className="brand-icon"><Leaf size={23} strokeWidth={2.4} /></span><div><strong>ForestGuard<span> AI</span></strong><small>WILDFIRE INTELLIGENCE</small></div><button className="sidebar-collapse icon-button" onClick={() => dispatch({
          type: 'preferences',
          value: {
            compactSidebar: !state.preferences.compactSidebar
          }
        })} aria-label="Toggle sidebar"><ChevronLeft size={17} /></button></div><div className="sidebar-scroll"><div className="nav-caption">WORKSPACE</div><nav aria-label="Main navigation">{nav.slice(0, 5).map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)} title={item.label}><item.icon size={19} /><span>{item.label}</span>{item.id === 'alerts' && active.length > 0 && <b>{active.length}</b>}</button>)}</nav><div className="nav-caption second">SYSTEM</div><nav aria-label="System navigation">{nav.slice(5).map(item => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => navigate(item.id)} title={item.label}><item.icon size={19} /><span>{item.label}</span></button>)}</nav><div className="sidebar-status"><div className="sidebar-status-top"><span className="live-dot" /> SYSTEM OPERATIONAL</div><strong>{online} of {state.stations.length} stations online</strong><div className="sidebar-progress"><span style={{
              width: `${online / state.stations.length * 100}%`
            }} /></div><small>Last sync {time(state.lastSync)}</small></div></div><div className="sidebar-bottom"><span className="avatar">FG</span><div><strong>Command Center</strong><small>Simulation workspace</small></div><MoreHorizontal size={18} /></div></aside>
    {mobileNav && <button className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobileNav(false)} />}
    <div className="main-shell"><header className="topbar"><div className="topbar-left"><button className="mobile-menu icon-button" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={21} /></button><div className="breadcrumb">FORESTGUARD <ChevronRight size={13} /> <span>{nav.find(n => n.id === page)?.label.toUpperCase()}</span></div></div><div className="topbar-right"><span className="simulation-badge"><span /> SIMULATION MODE</span><span className="top-separator" /><button className="icon-button top-icon" onClick={() => dispatch({
            type: 'preferences',
            value: {
              theme: state.preferences.theme === 'dark' ? 'light' : 'dark'
            }
          })} title="Toggle theme" aria-label="Toggle theme"><Sun size={18} /></button><button className="icon-button top-icon notification-button" onClick={() => navigate('alerts')} aria-label={`Open alerts, ${active.length} active`}><Bell size={18} />{active.length > 0 && <i />}</button><span className="top-avatar">FG</span></div></header>
      <main className="content"><AnimatePresence mode="wait"><motion.div key={page} initial={{
            opacity: 0,
            y: 8
          }} animate={{
            opacity: 1,
            y: 0
          }} exit={{
            opacity: 0,
            y: -5
          }} transition={{
            duration: .2
          }}>
      {page === 'overview' && <><div className="page-intro overview-intro"><div><div className="eyebrow"><span className="eyebrow-line" /> LIVE ENVIRONMENTAL MONITORING</div><h1>The forest, in focus<span className="heading-dot">.</span></h1><p>Real-time visibility across Türkiye's high-priority forest regions.</p></div><div className="intro-actions"><button className="button" onClick={() => navigate('simulation')}><SlidersHorizontal size={16} /> Run scenario</button><button className="button primary" onClick={() => navigate('map')}><MapPinned size={16} /> Explore live map</button></div></div>
      {active.length > 0 && <div className="critical-banner"><div className="critical-banner-icon"><AlertTriangle size={22} /></div><div><strong>Critical wildfire risk detected</strong><span>{active.length} active {active.length === 1 ? 'alarm' : 'alarms'} · {active[0].stationId} reached {active[0].score}/100</span></div><button className="button danger" onClick={() => navigate('alerts')}>Review alerts <ChevronRight size={15} /></button></div>}
      <div className="overview-metrics"><MetricTile label="Deployed stations" value={state.stations.length} foot="Across 5 forest regions" icon={Radio} /><MetricTile label="Network status" value={`${online} / ${state.stations.length}`} foot={`${state.stations.length - online} stations offline`} icon={Wifi} tone="var(--green)" /><MetricTile label="Active alerts" value={active.length.toString().padStart(2, '0')} foot={active.length ? 'Require attention' : 'No open incidents'} icon={Bell} tone={active.length ? 'var(--red)' : 'var(--green)'} /><MetricTile label="Critical zones" value={critical.toString().padStart(2, '0')} foot="Risk score ≥ 80" icon={Flame} tone={critical ? 'var(--red)' : 'var(--muted)'} /><MetricTile label="Average risk" value={`${average}/100`} foot="Across online stations" icon={Gauge} tone="var(--amber)" /><MetricTile label="Last sync" value={time(state.lastSync)} foot={`Every ${2 / state.speed}s while running`} icon={Clock3} /></div>
      <div className="overview-main"><div className="panel map-panel"><SectionTitle eyebrow="GEOSPATIAL OVERVIEW" title="Forest network" action={<button className="text-action" onClick={() => navigate('map')}>Full map <ChevronRight size={16} /></button>} /><MapView stations={state.stations} selectedId={state.selectedId} onSelect={id => dispatch({
                    type: 'select',
                    id
                  })} overlay={state.preferences.riskOverlay} compact /><div className="map-panel-footer"><span><span className="live-dot" /> Live sensor positions</span><span>Last synchronized {time(state.lastSync)}</span></div></div><div className="panel risk-panel"><SectionTitle eyebrow="SELECTED STATION" title="Current risk" action={<button className="icon-button" onClick={() => navigate('stations')} aria-label="View all stations"><MoreHorizontal size={20} /></button>} /><div className="risk-panel-station"><div><strong>{selected.id}</strong><span>{selected.name}, {selected.region}</span></div><StatusPill score={selected.risk} online={selected.online} /></div><div className="risk-center"><RiskGauge score={selected.risk} /><div className="risk-caption">Illustrative fire risk score</div></div><div className="risk-factors"><span>CONTRIBUTING FACTORS</span><p>{selected.factors.join(' · ')}</p></div><button className="risk-detail-link" onClick={() => navigate('map')}>View station intelligence <ChevronRight size={16} /></button></div></div>
      <div className="overview-lower"><div className="panel readings-panel"><SectionTitle eyebrow="LIVE TELEMETRY · \u00a0" title={`Sensor readings · ${selected.id}`} action={<span className="updated-label"><span className="live-dot" /> Updates every {2 / state.speed}s</span>} /><div className="sensor-grid">{METRICS.map(m => <SensorCard key={m.key} station={selected} metric={m} />)}</div></div><div className="right-stack"><Assistant station={selected} /><div className="panel quick-stations"><SectionTitle eyebrow="NETWORK WATCH" title="Stations to watch" action={<button className="text-action" onClick={() => navigate('stations')}>View all <ChevronRight size={15} /></button>} />{[...state.stations].sort((a, b) => b.risk - a.risk).slice(0, 4).map(s => <button className="quick-station" key={s.id} onClick={() => viewStation(s.id)}><span className={`station-dot ${severity(s.risk, s.online)}`} /><span><strong>{s.id}</strong><small>{s.name}</small></span><strong className="quick-score">{s.risk}<small>/100</small></strong><ChevronRight size={15} /></button>)}</div></div></div></>}
      {page === 'map' && <><div className="page-intro"><div><div className="eyebrow">LIVE GEOSPATIAL INTELLIGENCE</div><h1>Forest map<span className="heading-dot">.</span></h1><p>Explore the sensor network and inspect conditions at every station.</p></div><div className="intro-actions"><select className="map-station-select" aria-label="Select map station" value={selected.id} onChange={e => dispatch({
                    type: 'select',
                    id: e.target.value
                  })}>{state.stations.map(s => <option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}</select><label className="toggle-inline"><input type="checkbox" checked={state.preferences.riskOverlay} onChange={e => dispatch({
                      type: 'preferences',
                      value: {
                        riskOverlay: e.target.checked
                      }
                    })} /><span /> Risk area overlays</label></div></div><div className="map-page-layout"><div className="panel map-page-panel"><MapView stations={state.stations} selectedId={selected.id} onSelect={id => dispatch({
                    type: 'select',
                    id
                  })} overlay={state.preferences.riskOverlay} /></div><div className="panel detail-panel"><StationDetail station={selected} /></div></div><p className="disclaimer"><Info size={15} /> Map positions and risk areas are simulated. Risk thresholds are illustrative, not validated wildfire detection criteria.</p></>}
      {page === 'stations' && <><div className="page-intro"><div><div className="eyebrow">SENSOR NETWORK</div><h1>Sensor stations<span className="heading-dot">.</span></h1><p>Monitor station health, live readings, and regional risk.</p></div><div className="intro-actions"><span className="outline-count"><span className="live-dot" /> {online} online</span></div></div><div className="panel table-panel"><div className="table-controls"><div className="search-field"><Search size={17} /><input placeholder="Search stations or regions" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search stations" /></div><div className="filter-pills">{['all', 'Antalya', 'Muğla', 'İzmir', 'Mersin', 'offline'].map(f => <button key={f} className={stationFilter === f ? 'selected' : ''} onClick={() => setStationFilter(f)}>{f === 'all' ? 'All stations' : titleCase(f)}</button>)}</div></div><div className="table-scroll"><table><thead><tr><th>STATION</th><th>REGION</th><th>STATUS</th><th>TEMP</th><th>HUMIDITY</th><th>SMOKE</th><th>BATTERY</th><th>RISK</th><th></th></tr></thead><tbody>{state.stations.filter(s => (stationFilter === 'all' || stationFilter === 'offline' && !s.online || s.region === stationFilter) && `${s.id} ${s.name} ${s.region}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => b.risk - a.risk).map(s => <tr key={s.id} onClick={() => viewStation(s.id)} tabIndex={0} onKeyDown={e => {
                        if (e.key === 'Enter') viewStation(s.id);
                      }}><td><span className="table-station-icon"><Radio size={16} /></span><span><strong>{s.id}</strong><small>{s.name}</small></span></td><td>{s.region}</td><td><StatusPill score={s.risk} online={s.online} /></td><td>{number(s.reading.temperature, 1)}°C</td><td>{number(s.reading.humidity)}%</td><td>{number(s.reading.smoke)} µg/m³</td><td><span className="battery-value"><Battery size={16} />{number(s.battery)}%</span></td><td><span className={`table-risk ${severity(s.risk, s.online)}`}>{s.risk}/100</span></td><td><ChevronRight size={16} /></td></tr>)}</tbody></table></div>{!state.stations.some(s => (stationFilter === 'all' || stationFilter === 'offline' && !s.online || s.region === stationFilter) && `${s.id} ${s.name} ${s.region}`.toLowerCase().includes(search.toLowerCase())) && <div className="empty-state"><Search size={26} /><strong>No matching stations</strong><span>Try another search or region filter.</span></div>}</div></>}
      {page === 'analytics' && <><div className="page-intro"><div><div className="eyebrow">ENVIRONMENTAL ANALYTICS</div><h1>Make sense of signals<span className="heading-dot">.</span></h1><p>Explore live sensor trends and compare risk across the network.</p></div><div className="intro-actions"><button className="button" onClick={() => exportCsv(state.stations, chartMetric)}><Download size={16} /> Export CSV</button></div></div><div className="analytics-controls panel"><label>Station <select value={selected.id} onChange={e => dispatch({
                    type: 'select',
                    id: e.target.value
                  })}>{state.stations.map(s => <option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}</select></label><label>Measurement <select value={chartMetric} onChange={e => setChartMetric(e.target.value as Metric)}>{METRICS.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}</select></label><div className="range-tabs" aria-label="Time range">{([30, 60, 120] as const).map(v => <button key={v} className={chartRange === v ? 'selected' : ''} onClick={() => setChartRange(v)}>{v < 60 ? '30 sec' : `${v / 60} min`}</button>)}</div></div><div className="analytics-grid"><div className="panel chart-panel"><SectionTitle eyebrow="TIME SERIES" title={`${metric.label} · ${selected.id}`} action={<span className="chart-current" style={{
                    color: metric.color
                  }}>{number(selected.reading[chartMetric], metric.decimals)} {metric.unit}</span>} /><div className="large-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{
                        top: 14,
                        right: 8,
                        left: -12,
                        bottom: 0
                      }}><defs><linearGradient id="metricGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={metric.color} stopOpacity={.28} /><stop offset="100%" stopColor={metric.color} stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" /><XAxis dataKey="label" tick={{
                          fill: 'var(--muted)',
                          fontSize: 12
                        }} axisLine={false} tickLine={false} minTickGap={28} /><YAxis tick={{
                          fill: 'var(--muted)',
                          fontSize: 12
                        }} axisLine={false} tickLine={false} domain={['dataMin - 2', 'dataMax + 2']} /><Tooltip contentStyle={{
                          background: 'var(--panel)',
                          border: '1px solid var(--border)',
                          borderRadius: 10,
                          color: 'var(--text)'
                        }} /><Area type="monotone" dataKey={chartMetric} stroke={metric.color} strokeWidth={2.5} fill="url(#metricGradient)" isAnimationActive={false} /></AreaChart></ResponsiveContainer></div><div className="chart-foot">Showing {chartData.length} samples · Updated {time(state.lastSync)} · Simulation speed {state.speed}×</div></div><div className="panel analytics-summary"><SectionTitle eyebrow="CURRENT SNAPSHOT" title="Station conditions" /><div className="analytics-summary-risk"><RiskGauge score={selected.risk} size="small" /><span><strong>{titleCase(severity(selected.risk))}</strong><small>Illustrative risk level</small></span></div>{METRICS.map(m => <div className="analytics-reading" key={m.key}><span><i style={{
                        background: m.color
                      }} />{m.label}</span><strong>{number(selected.reading[m.key], m.decimals)} {m.unit}</strong></div>)}</div></div><div className="panel comparison-panel"><SectionTitle eyebrow="NETWORK COMPARISON" title="Highest risk stations" action={<span className="updated-label">Online stations only</span>} /><div className="comparison-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={compareData} margin={{
                      top: 16,
                      right: 14,
                      left: -15,
                      bottom: 0
                    }}><CartesianGrid vertical={false} stroke="var(--chart-grid)" strokeDasharray="3 5" /><XAxis dataKey="name" tick={{
                        fill: 'var(--muted)',
                        fontSize: 12
                      }} axisLine={false} tickLine={false} /><YAxis tick={{
                        fill: 'var(--muted)',
                        fontSize: 12
                      }} axisLine={false} tickLine={false} domain={[0, 100]} /><Tooltip contentStyle={{
                        background: 'var(--panel)',
                        border: '1px solid var(--border)',
                        borderRadius: 10,
                        color: 'var(--text)'
                      }} /><Line dataKey="risk" stroke="#88cf91" strokeWidth={2.5} dot={{
                        r: 4,
                        fill: '#88cf91'
                      }} activeDot={{
                        r: 6
                      }} /></LineChart></ResponsiveContainer></div></div><p className="disclaimer"><Info size={15} /> Scores and thresholds are illustrative demo rules and are not scientifically validated detection criteria.</p></>}
      {page === 'alerts' && <><div className="page-intro"><div><div className="eyebrow">INCIDENT RESPONSE</div><h1>Alerts & notifications<span className="heading-dot">.</span></h1><p>Review, acknowledge, mute, and resolve simulated alarms.</p></div><div className="intro-actions"><button className="button" onClick={toggleSound}>{state.preferences.audioEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />} Sound {state.preferences.audioEnabled ? 'enabled' : 'disabled'}</button></div></div><div className="overview-metrics alert-metrics"><MetricTile label="Active alerts" value={active.length} foot="Open incidents" icon={AlertTriangle} tone="var(--red)" /><MetricTile label="Acknowledged" value={active.filter(a => a.acknowledgedAt).length} foot="Awaiting resolution" icon={Check} tone="var(--amber)" /><MetricTile label="Resolved" value={state.alarms.filter(a => a.resolvedAt).length} foot="This session" icon={ShieldCheck} tone="var(--green)" /></div><div className="panel alerts-panel"><SectionTitle eyebrow="ACTIVE INCIDENTS" title="Needs attention" />{active.length ? active.map(a => <div className="alarm-card" key={a.id}><div className="alarm-card-icon"><Flame size={22} /></div><div className="alarm-card-body"><div className="alarm-card-title"><strong>Critical risk · {a.stationId}</strong><span>{dateTime(a.startedAt)}</span></div><p>{a.stationName} reached a simulated risk score of <strong>{a.score}/100</strong>. Triggering measurements: {a.factors.join(', ')}.</p><div className="alarm-measures"><span>{number(a.reading.temperature, 1)}°C temperature</span><span>{number(a.reading.humidity)}% humidity</span><span>{number(a.reading.smoke)} µg/m³ smoke</span><span>{number(a.reading.co, 1)} ppm CO</span></div><AlarmActions alarm={a} onView={viewStation} /></div><StatusPill score={a.score} /></div>) : <div className="empty-state roomy"><ShieldCheck size={31} /><strong>All clear across the network</strong><span>No active alarms. Run a wildfire scenario to test the response workflow.</span><button className="button primary" onClick={() => navigate('simulation')}>Open simulation center</button></div>}</div>{state.alarms.some(a => a.resolvedAt) && <div className="panel alerts-panel resolved-panel"><SectionTitle eyebrow="RESOLVED" title="Recently closed" />{state.alarms.filter(a => a.resolvedAt).slice(0, 5).map(a => <div className="resolved-row" key={a.id}><CheckCheck size={18} /><strong>{a.stationId}</strong><span>{a.stationName}</span><small>Resolved {dateTime(a.resolvedAt!)}</small></div>)}</div>}</>}
      {page === 'history' && <><div className="page-intro"><div><div className="eyebrow">AUDIT TRAIL</div><h1>Event history<span className="heading-dot">.</span></h1><p>A persistent local record of simulated alarms and actions.</p></div><div className="intro-actions"><button className="button" onClick={() => dispatch({
                    type: 'clearHistory'
                  })} disabled={!state.events.length}>Clear history</button></div></div><div className="panel history-panel"><div className="table-controls"><div className="filter-pills">{['all', 'critical', 'acknowledged', 'resolved', 'system'].map(f => <button key={f} className={historyFilter === f ? 'selected' : ''} onClick={() => setHistoryFilter(f)}>{titleCase(f)}</button>)}</div><span className="updated-label">{state.events.length} events stored locally</span></div><div className="timeline">{state.events.filter(e => historyFilter === 'all' || e.type === historyFilter).map(e => <div className="timeline-item" key={e.id}><span className={`timeline-icon ${e.type}`}>{e.type === 'critical' ? <Flame size={17} /> : e.type === 'resolved' ? <CheckCheck size={17} /> : e.type === 'acknowledged' ? <Check size={17} /> : <Activity size={17} />}</span><div><strong>{e.title}</strong><p>{e.detail}</p><small>{dateTime(e.at)} {e.stationId ? `· ${e.stationId}` : ''}</small></div></div>)}{!state.events.some(e => historyFilter === 'all' || e.type === historyFilter) && <div className="empty-state roomy"><History size={30} /><strong>No events in this view</strong><span>Simulation events and alarm actions will appear here.</span></div>}</div></div></>}
      {page === 'simulation' && <><div className="page-intro"><div><div className="eyebrow">DEMONSTRATION LAB</div><h1>Simulation center<span className="heading-dot">.</span></h1><p>Trigger environmental scenarios and watch the whole command center respond.</p></div><div className="intro-actions"><button className="button" onClick={() => dispatch({
                    type: 'reset'
                  })}><RotateCcw size={16} /> Reset simulation</button></div></div><div className="simulation-layout"><div><div className="panel sim-controls"><SectionTitle eyebrow="ENGINE CONTROLS" title="Live simulation" action={<span className={`engine-state ${state.running ? 'running' : ''}`}><i />{state.running ? 'Running' : 'Paused'}</span>} /><div className="engine-controls"><button className="button primary" onClick={() => dispatch({
                        type: 'running',
                        value: !state.running
                      })}>{state.running ? <Pause size={16} /> : <Play size={16} />} {state.running ? 'Pause' : 'Resume'}</button><label>Simulation speed <select value={state.speed} onChange={e => dispatch({
                          type: 'speed',
                          value: Number(e.target.value)
                        })}><option value={.5}>0.5×</option><option value={1}>1×</option><option value={2}>2×</option><option value={4}>4×</option></select></label><label>Target station <select value={state.selectedId} onChange={e => dispatch({
                          type: 'select',
                          id: e.target.value
                        })}>{state.stations.map(s => <option key={s.id} value={s.id}>{s.id} · {s.name}</option>)}</select></label></div><div className="engine-meta"><span><Clock3 size={15} /> Last tick {time(state.lastSync)}</span><span><Activity size={15} /> {state.ticks} ticks</span><span><Radio size={15} /> {online}/{state.stations.length} online</span></div></div><div className="section-title scenario-section-title"><div><span className="eyebrow">SCENARIO LIBRARY</span><h2>Choose an event</h2></div></div><div className="scenario-grid">{SCENARIOS.map(sc => <button key={sc.id} className={`scenario-card ${state.scenario === sc.id ? 'selected' : ''}`} onClick={() => dispatch({
                      type: 'scenario',
                      scenario: sc.id as Scenario,
                      stationId: state.selectedId
                    })}><span className={`scenario-icon ${sc.id}`}>{scenarioIcon(sc.icon)}</span><span className="scenario-title"><strong>{sc.title}</strong>{state.scenario === sc.id && <Check size={16} />}</span><span className="scenario-description">{sc.description}</span><span className="scenario-impact">{sc.impact}</span></button>)}</div></div><div className="sim-right"><div className="panel scenario-live"><SectionTitle eyebrow="LIVE RESPONSE" title={selected.id} /><div className="scenario-live-station">{selected.name} · {selected.region}<StatusPill score={selected.risk} online={selected.online} /></div><div className="scenario-score"><RiskGauge score={selected.risk} size="small" /><div><span>Current risk score</span><strong>{selected.risk}<small>/100</small></strong><p>{selected.factors.join(' · ')}</p></div></div><div className="scenario-meter"><span>RISK PROGRESSION</span><div><i style={{
                          width: `${selected.risk}%`,
                          background: selected.risk >= 80 ? 'var(--red)' : selected.risk >= 60 ? 'var(--orange)' : selected.risk >= 30 ? 'var(--amber)' : 'var(--green)'
                        }} /></div><small>Critical alarm threshold: 80</small></div><div className="scenario-readings">{(['temperature', 'humidity', 'smoke', 'co', 'co2', 'wind'] as Metric[]).map(key => {
                        const m = METRICS.find(m => m.key === key)!;
                        return <div key={key}><span>{m.short}</span><strong>{number(selected.reading[key], m.decimals)} {m.unit}</strong></div>;
                      })}</div></div><div className="simulation-note"><Info size={17} /><p>Scenarios progressively alter mock readings every tick. These rules are for demonstration only and do not represent validated wildfire detection science.</p></div></div></div></>}
      {page === 'settings' && <><div className="page-intro"><div><div className="eyebrow">PREFERENCES</div><h1>Settings<span className="heading-dot">.</span></h1><p>Customize the dashboard and alarm behavior. Preferences are saved on this device.</p></div></div><div className="settings-layout"><div className="panel settings-panel"><SectionTitle eyebrow="APPEARANCE" title="Display preferences" /><div className="setting-row"><span className="setting-icon"><Sun size={19} /></span><div><strong>Light theme</strong><p>Switch between dark command center and light display.</p></div><label className="switch"><input type="checkbox" checked={state.preferences.theme === 'light'} onChange={e => dispatch({
                        type: 'preferences',
                        value: {
                          theme: e.target.checked ? 'light' : 'dark'
                        }
                      })} /><span /></label></div><div className="setting-row"><span className="setting-icon"><Menu size={19} /></span><div><strong>Compact sidebar</strong><p>Give the monitoring area more horizontal space.</p></div><label className="switch"><input type="checkbox" checked={state.preferences.compactSidebar} onChange={e => dispatch({
                        type: 'preferences',
                        value: {
                          compactSidebar: e.target.checked
                        }
                      })} /><span /></label></div><div className="setting-row"><span className="setting-icon"><MapPinned size={19} /></span><div><strong>Map risk overlays</strong><p>Display simulated risk areas around high-risk stations.</p></div><label className="switch"><input type="checkbox" checked={state.preferences.riskOverlay} onChange={e => dispatch({
                        type: 'preferences',
                        value: {
                          riskOverlay: e.target.checked
                        }
                      })} /><span /></label></div></div><div className="panel settings-panel"><SectionTitle eyebrow="ALARM SYSTEM" title="Notifications" /><div className="setting-row"><span className="setting-icon"><Volume2 size={19} /></span><div><strong>Audible alarms</strong><p>Play a short tone for active, unacknowledged critical alerts.</p></div><label className="switch"><input type="checkbox" checked={state.preferences.audioEnabled} onChange={toggleSound} /><span /></label></div><div className="setting-info"><BellOff size={17} /><span>Alarm sound starts only after you enable it. Muting or acknowledging an incident stops its sound.</span></div></div><div className="panel settings-panel about-panel"><SectionTitle eyebrow="ABOUT THIS DEMO" title="Simulation methodology" /><p>ForestGuard AI generates independent, gradually changing readings for 18 simulated stations. Scenario controls correlate heat, humidity, smoke, combustion gases, wind, and connectivity. The local rule-based score runs from 0 to 100 and drives visual alerts.</p><div className="threshold-list"><span><i className="low" />0–29 Low</span><span><i className="moderate" />30–59 Moderate</span><span><i className="high" />60–79 High</span><span><i className="critical" />80–100 Critical</span></div><p className="important-note"><AlertCircle size={17} /> This prototype is not an operational warning system. Its thresholds are illustrative and have not been scientifically validated.</p></div></div></>}
      </motion.div></AnimatePresence></main><footer className="footer"><span>ForestGuard AI <i /> Simulation environment</span><span>All data is locally generated · No external sensors connected</span></footer></div>
    <AnimatePresence>{toast && <motion.div className="toast" role="alert" initial={{
        opacity: 0,
        y: 20,
        x: '50%'
      }} animate={{
        opacity: 1,
        y: 0,
        x: '50%'
      }} exit={{
        opacity: 0,
        y: 20,
        x: '50%'
      }}><span><Flame size={19} /></span><strong>{toast}</strong><button onClick={() => {
          setToast(null);
          navigate('alerts');
        }}>View alert</button><button className="toast-close" aria-label="Dismiss notification" onClick={() => setToast(null)}><X size={16} /></button></motion.div>}</AnimatePresence>
  </div>;
}
