export type Reading = {
  temperature: number;
  humidity: number;
  oxygen: number;
  co2: number;
  co: number;
  smoke: number;
  wind: number;
};
export type Metric = keyof Reading;
export type Sample = Reading & {
  time: number;
  risk: number;
};
export type Station = {
  id: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  battery: number;
  online: boolean;
  reading: Reading;
  history: Sample[];
  risk: number;
  factors: string[];
};
export type Severity = 'low' | 'moderate' | 'high' | 'critical' | 'offline';
export type Scenario = 'normal' | 'heatwave' | 'rapid' | 'smoke' | 'wildfire' | 'wind' | 'malfunction' | 'network';
export type Alarm = {
  id: string;
  stationId: string;
  stationName: string;
  startedAt: number;
  resolvedAt?: number;
  acknowledgedAt?: number;
  muted: boolean;
  score: number;
  reading: Reading;
  factors: string[];
};
export type Event = {
  id: string;
  at: number;
  type: 'critical' | 'acknowledged' | 'resolved' | 'system';
  stationId?: string;
  title: string;
  detail: string;
};
export type Preferences = {
  theme: 'dark' | 'light';
  audioEnabled: boolean;
  riskOverlay: boolean;
  compactSidebar: boolean;
};
export const METRICS: {
  key: Metric;
  label: string;
  short: string;
  unit: string;
  color: string;
  decimals: number;
}[] = [{
  key: 'temperature',
  label: 'Temperature',
  short: 'Temp',
  unit: '°C',
  color: '#f4a260',
  decimals: 1
}, {
  key: 'humidity',
  label: 'Relative humidity',
  short: 'Humidity',
  unit: '%',
  color: '#60b9d4',
  decimals: 0
}, {
  key: 'oxygen',
  label: 'Oxygen concentration',
  short: 'Oxygen',
  unit: '%',
  color: '#a5bd9a',
  decimals: 1
}, {
  key: 'co2',
  label: 'Carbon dioxide',
  short: 'CO₂',
  unit: 'ppm',
  color: '#b7a9f2',
  decimals: 0
}, {
  key: 'co',
  label: 'Carbon monoxide',
  short: 'CO',
  unit: 'ppm',
  color: '#ed907f',
  decimals: 1
}, {
  key: 'smoke',
  label: 'Smoke particles',
  short: 'Smoke',
  unit: 'µg/m³',
  color: '#e7bd74',
  decimals: 0
}, {
  key: 'wind',
  label: 'Wind speed',
  short: 'Wind',
  unit: 'km/h',
  color: '#83cfa9',
  decimals: 1
}];
export const STATION_SEEDS = [['ANT-01', 'Çıralı Ridge', 'Antalya', 36.41, 30.47], ['ANT-02', 'Köprülü Canyon', 'Antalya', 37.12, 31.18], ['ANT-03', 'Olympos Valley', 'Antalya', 36.4, 30.46], ['ANT-04', 'Manavgat Forest', 'Antalya', 36.88, 31.43], ['ANT-05', 'Kemer North', 'Antalya', 36.63, 30.55], ['MUG-01', 'Marmaris Pine', 'Muğla', 36.84, 28.27], ['MUG-02', 'Fethiye South', 'Muğla', 36.61, 29.12], ['MUG-03', 'Dalaman Grove', 'Muğla', 36.77, 28.8], ['MUG-04', 'Bodrum Hills', 'Muğla', 37.04, 27.43], ['IZM-01', 'Seferihisar West', 'İzmir', 38.2, 26.84], ['IZM-02', 'Karaburun Ridge', 'İzmir', 38.61, 26.52], ['IZM-03', 'Bergama North', 'İzmir', 39.12, 27.18], ['IZM-04', 'Selçuk Forest', 'İzmir', 37.95, 27.36], ['MER-01', 'Silifke Highlands', 'Mersin', 36.38, 33.93], ['MER-02', 'Tarsus Foothills', 'Mersin', 37.02, 34.82], ['MER-03', 'Anamur East', 'Mersin', 36.12, 32.85], ['ADA-01', 'Karaisalı Forest', 'Adana', 37.26, 35.06], ['ISP-01', 'Lake District', 'Isparta', 37.76, 30.55]] as const;
export const SCENARIOS: {
  id: Scenario;
  title: string;
  description: string;
  icon: string;
  impact: string;
}[] = [{
  id: 'normal',
  title: 'Normal conditions',
  description: 'Gradually return readings to their natural baseline.',
  icon: 'leaf',
  impact: 'Recovery'
}, {
  id: 'heatwave',
  title: 'Extreme heatwave',
  description: 'Persistent heat and drying across the selected station.',
  icon: 'sun',
  impact: 'Heat + drought'
}, {
  id: 'rapid',
  title: 'Rapid temperature increase',
  description: 'A sharp, sustained temperature climb.',
  icon: 'trend',
  impact: 'Temperature spike'
}, {
  id: 'smoke',
  title: 'Smoke detection',
  description: 'Airborne particles and combustion gases begin to rise.',
  icon: 'cloud',
  impact: 'Smoke + CO'
}, {
  id: 'wildfire',
  title: 'Wildfire outbreak',
  description: 'Progressive multi-sensor escalation to critical risk.',
  icon: 'flame',
  impact: 'Critical escalation'
}, {
  id: 'wind',
  title: 'Strong wind & low humidity',
  description: 'Dry, gusty conditions raise spread potential.',
  icon: 'wind',
  impact: 'Spread conditions'
}, {
  id: 'malfunction',
  title: 'Sensor malfunction',
  description: 'The selected station reports a fault and goes offline.',
  icon: 'activity',
  impact: 'Device fault'
}, {
  id: 'network',
  title: 'Network connectivity loss',
  description: 'Temporary connectivity loss across the selected region.',
  icon: 'wifi',
  impact: 'Regional outage'
}];
export const severity = (score: number, online = true): Severity => !online ? 'offline' : score >= 80 ? 'critical' : score >= 60 ? 'high' : score >= 30 ? 'moderate' : 'low';
export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export function scoreRisk(r: Reading, previous?: Reading): {
  score: number;
  factors: string[];
} {
  const temp = clamp((r.temperature - 27) * 2.1, 0, 34);
  const dry = clamp((48 - r.humidity) * 0.55, 0, 20);
  const smoke = clamp((r.smoke - 12) * 0.35, 0, 30);
  const co = clamp((r.co - 1.5) * 1.15, 0, 14);
  const co2 = clamp((r.co2 - 440) * 0.032, 0, 9);
  const oxygen = clamp((20.8 - r.oxygen) * 5, 0, 6);
  const wind = clamp((r.wind - 15) * 0.4, 0, 9);
  const trend = previous ? clamp((r.temperature - previous.temperature) * 2 + (r.smoke - previous.smoke) * 0.12, 0, 8) : 0;
  const score = Math.round(clamp(8 + temp + dry + smoke + co + co2 + oxygen + wind + trend, 0, 100));
  const factors: string[] = [];
  if (r.temperature >= 34) factors.push('elevated temperature');
  if (r.humidity <= 30) factors.push('low humidity');
  if (r.smoke >= 30) factors.push('rising smoke particles');
  if (r.co >= 5) factors.push('elevated carbon monoxide');
  if (r.co2 >= 650) factors.push('increased carbon dioxide');
  if (r.wind >= 25) factors.push('strong wind');
  if (previous && r.temperature - previous.temperature >= 1) factors.push('rapid warming');
  return {
    score,
    factors: factors.length ? factors : ['stable environmental readings']
  };
}
