import { Fragment, useEffect, useState } from 'react';
import { Circle, CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { Layers, Map as MapIcon, Navigation } from 'lucide-react';
import type { Station } from './model';
import { severity } from './model';
import 'leaflet/dist/leaflet.css';
const colors = {
  low: '#70ce91',
  moderate: '#e5c863',
  high: '#ed9860',
  critical: '#ee6e64',
  offline: '#858e90'
};
function Recenter({
  station
}: {
  station?: Station;
}) {
  const map = useMap();
  const id = station?.id,
    lat = station?.lat,
    lng = station?.lng;
  useEffect(() => {
    if (id && lat !== undefined && lng !== undefined) map.flyTo([lat, lng], Math.max(map.getZoom(), 8), {
      duration: .9
    });
  }, [id, lat, lng, map]);
  return null;
}
function FallbackMap({
  stations,
  selectedId,
  onSelect,
  overlay
}: {
  stations: Station[];
  selectedId: string;
  onSelect: (id: string) => void;
  overlay: boolean;
}) {
  const x = (lng: number) => (lng - 25.5) / (36.6 - 25.5) * 100;
  const y = (lat: number) => (41.2 - lat) / (41.2 - 35.6) * 100;
  return <div className="fallback-map" role="img" aria-label="Offline schematic map of sensor locations in Türkiye">
  <div className="map-grid" /><svg viewBox="0 0 1000 520" preserveAspectRatio="none" className="turkey-outline" aria-hidden="true"><path d="M39 208 L80 174 130 174 162 146 236 159 263 135 332 153 371 126 422 146 455 118 512 142 564 126 601 157 648 131 694 163 756 160 787 189 846 198 881 248 954 246 934 310 891 319 866 353 808 344 754 373 701 353 665 385 603 367 564 397 508 378 465 397 419 375 373 404 311 382 263 395 222 362 171 377 140 348 93 354 66 311 34 292Z" fill="rgba(43,77,62,.42)" stroke="rgba(112,170,128,.45)" strokeWidth="2" /><path d="M124 332 Q300 275 435 340 T770 318" fill="none" stroke="rgba(148,184,137,.14)" strokeWidth="22" /><path d="M210 194 Q320 260 490 210 T852 235" fill="none" stroke="rgba(148,184,137,.10)" strokeWidth="12" /></svg>
  <div className="map-label map-label-izmir">İZMİR</div><div className="map-label map-label-mugla">MUĞLA</div><div className="map-label map-label-antalya">ANTALYA</div><div className="map-label map-label-mersin">MERSİN</div>
  {stations.map(s => <button key={s.id} style={{
      left: `${x(s.lng)}%`,
      top: `${y(s.lat)}%`,
      background: colors[severity(s.risk, s.online)]
    }} className={`fallback-marker ${s.id === selectedId ? 'selected' : ''} ${s.risk >= 80 && s.online ? 'critical-pulse' : ''}`} onClick={() => onSelect(s.id)} aria-label={`${s.id}, ${s.name}, risk ${s.risk}`} title={`${s.id} · ${s.name} · ${s.risk}/100`}>{overlay && s.risk >= 60 && <span className="fallback-risk-ring" />}</button>)}
  <span className="offline-map-tag"><MapIcon size={13} /> Offline schematic map</span>
</div>;
}
export function MapView({
  stations,
  selectedId,
  onSelect,
  overlay,
  compact = false
}: {
  stations: Station[];
  selectedId: string;
  onSelect: (id: string) => void;
  overlay: boolean;
  compact?: boolean;
}) {
  const [fallback, setFallback] = useState(false);
  const [tilesLoaded, setTilesLoaded] = useState(false);
  const [, setTileErrors] = useState(0);
  const selected = stations.find(s => s.id === selectedId);
  useEffect(() => {
    if (fallback || tilesLoaded) return;
    const timer = window.setTimeout(() => setFallback(true), 6000);
    return () => window.clearTimeout(timer);
  }, [fallback, tilesLoaded]);
  return <div className={`map-shell ${compact ? 'compact' : ''}`}>
  <div className="map-toolbar"><span className="map-live"><span /> SENSOR NETWORK</span><button onClick={() => {
        setFallback(v => !v);
        setTileErrors(0);
      }} aria-label={fallback ? 'Switch to street map' : 'Switch to offline map'} title={fallback ? 'Street map' : 'Offline map'}><Layers size={16} />{fallback ? 'Schematic' : 'Map tiles'}</button></div>
  {fallback ? <FallbackMap stations={stations} selectedId={selectedId} onSelect={onSelect} overlay={overlay} /> : <MapContainer center={[37.35, 30.75]} zoom={compact ? 6 : 7} minZoom={5} maxZoom={12} zoomControl={!compact} scrollWheelZoom={!compact} className="leaflet-map">
    <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" attribution='&copy; OpenStreetMap &copy; CARTO' eventHandlers={{
        tileload: () => setTilesLoaded(true),
        tileerror: () => setTileErrors(n => {
          if (n >= 3) setFallback(true);
          return n + 1;
        })
      }} />
    <Recenter station={compact ? undefined : selected} />
    {stations.map(s => {
        const color = colors[severity(s.risk, s.online)];
        return <Fragment key={s.id}>
      {overlay && s.online && s.risk >= 60 && <Circle center={[s.lat, s.lng]} radius={s.risk >= 80 ? 16000 : 10000} pathOptions={{
            color,
            fillColor: color,
            fillOpacity: .09,
            weight: 1,
            opacity: .5
          }} />}
      <CircleMarker center={[s.lat, s.lng]} radius={s.id === selectedId ? 11 : s.risk >= 80 ? 9 : 7} pathOptions={{
            color: '#0a1613',
            weight: 3,
            fillColor: color,
            fillOpacity: 1,
            className: s.risk >= 80 && s.online ? 'critical-leaflet-marker' : ''
          }} eventHandlers={{
            click: () => onSelect(s.id)
          }}><Tooltip direction="top" offset={[0, -9]}><strong>{s.id}</strong> · {s.name}<br />Risk {s.risk}/100 · {s.online ? 'Online' : 'Offline'}</Tooltip></CircleMarker>
    </Fragment>;
      })}
  </MapContainer>}
  {!fallback && !tilesLoaded && <div className="map-loading" role="status"><span className="map-spinner" /> Loading map tiles…</div>}
  {!compact && <div className="map-bottom"><span><Navigation size={13} /> 37.35° N, 30.75° E</span><span>{stations.length} stations plotted</span></div>}
  <div className="map-legend">{(['low', 'moderate', 'high', 'critical', 'offline'] as const).map(k => <span key={k}><i style={{
          background: colors[k]
        }} />{k === 'moderate' ? 'Elevated' : k[0].toUpperCase() + k.slice(1)}</span>)}</div>
</div>;
}
