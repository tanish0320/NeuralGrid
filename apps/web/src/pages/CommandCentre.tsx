import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calendar,
  Compass,
  Cpu,
  Layers,
  MapPin,
  RefreshCw,
  TrendingUp,
  Zap,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { BangaloreGeoMap } from '../components/BangaloreGeoMap';
import { LoadSplittingJustificationPanel } from '../components/LoadSplittingJustificationPanel';
import { api } from '../services/api';
import {
  CellRecord,
  CellTelemetryRecord,
  EventRecord,
  LoadDistributionVector,
  MitigatingTower,
  NodeRecord,
  SimulationStateResponse,
  SurgeJustification,
  SurgeTower,
} from '../types/api';

interface CommandCentreProps {
  cells: CellRecord[];
  simState: SimulationStateResponse | null;
  activeEvent: EventRecord | null;
  nodes: NodeRecord[];
  onSelectScreen: (screen: any) => void;
  onSelectCell: (cellId: string) => void;
  onRefreshSimulation?: () => void;
  onRefreshEvents?: () => void;
}

export const CommandCentre: React.FC<CommandCentreProps> = ({
  cells,
  simState,
  activeEvent,
  nodes,
  onSelectScreen,
  onSelectCell,
  onRefreshSimulation,
  onRefreshEvents,
}) => {
  const summary = simState?.summary;
  const telemetry = simState?.telemetry || [];

  const [viewMode, setViewMode] = useState<'MAP' | 'GRID'>('MAP');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [surgeTower, setSurgeTower] = useState<SurgeTower | null>(null);
  const [mitigatingTowers, setMitigatingTowers] = useState<MitigatingTower[]>([]);
  const [loadVectors, setLoadVectors] = useState<LoadDistributionVector[]>([]);
  const [justification, setJustification] = useState<SurgeJustification | null>(null);
  const [, setDiscoveredEvents] = useState<EventRecord[]>([]);

  // Execute real-time scan across live Bengaluru RSS feeds
  const handleRealtimeScan = async () => {
    setIsScanning(true);
    setScanMessage('Scanning live Bengaluru news & RSS feeds for crowd gatherings...');
    try {
      const res = await api.realtimeScan('Bengaluru', true, simState?.simulation_id);
      if (res.surge_tower) {
        setSurgeTower(res.surge_tower);
        setMitigatingTowers(res.mitigating_towers);
        setLoadVectors(res.load_distribution);
        setJustification(res.justification);
        setDiscoveredEvents(res.events);
        setScanMessage(
          `Discovered ${res.events.length} live Bengaluru events. Epicenter identified at ${res.surge_tower.locality} (${res.surge_tower.cell_id}).`
        );
      }
      onRefreshSimulation?.();
      onRefreshEvents?.();
    } catch (err: any) {
      setScanMessage(`Real-time scan notice: ${err.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  // Run lightweight read-only preview on mount once simState is ready
  useEffect(() => {
    if (!surgeTower && simState?.simulation_id) {
      api
        .realtimeScan('Bengaluru', false, simState.simulation_id)
        .then((res) => {
          if (res.surge_tower) {
            setSurgeTower(res.surge_tower);
            setMitigatingTowers(res.mitigating_towers);
            setLoadVectors(res.load_distribution);
            setJustification(res.justification);
            setDiscoveredEvents(res.events);
            setScanMessage(
              `Loaded ${res.events.length} Bengaluru events (${res.discovered_sources_count} scraped sources). Epicenter: ${res.surge_tower.locality} (${res.surge_tower.cell_id}).`
            );
          }
        })
        .catch(() => {});
    }
  }, [simState?.simulation_id]);

  // Group cells at risk
  const telemetryByCell = new Map<string, CellTelemetryRecord>(
    telemetry.map((t) => [t.cell_id, t])
  );

  const riskCells = telemetry
    .filter((t) => t.utilisation_pct >= 70 || t.simulated_latency_ms >= 35 || t.cell_state === 'FAILED')
    .sort((a, b) => b.utilisation_pct - a.utilisation_pct)
    .slice(0, 8);

  const safeNodes = Array.isArray(nodes) ? nodes : [];
  const junaidNode = safeNodes.find((n) => n.node_id === 'NODE-JUNAID');
  const tanishNode = safeNodes.find((n) => n.node_id === 'NODE-TANISH');

  return (
    <div className="space-y-5">
      {/* Page Action & Scan Summary Row */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 shadow-card flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900">
              Bengaluru Event Surge &amp; Cell Overview
            </h2>
            <Badge type="PUBLIC_SOURCE" label="Live RSS Stream" />
          </div>
          <p className="text-xs text-slate-500 mt-0.5 truncate max-w-3xl">
            {scanMessage ||
              'Monitors live Bengaluru news & ticket feeds, geocodes crowd venues, detects tower overload, and prepares load-splitting.'}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0 w-full md:w-auto justify-end">
          {/* Segmented View Mode Toggle */}
          <div className="inline-flex bg-slate-100 rounded-lg p-0.5 border border-slate-200/80">
            <button
              onClick={() => setViewMode('MAP')}
              className={`px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 transition-colors ${
                viewMode === 'MAP'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Map</span>
            </button>
            <button
              onClick={() => setViewMode('GRID')}
              className={`px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 transition-colors ${
                viewMode === 'GRID'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>10×10 Grid</span>
            </button>
          </div>

          {/* Primary Scan Action */}
          <button
            onClick={handleRealtimeScan}
            disabled={isScanning}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Scanning Live...' : 'Run Real-Time Scan'}</span>
          </button>
        </div>
      </div>

      {/* Top Operational KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Network Cells</span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {cells.length || 100}
            </span>
            <span className="text-xs font-medium text-emerald-600">
              {summary?.active_cells || 100} active
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">100% synthetic coverage</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Cells at Risk</span>
            <AlertTriangle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-semibold font-mono tabular-nums text-amber-600">
              {summary?.congested_cells ?? (riskCells.length || 0)}
            </span>
            <span className="text-xs text-slate-500">&gt;70% util</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">15m forecast horizon</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Demand</span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {(summary?.total_demand_mbps || 0).toFixed(0)}
            </span>
            <span className="text-xs text-slate-500">Mbps</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
            Queued: {(summary?.total_queued_mbps || 0).toFixed(0)} Mbps
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Mean Latency</span>
            <Zap className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {(summary?.mean_simulated_latency_ms || 18.5).toFixed(1)}
            </span>
            <span className="text-xs text-slate-500">ms</span>
          </div>
          <div className="mt-1 text-[11px] text-emerald-600 font-medium">SLA target &lt; 45 ms</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Event</span>
            <Calendar className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2">
            <div
              className="text-sm font-semibold text-slate-900 truncate"
              title={activeEvent?.name || 'Palace Grounds Concert'}
            >
              {activeEvent ? activeEvent.name.substring(0, 22) : 'Palace Grounds'}
            </div>
            <div className="text-xs text-blue-600 truncate mt-0.5">
              {activeEvent?.venue_name || 'Palace Grounds'}
            </div>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Status: {activeEvent?.verification_status || 'Seeded'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>TwinNode Status</span>
            <Cpu className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                junaidNode?.is_online ? 'bg-emerald-500' : 'bg-slate-400'
              }`}
            />
            <span className="text-sm font-semibold font-mono text-slate-900">
              {junaidNode?.state || 'STANDBY'}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
            Host CPU: {tanishNode?.latest_host_telemetry?.cpu_pct?.toFixed(0) || 12}%
          </div>
        </div>
      </div>

      {/* Main Geographic Topology or Abstract Grid */}
      {viewMode === 'MAP' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* Left 8-col: Bangalore Leaflet Map */}
            <div className="xl:col-span-8">
              <BangaloreGeoMap
                cells={cells}
                surgeTower={surgeTower}
                mitigatingTowers={mitigatingTowers}
                loadVectors={loadVectors}
                venueLocation={
                  surgeTower
                    ? {
                        lat: surgeTower.lat,
                        lon: surgeTower.lon,
                        name: justification?.locality || 'Bengaluru Event Venue',
                      }
                    : null
                }
                selectedCellId={simState?.telemetry?.[0]?.cell_id || null}
                onSelectCell={onSelectCell}
              />
            </div>

            {/* Right 4-col: Live Event Profile & Top Risk Cells */}
            <div className="xl:col-span-4 space-y-5">
              {/* Active Scraped Event Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-slate-400" />
                    <h3 className="text-sm font-semibold text-slate-900">Real-Time Extracted Event</h3>
                  </div>
                  <Badge type="PUBLIC_SOURCE" label="Scraped Today" />
                </div>

                <div className="mt-3.5 space-y-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {justification?.spike_reason || activeEvent?.name || 'Palace Grounds Jatre & Concert'}
                    </div>
                    <div className="text-xs text-blue-600 mt-0.5">
                      {justification?.locality || 'Palace Grounds (Jayamahal / Sadashivanagar)'}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Est. attendance</span>
                      <span className="text-slate-900 font-semibold font-mono tabular-nums text-sm">
                        ~{(justification?.estimated_attendees || 32000).toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Peak uplift</span>
                      <span className="text-violet-700 font-semibold font-mono tabular-nums text-sm">
                        +{justification?.traffic_breakdown?.surge_uplift_mbps ?? 580} Mbps
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    Scraped from live RSS feeds and geocoded directly to the Bengaluru cell cluster. Triggers automatic load redistribution to neighboring donor towers.
                  </p>

                  <button
                    onClick={() => onSelectScreen('eventsense')}
                    className="w-full py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <span>Inspect Raw Evidence &amp; Articles</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                  </button>
                </div>
              </div>

              {/* Top Risk Cells Panel */}
              <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-500" />
                    <h3 className="text-sm font-semibold text-slate-900">Cells Requiring Action</h3>
                  </div>
                  <span className="text-xs font-mono text-slate-500 tabular-nums">
                    {riskCells.length} flagged
                  </span>
                </div>

                <div className="mt-2 divide-y divide-slate-100 max-h-[210px] overflow-y-auto">
                  {riskCells.length === 0 ? (
                    <div className="text-xs text-slate-500 py-6 text-center">
                      All 100 cells operating within normal thresholds (&lt;70% util).
                    </div>
                  ) : (
                    riskCells.map((rc) => {
                      const bandType = rc.utilisation_pct >= 85 ? 'CRITICAL' : 'HIGH';
                      return (
                        <div
                          key={rc.cell_id}
                          onClick={() => {
                            onSelectCell(rc.cell_id);
                            onSelectScreen('prediction');
                          }}
                          className="flex items-center justify-between py-2.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors text-xs"
                        >
                          <div>
                            <div className="font-mono font-semibold text-slate-900">{rc.cell_id}</div>
                            <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                              Latency: {(rc.simulated_latency_ms ?? 15.0).toFixed(1)} ms
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <span className="text-slate-900 font-mono font-semibold tabular-nums">
                              {(rc.utilisation_pct ?? 50.0).toFixed(0)}%
                            </span>
                            <Badge type={bandType} />
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                <button
                  onClick={() => onSelectScreen('prediction')}
                  className="mt-3 w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Review Mitigation Plan</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Full-Width Load-Splitting Justification Panel */}
          <LoadSplittingJustificationPanel
            surgeTower={surgeTower}
            mitigatingTowers={mitigatingTowers}
            justification={justification}
            onSelectTower={(cid) => {
              onSelectCell(cid);
              onSelectScreen('twin');
            }}
          />
        </div>
      ) : (
        /* Abstract 10x10 Matrix Grid View */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Column: Grid Topology Overview */}
          <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl shadow-card flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-semibold text-slate-900">
                  Bengaluru 100-Cell Network Grid &amp; Event Footprint
                </h3>
                <Badge type="SYNTHETIC" />
              </div>
              <button
                onClick={() => onSelectScreen('twin')}
                className="text-xs font-medium text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1"
              >
                <span>Interactive Topology</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Cell Matrix Visualization */}
            <div className="p-5 flex-1 flex flex-col justify-between bg-slate-50/50 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>Coverage: 100 cells (Urban BLR-Central, North, East, South, West)</span>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-emerald-200 border border-emerald-400 inline-block" />
                    &lt;70%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-200 border border-amber-400 inline-block" />
                    70–85%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-red-200 border border-red-400 inline-block" />
                    &gt;85%
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-white ring-2 ring-blue-500 inline-block" />
                    Event impact
                  </span>
                </div>
              </div>

              {/* 10x10 Cell Grid Representation */}
              <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 p-3 bg-white border border-slate-200 rounded-xl">
                {cells.map((cell) => {
                  const tel = telemetryByCell.get(cell.cell_id);
                  const util =
                    typeof tel?.utilisation_pct === 'number'
                      ? tel.utilisation_pct
                      : cell.capacity_mbps > 800
                      ? 55
                      : 45;
                  const isEventImpacted =
                    (tel?.event_demand_mbps ?? 0) > 0 || cell.cell_id === surgeTower?.cell_id;

                  let cellBg = 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100';
                  if (util >= 85) {
                    cellBg = 'bg-red-50 border-red-300 text-red-800 hover:bg-red-100';
                  } else if (util >= 70) {
                    cellBg = 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100';
                  }

                  if (isEventImpacted) {
                    cellBg += ' ring-2 ring-blue-500';
                  }

                  return (
                    <button
                      key={cell.cell_id}
                      onClick={() => {
                        onSelectCell(cell.cell_id);
                        onSelectScreen('twin');
                      }}
                      className={`h-10 rounded-md flex flex-col items-center justify-center p-1 text-[10px] font-mono border transition-colors ${cellBg}`}
                      title={`${cell.cell_id} (${cell.region})\nCap: ${cell.capacity_mbps} Mbps\nUtil: ${util.toFixed(
                        1
                      )}%\nCrit: ${cell.criticality}`}
                    >
                      <span className="font-semibold text-[9px] truncate max-w-full">
                        {cell.cell_id.replace('CELL-BLR-', '#')}
                      </span>
                      <span className="text-[9px] opacity-80 tabular-nums">{util.toFixed(0)}%</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 bg-white px-3.5 py-2.5 rounded-lg border border-slate-200">
                <div className="flex items-center gap-2">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {activeEvent?.venue_name || justification?.locality || 'Palace Grounds'} epicenter:{' '}
                    <span className="font-mono text-slate-800">
                      {(activeEvent?.latitude ?? surgeTower?.lat ?? 13.0067).toFixed(4)}° N,{' '}
                      {(activeEvent?.longitude ?? surgeTower?.lon ?? 77.5855).toFixed(4)}° E
                    </span>{' '}
                    (3.0 km radius)
                  </span>
                </div>
                <span className="text-blue-600 font-medium font-mono tabular-nums">
                  {telemetry.filter((t) => t.event_demand_mbps > 0 || t.cell_id === surgeTower?.cell_id).length} cluster cells impacted
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Active Event Profile & Risk Queue */}
          <div className="xl:col-span-4 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <h3 className="text-sm font-semibold text-slate-900">Active Public Event</h3>
                </div>
                <Badge type="PUBLIC_SOURCE" label={activeEvent?.verification_status || 'Demo Scenario'} />
              </div>

              <div className="mt-3.5 space-y-3">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {activeEvent?.name || 'Palace Grounds Concert — Demo Scenario'}
                  </div>
                  <div className="text-xs text-blue-600 mt-0.5">
                    {activeEvent?.venue_name || 'Palace Grounds, Bengaluru'}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                  <div>
                    <span className="text-slate-500 block text-[11px]">Attendance</span>
                    <span className="text-slate-900 font-semibold font-mono tabular-nums">
                      {activeEvent?.attendance_high
                        ? `${activeEvent.attendance_high.toLocaleString()} est.`
                        : '25,000 (Scenario)'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[11px]">Demand uplift</span>
                    <span className="text-violet-700 font-semibold font-mono">+1.8x Peak Surge</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Extracted from public news sources and calibrated against known Palace Grounds capacity, triggering demand surge on neighboring cells.
                </p>

                <button
                  onClick={() => onSelectScreen('eventsense')}
                  className="w-full py-2 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>View Event Evidence &amp; Impact</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
                </button>
              </div>
            </div>

            {/* Top Risk Cells Panel */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <h3 className="text-sm font-semibold text-slate-900">Cells Requiring Action</h3>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {riskCells.length} flagged
                </span>
              </div>

              <div className="mt-2 divide-y divide-slate-100 max-h-[220px] overflow-y-auto">
                {riskCells.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center">
                    All 100 cells operating within normal thresholds (&lt;70% util).
                  </div>
                ) : (
                  riskCells.map((rc) => {
                    const bandType = rc.utilisation_pct >= 85 ? 'CRITICAL' : 'HIGH';
                    return (
                      <div
                        key={rc.cell_id}
                        onClick={() => {
                          onSelectCell(rc.cell_id);
                          onSelectScreen('prediction');
                        }}
                        className="flex items-center justify-between py-2.5 px-2 -mx-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors text-xs"
                      >
                        <div>
                          <div className="font-mono font-semibold text-slate-900">{rc.cell_id}</div>
                          <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                            Latency: {(rc.simulated_latency_ms ?? 15.0).toFixed(1)} ms
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-slate-900 font-mono font-semibold tabular-nums">
                            {(rc.utilisation_pct ?? 50.0).toFixed(0)}%
                          </span>
                          <Badge type={bandType} />
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                onClick={() => onSelectScreen('prediction')}
                className="mt-3 w-full py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm flex items-center justify-center gap-1.5 transition-colors"
              >
                <span>Review Mitigation Plan</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
