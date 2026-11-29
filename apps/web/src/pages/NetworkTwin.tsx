import React, { useEffect, useRef, useState } from 'react';
import cytoscape from 'cytoscape';
import {
  Activity,
  AlertOctagon,
  Clock,
  Compass,
  Layers,
  Maximize2,
  Pause,
  Play,
  RefreshCw,
  SkipForward,
  X,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { BangaloreGeoMap } from '../components/BangaloreGeoMap';
import { api } from '../services/api';
import {
  CellForecastDetailResponse,
  CellImpactAggregated,
  CellOverlapSummary,
  CellRecord,
  CellTelemetryRecord,
  GraphResponse,
  ImpactRecalculateResponse,
  LoadDistributionVector,
  MitigatingTower,
  SimulationStateResponse,
  SurgeTower,
} from '../types/api';

interface NetworkTwinProps {
  cells: CellRecord[];
  graphData: GraphResponse | null;
  simState: SimulationStateResponse | null;
  selectedCellId: string | null;
  onSelectCell: (cellId: string) => void;
  onRefreshSimulation: () => void;
}

export const NetworkTwin: React.FC<NetworkTwinProps> = ({
  cells,
  graphData,
  simState,
  selectedCellId,
  onSelectCell,
  onRefreshSimulation,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const cyRef = useRef<cytoscape.Core | null>(null);

  const [_regionFilter] = useState<string>('ALL');
  const [isPlaying, setIsPlaying] = useState<boolean>(simState?.status === 'RUNNING');
  const [isStepping, setIsStepping] = useState<boolean>(false);
  const [faultCellId, setFaultCellId] = useState<string>(selectedCellId || 'CELL-BLR-018');
  const [faultType, setFaultType] = useState<'CELL_FAILURE' | 'BACKHAUL_CONGESTION'>('CELL_FAILURE');
  const [showFaultModal, setShowFaultModal] = useState<boolean>(false);
  const [twinNotice, setTwinNotice] = useState<string | null>(null);
  const [viewFormat, setViewFormat] = useState<'GEOMAP' | 'CYTOSCAPE'>('GEOMAP');
  const [surgeTower, setSurgeTower] = useState<SurgeTower | null>(null);
  const [mitigatingTowers, setMitigatingTowers] = useState<MitigatingTower[]>([]);
  const [loadVectors, setLoadVectors] = useState<LoadDistributionVector[]>([]);

  // Phase 5: Geospatial Impact Assessment state
  const [cellImpacts, setCellImpacts] = useState<CellImpactAggregated[]>([]);
  const [cellOverlaps, setCellOverlaps] = useState<CellOverlapSummary[]>([]);
  const [selectedCellImpact, setSelectedCellImpact] = useState<CellImpactAggregated | null>(null);
  const [isRecalculating, setIsRecalculating] = useState<boolean>(false);
  const [recalcSummary, setRecalcSummary] = useState<ImpactRecalculateResponse | null>(null);

  // Phase 6: Multi-Horizon Forecasting state
  const [cellForecasts, setCellForecasts] = useState<CellForecastDetailResponse | null>(null);

  const loadImpactData = () => {
    api.getCellImpacts().then(setCellImpacts).catch(() => {});
    api.getImpactOverlaps().then(setCellOverlaps).catch(() => {});
  };

  useEffect(() => {
    loadImpactData();
  }, []);

  useEffect(() => {
    if (selectedCellId) {
      api.getCellImpactDetail(selectedCellId).then(setSelectedCellImpact).catch(() => setSelectedCellImpact(null));
      api.getCellForecasts(selectedCellId, simState?.simulation_id).then(setCellForecasts).catch(() => setCellForecasts(null));
    } else {
      setSelectedCellImpact(null);
      setCellForecasts(null);
    }
  }, [selectedCellId, simState?.simulation_id]);

  const handleRecalculateImpacts = async () => {
    setIsRecalculating(true);
    try {
      const res = await api.recalculateImpacts();
      setRecalcSummary(res);
      loadImpactData();
      if (selectedCellId) {
        api.getCellImpactDetail(selectedCellId).then(setSelectedCellImpact).catch(() => {});
      }
    } catch (err) {
      console.error('Impact recalculation failed:', err);
    } finally {
      setIsRecalculating(false);
    }
  };

  useEffect(() => {
    api
      .realtimeScan('Bengaluru', false, simState?.simulation_id)
      .then((res) => {
        if (res.surge_tower) {
          setSurgeTower(res.surge_tower);
          setMitigatingTowers(res.mitigating_towers);
          setLoadVectors(res.load_distribution);
        }
      })
      .catch(() => {});
  }, [simState?.simulation_id]);

  const safeCells = Array.isArray(cells) ? cells : [];
  const selectedCell = safeCells.find((c) => c.cell_id === selectedCellId);
  const safeTelemetry = Array.isArray(simState?.telemetry) ? simState.telemetry : [];
  const selectedTelemetry = safeTelemetry.find((t) => t.cell_id === selectedCellId);

  useEffect(() => {
    setIsPlaying(simState?.status === 'RUNNING');
  }, [simState?.status]);

  // Initialize Cytoscape when Cytoscape view is active
  useEffect(() => {
    if (viewFormat !== 'CYTOSCAPE') return;
    const safeNodes = Array.isArray(graphData?.nodes) ? graphData.nodes : [];
    const safeEdges = Array.isArray(graphData?.edges) ? graphData.edges : [];
    if (!containerRef.current || safeNodes.length === 0) return;

    const elements: cytoscape.ElementDefinition[] = [];

    safeNodes.forEach((n, idx) => {
      const id = n.id || n.cell_id || `CELL-${idx}`;
      const label = n.label || id.replace('CELL-BLR-', '#');
      const col = idx % 10;
      const row = Math.floor(idx / 10);
      elements.push({
        group: 'nodes',
        data: {
          id,
          label,
          region: n.region,
          criticality: n.criticality,
          capacity: n.capacity || n.capacity_mbps || 500,
        },
        position: {
          x: 100 + col * 90 + (row % 2 ? 45 : 0),
          y: 80 + row * 80,
        },
      });
    });

    safeEdges.forEach((e, idx) => {
      const id = e.id || e.edge_id || `EDGE-${idx}`;
      const source = e.source || e.source_cell_id;
      const target = e.target || e.target_cell_id;
      const type = e.type || e.edge_type || 'PRIMARY_NEIGHBOR';
      if (source && target) {
        elements.push({
          group: 'edges',
          data: {
            id,
            source,
            target,
            type,
          },
        });
      }
    });

    const cy = cytoscape({
      container: containerRef.current,
      elements,
      style: [
        {
          selector: 'node',
          style: {
            'background-color': '#10B981',
            label: 'data(label)',
            color: '#FFFFFF',
            'font-family': 'JetBrains Mono, ui-monospace, monospace',
            'font-size': '10px',
            'font-weight': 'bold',
            'text-valign': 'center',
            'text-halign': 'center',
            width: 38,
            height: 38,
            'border-width': 2,
            'border-color': '#FFFFFF',
          },
        },
        {
          selector: 'node.moderate',
          style: {
            'background-color': '#F59E0B',
            'border-color': '#FFFFFF',
          },
        },
        {
          selector: 'node.critical',
          style: {
            'background-color': '#EF4444',
            'border-color': '#FFFFFF',
          },
        },
        {
          selector: 'node.selected',
          style: {
            'border-color': '#2563EB',
            'border-width': 4,
            width: 44,
            height: 44,
          },
        },
        {
          selector: 'edge',
          style: {
            width: 1.5,
            'line-color': '#CBD5E1',
            'curve-style': 'straight',
            opacity: 0.85,
          },
        },
        {
          selector: 'edge[type = "shared_backhaul"], edge[type = "BACKHAUL_CLUSTER"]',
          style: {
            'line-color': '#3B82F6',
            width: 2,
            'line-style': 'dashed',
          },
        },
        {
          selector: 'edge.highlighted',
          style: {
            'line-color': '#2563EB',
            width: 3,
            opacity: 1,
          },
        },
      ],
      layout: { name: 'preset' },
      minZoom: 0.4,
      maxZoom: 3.0,
      wheelSensitivity: 0.2,
    });

    cy.on('tap', 'node', (evt) => {
      const node = evt.target;
      onSelectCell(node.id());
    });

    cyRef.current = cy;
    cy.fit(undefined, 30);

    return () => {
      cy.destroy();
      cyRef.current = null;
    };
  }, [graphData, viewFormat]);

  // Update Cytoscape styles dynamically as telemetry changes
  useEffect(() => {
    if (viewFormat !== 'CYTOSCAPE' || !cyRef.current || !simState) return;
    const cy = cyRef.current;

    const telList = simState.telemetry || [];
    const telMap = new Map<string, CellTelemetryRecord>(
      telList.map((t) => [t.cell_id, t])
    );

    cy.batch(() => {
      cy.nodes().forEach((n) => {
        const id = n.id();
        const tel = telMap.get(id);
        n.removeClass('moderate critical selected');

        if (tel) {
          if (tel.cell_state === 'FAILED' || tel.utilisation_pct >= 85) {
            n.addClass('critical');
          } else if (tel.utilisation_pct >= 70) {
            n.addClass('moderate');
          }
        }

        if (id === selectedCellId) {
          n.addClass('selected');
        }
      });

      cy.edges().removeClass('highlighted');
      if (selectedCellId) {
        cy.edges(`[source = "${selectedCellId}"], [target = "${selectedCellId}"]`).addClass('highlighted');
      }
    });
  }, [simState, selectedCellId, viewFormat]);

  // Handle Play/Pause
  const handleTogglePlay = async () => {
    if (!simState) return;
    try {
      if (isPlaying) {
        await api.pauseSimulation(simState.simulation_id);
        setIsPlaying(false);
        setTwinNotice('Simulation paused.');
      } else {
        await api.resumeSimulation(simState.simulation_id);
        setIsPlaying(true);
        setTwinNotice('Simulation running.');
      }
      onRefreshSimulation();
    } catch (err: any) {
      setTwinNotice(`Simulation control error: ${err.message}`);
    }
  };

  // Handle Step (+5m tick)
  const handleStep = async () => {
    if (!simState || isStepping) return;
    setIsStepping(true);
    try {
      await api.stepSimulation(simState.simulation_id, 1);
      onRefreshSimulation();
    } catch (err: any) {
      setTwinNotice(`Step failed: ${err.message}`);
    } finally {
      setIsStepping(false);
    }
  };

  // Handle Fault Injection
  const handleInjectFault = async () => {
    if (!simState) return;
    try {
      await api.injectFault(simState.simulation_id, faultCellId.trim(), faultType, 1.0);
      setShowFaultModal(false);
      setTwinNotice(`Injected ${faultType} fault on ${faultCellId.trim()}.`);
      onRefreshSimulation();
    } catch (err: any) {
      setTwinNotice(`Fault injection failed: ${err.message}`);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-7.5rem)] min-h-[620px] gap-4">
      {/* Top Topology Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-semibold text-slate-900">100-Cell Network Digital Twin</h2>
          <Badge type="SYNTHETIC" />
          <span className="text-xs text-slate-400">·</span>
          <span className="text-xs text-slate-500 font-mono tabular-nums">
            Avg degree: {graphData?.average_degree || 5.2} neighbors/cell
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Format Selector */}
          <div className="inline-flex bg-slate-100 rounded-lg p-0.5 border border-slate-200/80">
            <button
              onClick={() => setViewFormat('GEOMAP')}
              className={`px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 transition-colors ${
                viewFormat === 'GEOMAP'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Bangalore NOC Map</span>
            </button>
            <button
              onClick={() => setViewFormat('CYTOSCAPE')}
              className={`px-3 py-1.5 rounded-md text-xs flex items-center gap-1.5 transition-colors ${
                viewFormat === 'CYTOSCAPE'
                  ? 'bg-white text-slate-900 font-medium shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Topology Graph</span>
            </button>
          </div>

          {viewFormat === 'CYTOSCAPE' && (
            <button
              onClick={() => cyRef.current?.fit(undefined, 30)}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Fit View</span>
            </button>
          )}

          <button
            onClick={handleRecalculateImpacts}
            disabled={isRecalculating}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors disabled:opacity-50"
            title="Recalculate multi-source canonical event impacts across 100-cell network"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-blue-600 ${isRecalculating ? 'animate-spin' : ''}`} />
            <span>{isRecalculating ? 'Recalculating...' : 'Recalc Impacts'}</span>
          </button>

          <button
            onClick={() => {
              if (selectedCellId) setFaultCellId(selectedCellId);
              setShowFaultModal(true);
            }}
            className="px-3 py-1.5 bg-white hover:bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-600 flex items-center gap-1.5 transition-colors"
          >
            <AlertOctagon className="w-3.5 h-3.5" />
            <span>Inject Fault</span>
          </button>
        </div>
      </div>

      {twinNotice && (
        <div className="bg-blue-50/80 border border-blue-200/80 px-4 py-2 rounded-xl flex items-center justify-between text-xs text-blue-900">
          <span>{twinNotice}</span>
          <button
            onClick={() => setTwinNotice(null)}
            className="text-blue-600 hover:text-blue-800 p-0.5 rounded"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {recalcSummary && (
        <div className="bg-blue-50/80 border border-blue-200/80 px-4 py-2 rounded-xl flex items-center justify-between text-xs text-blue-900">
          <span>
            Impact recalculation complete: {recalcSummary.mapped_events_count} events mapped across{' '}
            {recalcSummary.affected_cells_count} cells ({recalcSummary.overlapping_cells_count} overlapping zones). Max surge:{' '}
            <span className="font-mono font-semibold">{recalcSummary.max_cell_demand_delta_mbps} Mbps</span>.
          </span>
          <button
            onClick={() => setRecalcSummary(null)}
            className="text-blue-600 hover:text-blue-800 p-0.5 rounded"
            aria-label="Dismiss summary"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Graph Viewport + Selected Cell Drawer */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-0">
        {/* Viewport: Geo Map or Cytoscape Container */}
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl shadow-card relative overflow-hidden flex flex-col min-h-[420px]">
          {viewFormat === 'GEOMAP' ? (
            <BangaloreGeoMap
              cells={cells}
              surgeTower={surgeTower}
              mitigatingTowers={mitigatingTowers}
              loadVectors={loadVectors}
              cellImpacts={cellImpacts}
              cellOverlaps={cellOverlaps}
              venueLocation={
                surgeTower
                  ? {
                      lat: surgeTower.lat,
                      lon: surgeTower.lon,
                      name: surgeTower.locality || 'Bengaluru Event Venue',
                    }
                  : null
              }
              selectedCellId={selectedCellId}
              onSelectCell={onSelectCell}
              className="h-full border-0 rounded-none shadow-none"
            />
          ) : (
            <div className="relative w-full h-full bg-slate-50">
              <div ref={containerRef} className="w-full h-full" />
              <div className="absolute bottom-3 left-3 bg-white/95 border border-slate-200 shadow-sm px-3 py-1.5 rounded-lg text-xs text-slate-600 pointer-events-none">
                Click any cell node to inspect telemetry, queueing, and neighbors.
              </div>
            </div>
          )}
        </div>

        {/* Selected Cell Detail Drawer */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-card flex flex-col justify-between overflow-y-auto">
          {selectedCell ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-base font-semibold font-mono text-slate-900">{selectedCell.cell_id}</h3>
                  <span className="text-xs text-blue-600">{selectedCell.region} Region</span>
                </div>
                <Badge
                  type={
                    selectedTelemetry?.utilisation_pct && selectedTelemetry.utilisation_pct >= 85
                      ? 'CRITICAL'
                      : selectedTelemetry?.utilisation_pct && selectedTelemetry.utilisation_pct >= 70
                      ? 'HIGH'
                      : 'LOW'
                  }
                />
              </div>

              {/* Operational Metrics */}
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <div>
                  <span className="text-slate-500 text-[11px] block">Capacity</span>
                  <span className="text-slate-900 font-mono font-semibold tabular-nums">
                    {selectedCell.capacity_mbps} Mbps
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Criticality</span>
                  <span className="text-slate-900 font-mono font-semibold">{selectedCell.criticality}</span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Current demand</span>
                  <span className="text-slate-900 font-mono font-semibold tabular-nums">
                    {(selectedTelemetry?.demand_mbps ?? 0).toFixed(1)} Mbps
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Utilization</span>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      selectedTelemetry?.utilisation_pct && selectedTelemetry.utilisation_pct >= 85
                        ? 'text-red-600'
                        : selectedTelemetry?.utilisation_pct && selectedTelemetry.utilisation_pct >= 70
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                    }`}
                  >
                    {(selectedTelemetry?.utilisation_pct ?? 0).toFixed(1)}%
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Served traffic</span>
                  <span className="text-emerald-700 font-mono font-medium tabular-nums">
                    {(selectedTelemetry?.served_mbps ?? 0).toFixed(1)} Mbps
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Queued backlog</span>
                  <span
                    className={`font-mono tabular-nums ${
                      selectedTelemetry?.queued_mbps && selectedTelemetry.queued_mbps > 0
                        ? 'text-amber-600 font-semibold'
                        : 'text-slate-500'
                    }`}
                  >
                    {(selectedTelemetry?.queued_mbps ?? 0).toFixed(1)} Mbps
                  </span>
                </div>
              </div>

              {/* Latency & Quality Breakdown */}
              <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                <div className="flex justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Simulated latency</span>
                  <span className="text-slate-900 font-mono font-semibold tabular-nums">
                    {(selectedTelemetry?.simulated_latency_ms ?? (selectedCell as any)?.base_latency_ms ?? 15.0).toFixed(1)} ms
                  </span>
                </div>
                <div className="flex justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Unserved drop</span>
                  <span className="text-red-600 font-mono font-semibold tabular-nums">
                    {(selectedTelemetry?.unserved_mbps ?? 0).toFixed(1)} Mbps
                  </span>
                </div>
                <div className="flex justify-between px-3.5 py-2.5">
                  <span className="text-slate-500">Operational state</span>
                  <span className="text-blue-600 font-mono font-semibold">
                    {selectedTelemetry?.cell_state || selectedCell?.current_state || selectedCell?.initial_state || 'ACTIVE'}
                  </span>
                </div>
              </div>

              {/* Phase 5: Geospatial Impact Assessment */}
              {selectedCellImpact && selectedCellImpact.contributing_event_count > 0 && (
                <div className="bg-blue-50/40 border border-blue-200/80 p-3.5 rounded-lg space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-blue-200/60">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-blue-600" />
                      <span>Event Impact Assessment</span>
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                        selectedCellImpact.congestion_risk_band === 'CRITICAL'
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : selectedCellImpact.congestion_risk_band === 'HIGH'
                          ? 'bg-amber-50 text-amber-700 border-amber-200'
                          : selectedCellImpact.congestion_risk_band === 'ELEVATED'
                          ? 'bg-yellow-50 text-yellow-700 border-yellow-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {selectedCellImpact.congestion_risk_band} Risk
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Predicted surge</span>
                      <span className="text-blue-700 font-mono font-semibold tabular-nums">
                        +{selectedCellImpact.combined_demand_delta_mbps.toFixed(1)} Mbps
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Projected util</span>
                      <span className="text-slate-900 font-mono font-semibold tabular-nums">
                        {selectedCellImpact.projected_utilisation_pct.toFixed(1)}%
                      </span>
                    </div>
                  </div>

                  {selectedCellImpact.contributing_event_count > 1 && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-800">
                      <span className="font-semibold">Multi-event overlap:</span>{' '}
                      {selectedCellImpact.contributing_event_count} simultaneous events affecting cell. Sub-linear device saturation applied.
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <span className="text-[11px] text-slate-500 block font-medium">
                      Contributing events ({selectedCellImpact.contributing_events.length})
                    </span>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto">
                      {selectedCellImpact.contributing_events.map((ev, idx) => (
                        <div key={idx} className="p-2.5 bg-white border border-slate-200 rounded-lg text-xs space-y-1">
                          <div className="flex justify-between items-start gap-2">
                            <span className="text-slate-900 font-medium truncate max-w-[170px]" title={ev.event_title}>
                              {ev.event_title}
                            </span>
                            <span className="text-blue-600 font-mono font-semibold tabular-nums">
                              +{ev.demand_delta_mbps.toFixed(1)}M
                            </span>
                          </div>
                          <div className="flex justify-between text-slate-500 text-[11px]">
                            <span>
                              {ev.event_category} · {ev.distance_km.toFixed(2)} km
                            </span>
                            <span className="font-mono tabular-nums">Conf {(ev.impact_confidence * 100).toFixed(0)}%</span>
                          </div>
                          {ev.venue_name && (
                            <div className="text-[11px] text-slate-500 truncate">
                              Venue: {ev.venue_name}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Phase 6: Multi-Horizon Forecasts (5m, 15m, 30m, 60m, 120m) */}
              {cellForecasts && cellForecasts.horizons && cellForecasts.horizons.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-lg space-y-2.5">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <span className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-violet-600" />
                      <span>5-Horizon Forecasts</span>
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      {cellForecasts.model_version}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {cellForecasts.horizons.map((h) => (
                      <div
                        key={h.horizon_min}
                        className="p-2.5 bg-white border border-slate-200/80 rounded-lg text-xs space-y-1.5"
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-slate-900 font-mono font-semibold">+{h.horizon_min}m horizon</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                              h.risk_band === 'CRITICAL'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : h.risk_band === 'HIGH'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {h.risk_band}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px]">
                          <div>
                            <span className="text-slate-500 block">Demand</span>
                            <span className="text-slate-900 font-mono font-semibold tabular-nums">
                              {h.traffic_p50.toFixed(1)} Mbps
                            </span>
                            <div className="text-[10px] font-mono text-violet-700 tabular-nums">
                              [{h.traffic_p10.toFixed(0)}–{h.traffic_p90.toFixed(0)}]
                            </div>
                          </div>
                          <div>
                            <span className="text-slate-500 block">M/M/1 Latency</span>
                            <span className="text-slate-900 font-mono font-semibold tabular-nums">
                              {h.latency_p50.toFixed(1)} ms
                            </span>
                            <div className="text-[10px] font-mono text-violet-700 tabular-nums">
                              [{h.latency_p10.toFixed(0)}–{h.latency_p90.toFixed(0)}]
                            </div>
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          Projected util: {h.projected_utilisation_pct.toFixed(1)}%
                        </div>
                      </div>
                    ))}
                  </div>

                  {cellForecasts.forecast_reasoning && (
                    <div className="text-[11px] text-slate-600 p-2 bg-white rounded border border-slate-200">
                      <span className="font-medium text-violet-700">Attribution:</span> {cellForecasts.forecast_reasoning}
                    </div>
                  )}
                </div>
              )}

              {/* Invariant Truth Notice */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 leading-relaxed">
                <span className="font-semibold text-slate-800">Mass balance invariant:</span>{' '}
                <span className="font-mono tabular-nums">
                  demand ({(selectedTelemetry?.demand_mbps ?? 0).toFixed(0)}M) = served ({(selectedTelemetry?.served_mbps ?? 0).toFixed(0)}M) + queued ({(selectedTelemetry?.queued_mbps ?? 0).toFixed(0)}M) + unserved ({(selectedTelemetry?.unserved_mbps ?? 0).toFixed(0)}M)
                </span>
              </div>
            </div>
          ) : (
            <div className="h-full flex items-center justify-center text-xs text-slate-500 text-center py-8">
              Select a cell from the topology view to inspect live metrics.
            </div>
          )}

          <div className="pt-3 mt-4 border-t border-slate-100 text-[11px] font-mono text-slate-500 tabular-nums">
            Coordinates:{' '}
            {selectedCell
              ? `${(selectedCell.latitude ?? selectedCell.lat ?? 12.9716).toFixed(4)}° N, ${(selectedCell.longitude ?? selectedCell.lon ?? 77.5946).toFixed(4)}° E`
              : '—'}
          </div>
        </div>
      </div>

      {/* Bottom 5-Minute Simulation Tick Scrubber Bar */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-card flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            onClick={handleTogglePlay}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border ${
              isPlaying
                ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700 shadow-sm'
            }`}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isPlaying ? 'Pause Simulation' : 'Play Simulation'}</span>
          </button>

          <button
            onClick={handleStep}
            disabled={isStepping || isPlaying}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            <SkipForward className="w-3.5 h-3.5 text-blue-600" />
            <span>Step +5m Tick</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 font-mono tabular-nums">
          <div>
            <span className="text-slate-400 font-sans">State version:</span>{' '}
            <span className="font-semibold text-slate-900">{simState?.state_version || 0}</span>
          </div>
          <span className="text-slate-300">·</span>
          <div>
            <span className="text-slate-400 font-sans">Simulated time:</span>{' '}
            <span className="text-slate-800">
              {simState?.sim_time_utc?.substring(0, 19).replace('T', ' ') || '2026-11-21 12:00:00'} UTC
            </span>
          </div>
        </div>
      </div>

      {/* Fault Injection Modal */}
      {showFaultModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center z-50 p-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 w-full max-w-md space-y-4 shadow-card-md">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <span className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <AlertOctagon className="w-4 h-4 text-red-600" />
                <span>Inject Cellular Fault</span>
              </span>
              <button
                onClick={() => setShowFaultModal(false)}
                className="text-slate-400 hover:text-slate-700 p-1 rounded"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-700 font-medium block mb-1.5">Target Cell ID</label>
                <input
                  type="text"
                  value={faultCellId}
                  onChange={(e) => setFaultCellId(e.target.value)}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>
              <div>
                <label className="text-slate-700 font-medium block mb-1.5">Fault Type</label>
                <select
                  value={faultType}
                  onChange={(e) => setFaultType(e.target.value as 'CELL_FAILURE' | 'BACKHAUL_CONGESTION')}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-900 font-mono focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                >
                  <option value="CELL_FAILURE">CELL_FAILURE (Hard Outage)</option>
                  <option value="BACKHAUL_CONGESTION">BACKHAUL_CONGESTION (High RTT)</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowFaultModal(false)}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleInjectFault}
                className="px-3.5 py-2 bg-red-600 hover:bg-red-700 text-xs font-medium text-white rounded-lg shadow-sm transition-colors"
              >
                Inject Fault
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
