import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Zap } from 'lucide-react';
import {
  CellImpactAggregated,
  CellOverlapSummary,
  CellRecord,
  LoadDistributionVector,
  MitigatingTower,
  SurgeTower,
} from '../types/api';

interface BangaloreGeoMapProps {
  cells: CellRecord[];
  surgeTower: SurgeTower | null;
  mitigatingTowers: MitigatingTower[];
  loadVectors: LoadDistributionVector[];
  venueLocation?: { lat: number; lon: number; name: string } | null;
  cellImpacts?: CellImpactAggregated[];
  cellOverlaps?: CellOverlapSummary[];
  selectedCellId: string | null;
  onSelectCell: (cellId: string) => void;
  className?: string;
}

export const BangaloreGeoMap: React.FC<BangaloreGeoMapProps> = ({
  cells,
  surgeTower,
  mitigatingTowers,
  loadVectors,
  venueLocation,
  cellImpacts = [],
  cellOverlaps = [],
  selectedCellId,
  onSelectCell,
  className = '',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const vectorsLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [filterMode, setFilterMode] = useState<'ALL' | 'SURGE_ONLY' | 'CBD' | 'WHITEFIELD' | 'ECITY'>('ALL');
  const [mapStyle, setMapStyle] = useState<'GOOGLE_DARK' | 'GOOGLE_ROADMAP' | 'GOOGLE_SATELLITE'>('GOOGLE_ROADMAP');

  // Initialize Leaflet map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Center on Bengaluru NOC coordinates
    const map = L.map(mapContainerRef.current, {
      center: [12.9716, 77.5946],
      zoom: 12,
      minZoom: 10,
      maxZoom: 20,
      zoomControl: false,
    });

    // Google Maps tile layer (worldwide direct Google raster CDN, no API key required)
    const tileLayer = L.tileLayer('https://{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      subdomains: ['mt0', 'mt1', 'mt2', 'mt3'],
      maxZoom: 20,
      attribution: '&copy; Google Maps',
    }).addTo(map);

    tileLayerRef.current = tileLayer;

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    markersLayerRef.current = L.layerGroup().addTo(map);
    vectorsLayerRef.current = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Tile Layer when mapStyle changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !tileLayerRef.current) return;

    const lyrs = mapStyle === 'GOOGLE_SATELLITE' ? 'y' : 'm';
    const newUrl = `https://{s}.google.com/vt/lyrs=${lyrs}&x={x}&y={y}&z={z}`;
    tileLayerRef.current.setUrl(newUrl);
  }, [mapStyle]);

  // Update markers, vectors, and overlays when state changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    const vectorsLayer = vectorsLayerRef.current;

    if (!map || !markersLayer || !vectorsLayer) return;

    markersLayer.clearLayers();
    vectorsLayer.clearLayers();

    const mitigatingIds = new Set(mitigatingTowers.map((m) => m.cell_id));
    const mitigatingMap = new Map(mitigatingTowers.map((m) => [m.cell_id, m]));
    const impactMap = new Map(cellImpacts.map((i) => [i.cell_id, i]));
    const overlapMap = new Map(cellOverlaps.map((o) => [o.cell_id, o]));

    // 1. Plot Venue Marker & Influence Footprint (if available)
    if (venueLocation && venueLocation.lat && venueLocation.lon) {
      L.circle([venueLocation.lat, venueLocation.lon], {
        radius: 3000,
        color: '#D97706',
        weight: 1.5,
        dashArray: '4, 6',
        fillColor: '#F59E0B',
        fillOpacity: 0.08,
      }).addTo(markersLayer);

      const venueIcon = L.divIcon({
        className: 'custom-venue-icon',
        html: `
          <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
            <div style="background: #F59E0B; border: 2px solid #FFFFFF; width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(217, 119, 6, 0.45);">
              <span style="width: 6px; height: 6px; border-radius: 50%; background: #FFFFFF; display: block;"></span>
            </div>
            <div style="background: #FFFFFF; border: 1px solid #FCD34D; padding: 2px 7px; border-radius: 999px; font-size: 10px; font-family: Inter, system-ui, sans-serif; font-weight: 600; color: #92400E; margin-top: 3px; white-space: nowrap; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12);">
              Venue: ${venueLocation.name.substring(0, 22)}
            </div>
          </div>
        `,
        iconSize: [140, 40],
        iconAnchor: [70, 10],
      });

      L.marker([venueLocation.lat, venueLocation.lon], { icon: venueIcon })
        .bindPopup(`
          <div style="font-family: Inter, system-ui, sans-serif; font-size: 12px; min-width: 190px;">
            <div style="color: #B45309; font-weight: 600; font-size: 11px; margin-bottom: 4px;">Event Epicenter Venue</div>
            <div style="color: #0F172A; font-weight: 600;">${venueLocation.name}</div>
            <div style="color: #64748B; font-size: 11px; margin-top: 4px; font-family: JetBrains Mono, monospace;">${venueLocation.lat.toFixed(4)}°N, ${venueLocation.lon.toFixed(4)}°E</div>
            <div style="color: #B45309; font-size: 11px; margin-top: 2px;">Influence radius: 3.0 km</div>
          </div>
        `)
        .addTo(markersLayer);
    }

    // 2. Filter cells according to selected filter
    const visibleCells = cells.filter((c) => {
      if (filterMode === 'SURGE_ONLY') {
        return c.cell_id === surgeTower?.cell_id || mitigatingIds.has(c.cell_id);
      }
      if (filterMode === 'CBD') return c.region === 'Central Business District';
      if (filterMode === 'WHITEFIELD') return c.region === 'Whitefield';
      if (filterMode === 'ECITY') return c.region === 'Electronic City';
      return true;
    });

    // 3. Plot Cell Towers
    visibleCells.forEach((c) => {
      const lat = c.lat ?? c.latitude ?? 12.9716;
      const lon = c.lon ?? c.longitude ?? 77.5946;
      const isSurge = surgeTower && c.cell_id === surgeTower.cell_id;
      const isMitigating = mitigatingIds.has(c.cell_id);
      const isSelected = selectedCellId === c.cell_id;
      const mitData = mitigatingMap.get(c.cell_id);

      let markerHtml = '';

      if (isSurge) {
        markerHtml = `
          <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
            <div class="radar-ring"></div>
            <div style="background: #DC2626; border: 2px solid #FFFFFF; width: 22px; height: 22px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 10px rgba(220, 38, 38, 0.5); z-index: 10;">
              <span style="font-size: 11px; font-weight: 700; color: #FFFFFF;">!</span>
            </div>
            <div style="background: #FFFFFF; border: 1px solid #FCA5A5; padding: 2px 7px; border-radius: 6px; font-size: 10px; font-family: JetBrains Mono, monospace; font-weight: 600; color: #B91C1C; margin-top: 4px; white-space: nowrap; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.14);">
              ${c.cell_id} · ${surgeTower.overload_pct}%
            </div>
          </div>
        `;
      } else if (isMitigating && mitData) {
        markerHtml = `
          <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
            <div style="background: #2563EB; border: 2px solid #FFFFFF; width: 18px; height: 18px; border-radius: 50%; display: flex; align-items: center; justify-content: center; box-shadow: 0 2px 8px rgba(37, 99, 235, 0.45); z-index: 10;">
              <span style="width: 5px; height: 5px; border-radius: 50%; background: #FFFFFF; display: block;"></span>
            </div>
            <div style="background: #FFFFFF; border: 1px solid #93C5FD; padding: 2px 6px; border-radius: 6px; font-size: 10px; font-family: JetBrains Mono, monospace; font-weight: 600; color: #1D4ED8; margin-top: 3px; white-space: nowrap; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12);">
              ${c.cell_id} (+${mitData.offload_allocated_mbps}M)
            </div>
          </div>
        `;
      } else if (impactMap.has(c.cell_id) && (impactMap.get(c.cell_id)?.combined_demand_delta_mbps ?? 0) > 0) {
        const imp = impactMap.get(c.cell_id)!;
        const ov = overlapMap.get(c.cell_id);
        const isCrit = imp.congestion_risk_band === 'CRITICAL';
        const isHi = imp.congestion_risk_band === 'HIGH';
        const color = isCrit ? '#DC2626' : isHi ? '#D97706' : '#2563EB';
        const textColor = isCrit ? '#B91C1C' : isHi ? '#B45309' : '#1D4ED8';
        const borderColor = isSelected ? '#0F172A' : '#FFFFFF';
        markerHtml = `
          <div style="position: relative; display: flex; flex-direction: column; align-items: center; cursor: pointer;">
            <div style="background: ${color}; border: 2px solid ${borderColor}; width: 14px; height: 14px; border-radius: 50%; box-shadow: 0 1px 4px rgba(15, 23, 42, 0.25); z-index: 5;"></div>
            <div style="background: #FFFFFF; border: 1px solid ${color}; padding: 1px 5px; border-radius: 5px; font-size: 9px; font-family: JetBrains Mono, monospace; font-weight: 600; color: ${textColor}; margin-top: 2px; white-space: nowrap; box-shadow: 0 1px 4px rgba(15, 23, 42, 0.12);">
              ${c.cell_id} +${imp.combined_demand_delta_mbps.toFixed(0)}M${ov ? ` [${ov.overlapping_event_count}E]` : ''}
            </div>
          </div>
        `;
      } else {
        const color = c.initial_state === 'STANDBY' ? '#7C3AED' : c.is_emergency ? '#D97706' : '#10B981';
        const borderColor = isSelected ? '#0F172A' : '#FFFFFF';
        const size = isSelected ? 15 : 11;
        markerHtml = `
          <div style="width: ${size}px; height: ${size}px; border-radius: 50%; background: ${color}; border: 2px solid ${borderColor}; box-shadow: 0 1px 3px rgba(15, 23, 42, 0.3); cursor: pointer;"></div>
        `;
      }

      const icon = L.divIcon({
        className: 'custom-tower-marker',
        html: markerHtml,
        iconSize: isSurge
          ? [140, 50]
          : isMitigating
          ? [130, 45]
          : impactMap.has(c.cell_id) && (impactMap.get(c.cell_id)?.combined_demand_delta_mbps ?? 0) > 0
          ? [100, 35]
          : [16, 16],
        iconAnchor: isSurge
          ? [70, 11]
          : isMitigating
          ? [65, 9]
          : impactMap.has(c.cell_id) && (impactMap.get(c.cell_id)?.combined_demand_delta_mbps ?? 0) > 0
          ? [50, 7]
          : [8, 8],
      });

      const marker = L.marker([lat, lon], { icon }).addTo(markersLayer);

      const headerLabel = isSurge
        ? 'Surge Epicenter Tower'
        : isMitigating
        ? 'Mitigating Donor Tower'
        : 'Cell Tower';
      const headerColor = isSurge ? '#DC2626' : isMitigating ? '#2563EB' : '#059669';

      let popupContent = `
        <div style="font-family: Inter, system-ui, sans-serif; font-size: 12px; line-height: 1.5; min-width: 210px;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; border-bottom: 1px solid #E2E8F0; padding-bottom: 6px; margin-bottom: 6px;">
            <span style="font-weight: 600; color: ${headerColor}; font-size: 11px;">${headerLabel}</span>
            <span style="color: #475569; font-size: 11px; font-family: JetBrains Mono, monospace; font-weight: 600;">${c.cell_id}</span>
          </div>
          <div style="display: grid; grid-template-columns: auto 1fr; gap: 2px 10px; font-size: 11px;">
            <span style="color: #64748B;">Region</span><span style="color: #0F172A; font-weight: 500; text-align: right;">${c.region}</span>
            <span style="color: #64748B;">State</span><span style="color: ${c.current_state === 'STANDBY' ? '#7C3AED' : '#059669'}; font-weight: 600; text-align: right;">${c.current_state || c.initial_state}</span>
            <span style="color: #64748B;">Capacity</span><span style="color: #0F172A; font-family: JetBrains Mono, monospace; text-align: right;">${c.capacity_mbps.toFixed(0)} Mbps</span>
            <span style="color: #64748B;">Base load</span><span style="color: #0F172A; font-family: JetBrains Mono, monospace; text-align: right;">${(c.base_load_mbps ?? 0).toFixed(0)} Mbps</span>
          </div>
      `;

      if (isSurge && surgeTower) {
        popupContent += `
          <div style="margin-top: 8px; padding-top: 6px; border-top: 1px solid #FEE2E2; font-size: 11px; display: grid; grid-template-columns: auto 1fr; gap: 2px 10px;">
            <span style="color: #64748B;">Surge uplift</span><span style="color: #B91C1C; font-weight: 600; font-family: JetBrains Mono, monospace; text-align: right;">+${surgeTower.surge_uplift_mbps} Mbps</span>
            <span style="color: #64748B;">Total demand</span><span style="color: #0F172A; font-family: JetBrains Mono, monospace; text-align: right;">${surgeTower.total_demand_mbps} Mbps</span>
            <span style="color: #64748B;">Utilization</span><span style="color: #DC2626; font-weight: 700; font-family: JetBrains Mono, monospace; text-align: right;">${surgeTower.overload_pct}%</span>
            <span style="color: #64748B;">Required offload</span><span style="color: #0F172A; font-weight: 600; font-family: JetBrains Mono, monospace; text-align: right;">${surgeTower.deficit_mbps} Mbps</span>
          </div>
        `;
      } else if (isMitigating && mitData) {
        popupContent += `
          <div style="margin-top: 8px; padding-top: 6px; border-top: 1px solid #DBEAFE; font-size: 11px; display: grid; grid-template-columns: auto 1fr; gap: 2px 10px;">
            <span style="color: #64748B;">Distance</span><span style="color: #0F172A; font-family: JetBrains Mono, monospace; text-align: right;">${mitData.distance_km} km</span>
            <span style="color: #64748B;">Headroom before</span><span style="color: #0F172A; font-family: JetBrains Mono, monospace; text-align: right;">${mitData.headroom_before_mbps} Mbps</span>
            <span style="color: #64748B;">Offload absorbed</span><span style="color: #2563EB; font-weight: 600; font-family: JetBrains Mono, monospace; text-align: right;">+${mitData.offload_allocated_mbps} Mbps</span>
            <span style="color: #64748B;">Post-mitigation</span><span style="color: #059669; font-weight: 600; font-family: JetBrains Mono, monospace; text-align: right;">${mitData.util_after_pct}%</span>
          </div>
        `;
      }

      popupContent += `
        <div style="margin-top: 8px; color: #94A3B8; font-size: 10px;">Click tower to inspect telemetry</div>
      </div>`;

      marker.bindPopup(popupContent);
      marker.on('click', () => {
        onSelectCell(c.cell_id);
      });
    });

    // 4. Draw Dynamic Load-Splitting Vectors from Surge Tower to Mitigating Donors
    if (surgeTower) {
      loadVectors.forEach((vec) => {
        const polyline = L.polyline([vec.from_coords, vec.to_coords], {
          color: '#2563EB',
          weight: 2.5,
          opacity: 0.85,
          dashArray: '6, 8',
        }).addTo(vectorsLayer);

        polyline.bindTooltip(
          `<div style="font-family: JetBrains Mono, monospace; font-size: 10px; font-weight: 600; color: #1D4ED8; background: #FFFFFF; padding: 2px 6px; border-radius: 5px; border: 1px solid #93C5FD; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.1);">${vec.label}</div>`,
          { permanent: true, direction: 'center', className: 'vector-tooltip' }
        );
      });
    }
  }, [cells, surgeTower, mitigatingTowers, loadVectors, venueLocation, cellImpacts, cellOverlaps, filterMode, selectedCellId, onSelectCell]);

  // Center map only when the active surge epicenter changes
  useEffect(() => {
    if (mapInstanceRef.current && surgeTower) {
      mapInstanceRef.current.setView([surgeTower.lat, surgeTower.lon], 13, { animate: true });
    }
  }, [surgeTower?.cell_id]);

  const handleResetView = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([12.9716, 77.5946], 12, { animate: true });
    }
  };

  const handleFocusSurge = () => {
    if (mapInstanceRef.current && surgeTower) {
      mapInstanceRef.current.setView([surgeTower.lat, surgeTower.lon], 14, { animate: true });
    }
  };

  return (
    <div className={`relative bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden flex flex-col ${className}`}>
      {/* Top Map Action Strip */}
      <div className="px-4 py-3 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-2.5">
          <h3 className="text-sm font-semibold text-slate-900">
            Bengaluru Cell Topology
          </h3>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            100 towers
          </span>
        </div>

        {/* Filters and Controls */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {/* Map Style Segmented Control */}
          <div className="inline-flex bg-slate-100 rounded-lg p-0.5 border border-slate-200/80">
            <button
              onClick={() => setMapStyle('GOOGLE_ROADMAP')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                mapStyle === 'GOOGLE_ROADMAP'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Map
            </button>
            <button
              onClick={() => setMapStyle('GOOGLE_DARK')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                mapStyle === 'GOOGLE_DARK'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dark
            </button>
            <button
              onClick={() => setMapStyle('GOOGLE_SATELLITE')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                mapStyle === 'GOOGLE_SATELLITE'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Satellite
            </button>
          </div>

          {/* Tower Filter Pills */}
          <div className="inline-flex bg-slate-100 rounded-lg p-0.5 border border-slate-200/80">
            <button
              onClick={() => setFilterMode('ALL')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                filterMode === 'ALL'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterMode('SURGE_ONLY')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                filterMode === 'SURGE_ONLY'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Surge & Donors
            </button>
            <button
              onClick={() => setFilterMode('CBD')}
              className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                filterMode === 'CBD'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              CBD
            </button>
          </div>

          {surgeTower && (
            <button
              onClick={handleFocusSurge}
              className="px-2.5 py-1.5 rounded-lg text-xs bg-white hover:bg-red-50 border border-red-200 text-red-600 font-medium transition-colors flex items-center gap-1"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Focus Epicenter</span>
            </button>
          )}

          <button
            onClick={handleResetView}
            className="p-1.5 rounded-lg bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-slate-200 transition-colors"
            title="Reset to City Overview"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Leaflet Map Canvas */}
      <div
        ref={mapContainerRef}
        className={`w-full flex-1 min-h-[460px] bg-slate-100 ${
          mapStyle === 'GOOGLE_DARK'
            ? 'gmaps-dark-tiles'
            : mapStyle === 'GOOGLE_SATELLITE'
            ? 'gmaps-satellite-tiles'
            : ''
        }`}
      />

      {/* Bottom Map Legend Bar */}
      <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 z-10">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
            <span>Surge epicenter</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" />
            <span>Mitigating donor</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-blue-600 inline-block" />
            <span>Load-splitting vector</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            <span>Active sector</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-violet-600 inline-block" />
            <span>Standby booster</span>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-500 tabular-nums">
          12.9716° N, 77.5946° E · Bengaluru
        </div>
      </div>
    </div>
  );
};
