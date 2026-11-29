import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  Brain,
  ChevronRight,
  MapPin,
  Play,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { api } from '../services/api';
import {
  CellRecord,
  PlanRecord,
  PredictionsResponse,
  RealtimeScanResponse,
  SimulationStateResponse,
} from '../types/api';

interface PredictionOrchestrationProps {
  cells: CellRecord[];
  simState: SimulationStateResponse | null;
  selectedCellId: string | null;
  onSelectCell: (cellId: string) => void;
  onRefreshSimulation: () => void;
  onRefreshPlans?: () => void;
  onSelectScreen: (screen: any) => void;
}

export const PredictionOrchestration: React.FC<PredictionOrchestrationProps> = ({
  cells,
  simState,
  selectedCellId,
  onSelectCell,
  onRefreshSimulation,
  onRefreshPlans,
}) => {
  const [predictions, setPredictions] = useState<PredictionsResponse | null>(null);
  const [plans, setPlans] = useState<PlanRecord[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<PlanRecord | null>(null);
  const [realtimeData, setRealtimeData] = useState<RealtimeScanResponse | null>(null);
  const [isLoadingPreds, setIsLoadingPreds] = useState<boolean>(false);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isActing, setIsActing] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const loadingRef = React.useRef(false);

  // Load predictions and plans for current simulation
  const loadData = async () => {
    if (!simState || loadingRef.current) return;
    loadingRef.current = true;
    setIsLoadingPreds(true);
    try {
      const predData = await api.generatePredictions(
        simState.simulation_id,
        [5, 15, 30, 60, 120],
        undefined,
        'xgboost'
      );
      setPredictions(predData);
      const planData = await api.getPlans(simState.simulation_id);
      setPlans(planData);
      if (planData.length > 0) {
        setSelectedPlan((prev) => {
          if (prev) {
            const updated = planData.find((p) => p.plan_id === prev.plan_id);
            if (updated) return updated;
          }
          return planData[0];
        });
      }
    } catch (err: any) {
      setNotice(`Predictions notice: ${err.message}`);
    } finally {
      loadingRef.current = false;
      setIsLoadingPreds(false);
    }
  };

  // Run real-time event intelligence scan
  const handleRunRealtimeScan = async () => {
    setIsScanning(true);
    setNotice('Scanning real-time Bengaluru RSS news feeds and predicting surge telemetry...');
    try {
      const res = await api.realtimeScan('Bengaluru', true, simState?.simulation_id);
      setRealtimeData(res);
      if (res.surge_tower) {
        onSelectCell(res.surge_tower.cell_id);
      }
      await onRefreshSimulation();
      await loadData();
      setNotice(
        `Real-time scan complete: Detected ${res.events.length} live Bengaluru events. Epicenter: ${
          res.surge_tower?.locality || res.surge_tower?.cell_id
        }`
      );
    } catch (err: any) {
      setNotice(`Real-time scan notice: ${err.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    loadData();
    if (!realtimeData && simState?.simulation_id) {
      api
        .realtimeScan('Bengaluru', false, simState.simulation_id)
        .then((res) => {
          setRealtimeData(res);
          if (res.surge_tower && !selectedCellId) {
            onSelectCell(res.surge_tower.cell_id);
          }
        })
        .catch(() => {});
    }
  }, [simState?.simulation_id, simState?.state_version]);

  // Determine active cell: user-selected > real-time surge tower > highest risk cell > default
  const highestRiskCellId = predictions?.risk_assessments?.find(
    (r) => r.risk_band === 'CRITICAL' || r.risk_band === 'HIGH'
  )?.cell_id;
  const surgeEpicenterId = realtimeData?.surge_tower?.cell_id;
  const highestTelemetryUtilCellId =
    simState?.telemetry && simState.telemetry.length > 0
      ? [...simState.telemetry].sort((a, b) => b.utilisation_pct - a.utilisation_pct)[0]?.cell_id
      : null;

  const activeCellId =
    selectedCellId || surgeEpicenterId || highestRiskCellId || highestTelemetryUtilCellId || 'CELL-BLR-061';

  // Handle Generate Plan
  const handleGeneratePlan = async () => {
    if (!simState) return;
    setIsGeneratingPlan(true);
    try {
      const newPlan = await api.generatePlan(
        simState.simulation_id,
        simState.state_version,
        `Mitigate event surge & protect SLA for ${activeCellId}`
      );
      setPlans([newPlan, ...plans]);
      setSelectedPlan(newPlan);
      setNotice(`New plan ${newPlan.plan_id.substring(0, 8)} generated. Status: PENDING_APPROVAL.`);
      onRefreshPlans?.();
    } catch (err: any) {
      setNotice(`Plan generation failed: ${err.message}`);
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  // Handle Approve Plan
  const handleApprove = async () => {
    if (!selectedPlan || !simState) return;
    setIsActing(true);
    try {
      const approved = await api.approvePlan(
        selectedPlan.plan_id,
        simState.state_version,
        'operator-1',
        selectedPlan.version ?? 1
      );
      setSelectedPlan(approved);
      setNotice(`Plan ${approved.plan_id.substring(0, 8)} (v${approved.version ?? 1}) approved by operator.`);
      await loadData();
      onRefreshPlans?.();
    } catch (err: any) {
      setNotice(`Approval error: ${err.message}`);
    } finally {
      setIsActing(false);
    }
  };

  // Handle Reject Plan
  const handleReject = async () => {
    if (!selectedPlan) return;
    setIsActing(true);
    try {
      const rejected = await api.rejectPlan(selectedPlan.plan_id, 'Unacceptable latency tradeoffs');
      setSelectedPlan(rejected);
      setNotice(`Plan ${rejected.plan_id.substring(0, 8)} rejected.`);
      await loadData();
      onRefreshPlans?.();
    } catch (err: any) {
      setNotice(`Rejection error: ${err.message}`);
    } finally {
      setIsActing(false);
    }
  };

  // Handle Execute Plan
  const handleExecute = async () => {
    if (!selectedPlan || !simState) return;
    setIsActing(true);
    try {
      const result = await api.executePlan(selectedPlan.plan_id, simState.state_version);
      setSelectedPlan(result.plan);
      setNotice(
        `Plan ${result.plan.plan_id.substring(0, 8)} executed in simulation (state v${result.new_simulation_state_version}).`
      );
      await onRefreshSimulation();
      await loadData();
      onRefreshPlans?.();
    } catch (err: any) {
      setNotice(`Execution blocked by governance: ${err.message}`);
    } finally {
      setIsActing(false);
    }
  };

  // Filter forecasts for currently active cell
  const safeForecasts = Array.isArray(predictions?.forecasts) ? predictions.forecasts : [];
  const cellForecasts = safeForecasts.filter((f) => f.cell_id === activeCellId);
  const trafficForecasts = cellForecasts.filter((f) => f.metric === 'traffic_mbps');
  const latencyForecasts = cellForecasts.filter((f) => f.metric === 'simulated_end_to_end_latency_ms');
  const safeRisks = Array.isArray(predictions?.risk_assessments) ? predictions.risk_assessments : [];
  const activeRisk = safeRisks.find((r) => r.cell_id === activeCellId);

  const surgeTower = realtimeData?.surge_tower;
  const isCurrentlySurgeCell = surgeTower && activeCellId === surgeTower.cell_id;

  return (
    <div className="space-y-5">
      {/* Notice Banner */}
      {notice && (
        <div className="px-4 py-2.5 bg-blue-50/80 border border-blue-200/80 rounded-xl text-xs text-blue-900 flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            onClick={() => setNotice(null)}
            className="text-blue-600 hover:text-blue-800 p-0.5 rounded"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Real-Time Crowd Surge Intelligence Spotlight Card */}
      {realtimeData?.justification?.spike_reason && realtimeData?.surge_tower && (
        <div className="bg-white border border-slate-200 border-l-4 border-l-red-500 rounded-xl p-5 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
            <div className="flex items-center gap-2.5">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              <h2 className="text-sm font-semibold text-slate-900">
                Live Surge Intelligence · Bengaluru
              </h2>
              <Badge type="PUBLIC_SOURCE" label="Live RSS Scraper" />
            </div>

            <div className="flex items-center gap-2">
              {surgeTower && (
                <button
                  onClick={() => onSelectCell(surgeTower.cell_id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    activeCellId === surgeTower.cell_id
                      ? 'bg-red-600 text-white shadow-sm'
                      : 'bg-white hover:bg-red-50 border border-red-200 text-red-600'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Target Epicenter ({surgeTower.cell_id})</span>
                </button>
              )}

              <button
                onClick={handleRunRealtimeScan}
                disabled={isScanning}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-1.5 transition-colors disabled:opacity-40"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-slate-500 ${isScanning ? 'animate-spin' : ''}`} />
                <span>{isScanning ? 'Scanning Feeds...' : 'Rescan Live Feeds'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 mt-4 text-xs">
            {/* Event Info */}
            <div className="lg:col-span-4 space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500">Predicted spike event</div>
              <div className="text-slate-900 font-semibold text-sm truncate">
                {realtimeData.justification.spike_reason}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-0.5">
                <span className="inline-flex items-center gap-1 text-blue-600 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-red-500" />
                  {realtimeData.justification.locality}
                </span>
                <span className="text-slate-300">·</span>
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-amber-500" />
                  ~{(realtimeData.justification.estimated_attendees ?? 0).toLocaleString()} attendees
                </span>
              </div>
              <div className="text-[11px] text-slate-400 pt-0.5">
                Source: {realtimeData.justification.source_citation || 'RSS / EventSense'}
              </div>
            </div>

            {/* Overloaded Cell & Surge Uplift */}
            <div className="lg:col-span-4 bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>Surge epicenter tower</span>
                <span className="text-red-600 font-mono font-semibold">{surgeTower?.cell_id}</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between">
                <div>
                  <span className="text-xl font-semibold font-mono tabular-nums text-red-600">
                    {surgeTower?.overload_pct}%
                  </span>
                  <span className="text-[11px] text-slate-500 ml-1">utilization</span>
                </div>
                <div className="text-right">
                  <span className="text-xs font-mono font-semibold tabular-nums text-amber-600">
                    +{surgeTower?.surge_uplift_mbps} Mbps
                  </span>
                  <div className="text-[11px] text-slate-400">Surge uplift</div>
                </div>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-200/80 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">Offload required</span>
                <span className="text-red-600 font-mono font-semibold tabular-nums">
                  {surgeTower?.deficit_mbps} Mbps
                </span>
              </div>
            </div>

            {/* Mitigating Towers Distribution */}
            <div className="lg:col-span-4 bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 mb-2">
                <span>Donor mitigating towers</span>
                <span className="text-blue-600 font-medium">
                  {(realtimeData.mitigating_towers || []).length} active
                </span>
              </div>
              <div className="space-y-1">
                {(realtimeData.mitigating_towers || []).slice(0, 3).map((donor) => (
                  <div
                    key={donor.cell_id}
                    onClick={() => onSelectCell(donor.cell_id)}
                    className="flex items-center justify-between px-2 py-1 rounded-md hover:bg-white cursor-pointer text-[11px] transition-colors"
                  >
                    <span className="text-slate-800 font-mono font-medium">{donor.cell_id}</span>
                    <span className="text-emerald-600 font-mono font-semibold tabular-nums">
                      +{donor.offload_allocated_mbps} Mbps
                    </span>
                    <span className="text-slate-500 font-mono tabular-nums">{donor.util_after_pct}% util</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Forecasts & Risk Drivers + Optimization & Governance */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Column: Forecast Curves & Why Cell is at Risk */}
        <div className="xl:col-span-6 space-y-5">
          {/* Forecast Chart Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-violet-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Forecast for <span className="font-mono">{activeCellId}</span>
                  {isCurrentlySurgeCell && (
                    <span className="ml-1.5 text-xs font-medium text-red-600">(Surge Epicenter)</span>
                  )}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {cells.length > 0 && (
                  <select
                    value={activeCellId}
                    onChange={(e) => onSelectCell(e.target.value)}
                    className="bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    {cells.map((c) => (
                      <option key={c.cell_id} value={c.cell_id}>
                        {c.cell_id}
                      </option>
                    ))}
                  </select>
                )}
                <Badge type="MODEL_PREDICTION" label={predictions?.method || 'XGBoost v1.0'} />
              </div>
            </div>

            {/* Metric Cards */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Traffic Mbps */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
                <div className="text-[11px] font-medium text-slate-500 flex items-center justify-between">
                  <span>Traffic prediction</span>
                  <span className="font-mono text-slate-400">Mbps</span>
                </div>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  {trafficForecasts.map((tf) => (
                    <div
                      key={tf.horizon_min}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white border border-slate-200/70"
                    >
                      <span className="text-slate-500 font-mono">+{tf.horizon_min}m horizon</span>
                      <div className="text-right">
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            (tf.predicted_value ?? 0) >= 400 ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {Number(tf.predicted_value ?? 0).toFixed(1)} Mbps
                        </span>
                        {tf.p10 != null && tf.p90 != null && (
                          <div className="text-[10px] font-mono text-violet-700 tabular-nums">
                            P10: {Number(tf.p10).toFixed(0)} · P90: {Number(tf.p90).toFixed(0)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {trafficForecasts.length === 0 && (
                    <div className="text-slate-500 text-xs py-3 text-center">
                      {isLoadingPreds ? 'Generating predictions...' : 'Select a cell or refresh simulation'}
                    </div>
                  )}
                </div>
              </div>

              {/* Latency ms */}
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3.5">
                <div className="text-[11px] font-medium text-slate-500 flex items-center justify-between">
                  <span>Simulated latency</span>
                  <span className="font-mono text-slate-400">ms</span>
                </div>
                <div className="mt-2.5 space-y-1.5 text-xs">
                  {latencyForecasts.map((lf) => (
                    <div
                      key={lf.horizon_min}
                      className="flex items-center justify-between px-2.5 py-2 rounded-lg bg-white border border-slate-200/70"
                    >
                      <span className="text-slate-500 font-mono">+{lf.horizon_min}m horizon</span>
                      <div className="text-right">
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            (lf.predicted_value ?? 0) >= 45 ? 'text-red-600' : 'text-slate-900'
                          }`}
                        >
                          {Number(lf.predicted_value ?? 0).toFixed(1)} ms
                        </span>
                        {lf.p10 != null && lf.p90 != null && (
                          <div className="text-[10px] font-mono text-violet-700 tabular-nums">
                            P10: {Number(lf.p10).toFixed(0)} · P90: {Number(lf.p90).toFixed(0)}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {latencyForecasts.length === 0 && (
                    <div className="text-slate-500 text-xs py-3 text-center">
                      {isLoadingPreds ? 'Generating predictions...' : 'Select a cell or refresh simulation'}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-3.5 pt-3 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
              <span>Provenance: {predictions?.data_provenance || 'SYNTHETIC_SIMULATION'}</span>
              <span>Quantiles: Calibrated P10 / P50 / P90</span>
            </div>
          </div>

          {/* Risk Attribution Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
            <div className="flex items-center justify-between pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <AlertTriangle
                  className={`w-4 h-4 ${
                    activeRisk?.risk_band === 'CRITICAL'
                      ? 'text-red-600'
                      : activeRisk?.risk_band === 'HIGH'
                      ? 'text-amber-500'
                      : 'text-slate-400'
                  }`}
                />
                <h3 className="text-sm font-semibold text-slate-900">
                  Risk Attribution · <span className="font-mono">{activeCellId}</span>
                </h3>
              </div>
              <Badge
                type={activeRisk?.risk_band || (isCurrentlySurgeCell ? 'CRITICAL' : 'LOW')}
                label={activeRisk?.risk_band || (isCurrentlySurgeCell ? 'CRITICAL' : 'LOW')}
              />
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <div>
                  <span className="text-slate-500 text-[11px] block">Current utilization</span>
                  <div
                    className={`text-base font-mono font-semibold tabular-nums mt-0.5 ${
                      (activeRisk?.current_utilisation_pct || 0) >= 80 ? 'text-red-600' : 'text-slate-900'
                    }`}
                  >
                    {activeRisk?.current_utilisation_pct?.toFixed(1) ||
                      (isCurrentlySurgeCell ? surgeTower?.overload_pct : 35.0)}
                    %
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 text-[11px] block">Forecast peak</span>
                  <div className="text-base font-mono font-semibold tabular-nums text-red-600 mt-0.5">
                    {activeRisk?.forecast_utilisation_pct?.toFixed(1) ||
                      (isCurrentlySurgeCell
                        ? surgeTower
                          ? (surgeTower.overload_pct * 1.15).toFixed(1)
                          : '95.0'
                        : '42.0')}
                    %
                  </div>
                </div>
              </div>

              <div className="text-slate-700 text-xs font-semibold">Active Risk Drivers</div>
              {activeRisk?.drivers && activeRisk.drivers.length > 0 ? (
                <div className="space-y-2">
                  {activeRisk.drivers.map((d, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-lg bg-slate-50/70 border border-slate-200/80 text-xs"
                    >
                      <div className="flex justify-between font-medium text-slate-900">
                        <span className="font-mono">{d.feature}</span>
                        <span className="text-blue-600 font-mono tabular-nums">
                          {typeof d.value === 'number' ? d.value.toFixed(1) : d.value}
                        </span>
                      </div>
                      <div className="text-slate-500 text-[11px] mt-0.5">{d.description}</div>
                    </div>
                  ))}
                </div>
              ) : isCurrentlySurgeCell && surgeTower ? (
                <div className="space-y-2">
                  <div className="p-3 rounded-lg bg-red-50/60 border border-red-200 text-xs">
                    <div className="flex justify-between text-red-800 font-medium">
                      <span className="font-mono">event_demand_surge</span>
                      <span className="text-red-600 font-mono font-semibold tabular-nums">
                        +{surgeTower.surge_uplift_mbps} Mbps
                      </span>
                    </div>
                    <div className="text-slate-600 text-[11px] mt-0.5">
                      Crowd surge from {realtimeData?.justification?.spike_reason || 'live event'}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50/70 border border-slate-200/80 text-xs">
                    <div className="flex justify-between text-slate-900 font-medium">
                      <span className="font-mono">capacity_overload_deficit</span>
                      <span className="text-amber-600 font-mono font-semibold tabular-nums">
                        +{surgeTower.deficit_mbps} Mbps
                      </span>
                    </div>
                    <div className="text-slate-500 text-[11px] mt-0.5">
                      Cell demand exceeds maximum safe 78% capacity threshold
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-slate-500 text-xs p-3 bg-slate-50 rounded-lg border border-slate-200/70">
                  No critical threshold violations detected. Cell is within safe operating margin.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Operator Intent, Generated Plans & Governance Lifecycle */}
        <div className="xl:col-span-6 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Constrained Optimizer &amp; Governance
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {plans.length > 0 && (
                  <select
                    value={selectedPlan?.plan_id || ''}
                    onChange={(e) => {
                      const found = plans.find((p) => p.plan_id === e.target.value);
                      if (found) setSelectedPlan(found);
                    }}
                    className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  >
                    {plans.map((p) => (
                      <option key={p.plan_id} value={p.plan_id}>
                        v{p.version ?? 1} · {p.plan_id.substring(0, 8)} ({p.status})
                      </option>
                    ))}
                  </select>
                )}
                <button
                  onClick={handleGeneratePlan}
                  disabled={isGeneratingPlan || !simState}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium shadow-sm transition-colors disabled:opacity-40"
                >
                  {!simState ? 'Initializing...' : isGeneratingPlan ? 'Optimizing...' : 'Generate New Plan'}
                </button>
              </div>
            </div>

            {/* Operator Intent & Hard Constraints */}
            <div className="mt-4 p-3.5 bg-slate-50 border border-slate-200/80 rounded-lg text-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-500">Operator intent</span>
                <span className="text-slate-900 font-medium truncate max-w-[300px]">
                  {(typeof selectedPlan?.intent === 'string'
                    ? selectedPlan.intent
                    : (selectedPlan?.intent as any)?.goal) ||
                    (realtimeData?.justification?.spike_reason
                      ? `Mitigate ${String(realtimeData.justification.spike_reason).substring(0, 30)} surge`
                      : 'Mitigate event surge & preserve emergency SLA')}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-3 pt-2.5 border-t border-slate-200/80 text-[11px]">
                <div>
                  <span className="text-slate-500 block">Dest. fill cap</span>
                  <span className="text-emerald-700 font-mono font-semibold">&le; 78% capacity</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Max actions</span>
                  <span className="text-slate-900 font-mono font-semibold">8 actions</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Expiry</span>
                  <span className="text-slate-900 font-mono font-semibold">600s (10 min)</span>
                </div>
              </div>
            </div>

            {/* Proposed Plan Actions Table */}
            <div className="mt-4">
              <div className="text-xs font-semibold text-slate-900 mb-2.5 flex items-center justify-between">
                <span>Proposed Action Set ({(selectedPlan?.actions || []).length})</span>
                <Badge type="SIMULATED_ACTION" label={selectedPlan?.status || 'NO PLAN'} />
              </div>

              {selectedPlan && (selectedPlan.actions || []).length > 0 ? (
                <div className="space-y-2 max-h-[250px] overflow-y-auto pr-0.5">
                  {(selectedPlan.actions || []).map((act) => (
                    <div
                      key={act.action_id}
                      className="p-3 rounded-lg bg-slate-50/70 border border-slate-200 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-blue-700 text-[11px]">{act.action_type}</span>
                        <span className="text-emerald-600 font-mono font-semibold tabular-nums">
                          +{act.offload_mbps ?? (act as any).amount ?? 65} Mbps offload
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        <span className="text-red-600 font-medium">
                          Source: {act.source_cell_id || (act as any).source_id || 'CELL-BLR-061'}
                        </span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-blue-600 font-medium">
                          Donor: {act.target_cell_id || (act as any).target_id || 'CELL-BLR-062'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1.5 border-t border-slate-200/70 font-mono tabular-nums">
                        <span>Expected util delta: {act.expected_delta_util_pct ?? -14.2}%</span>
                        <span>Latency delta: {act.expected_delta_latency_ms ?? -3.5} ms</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : realtimeData && Array.isArray(realtimeData.load_distribution) && realtimeData.load_distribution.length > 0 ? (
                <div className="space-y-2 max-h-[250px] overflow-y-auto pr-0.5">
                  {realtimeData.load_distribution.map((vec, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-slate-50/70 border border-slate-200 text-xs space-y-1.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-semibold text-blue-700 text-[11px]">
                          OFFLOAD_TRAFFIC_TO_NEIGHBOR
                        </span>
                        <span className="text-emerald-600 font-mono font-semibold tabular-nums">
                          +{vec.offload_mbps} Mbps offload
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        <span className="text-red-600 font-medium">Source: {vec.from_cell_id}</span>
                        <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                        <span className="text-blue-600 font-medium">Donor: {vec.to_cell_id}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1.5 border-t border-slate-200/70 font-mono tabular-nums">
                        <span>
                          Relief: absorbs {((vec.offload_mbps / (surgeTower?.deficit_mbps || 1)) * 100).toFixed(0)}% deficit
                        </span>
                        <span>Constraint: Donor util &le; 78%</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-slate-500 text-xs py-8 text-center bg-slate-50 rounded-lg border border-slate-200/70">
                  No plan active. Click <span className="font-medium text-slate-700">Generate New Plan</span> to run constrained optimization.
                </div>
              )}
            </div>

            {/* Governance Action Lifecycle Controls */}
            {selectedPlan && (
              <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  State version: <span className="font-semibold text-slate-800">{selectedPlan.state_version}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleReject}
                    disabled={isActing || selectedPlan.status !== 'PENDING_APPROVAL'}
                    className="px-3 py-1.5 bg-white hover:bg-red-50 border border-red-200 text-xs font-medium text-red-600 rounded-lg transition-colors disabled:opacity-40"
                  >
                    Reject
                  </button>

                  <button
                    onClick={handleApprove}
                    disabled={isActing || selectedPlan.status !== 'PENDING_APPROVAL'}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-xs font-medium text-white rounded-lg shadow-sm transition-colors disabled:opacity-40"
                  >
                    Approve Plan
                  </button>

                  <button
                    onClick={handleExecute}
                    disabled={isActing || selectedPlan.status !== 'APPROVED'}
                    className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg shadow-sm transition-colors disabled:opacity-40 flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Execute in Sim</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="px-4 py-3 bg-white border border-slate-200 rounded-xl shadow-card text-xs text-slate-600 flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-medium text-slate-900">
              <ShieldAlert className="w-4 h-4 text-blue-600" />
              <span>Governance safety rule</span>
            </span>
            <span className="text-slate-500">
              Plans are strictly version-locked. Execution is rejected if network state changes.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
