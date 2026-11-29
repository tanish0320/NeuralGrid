import React, { useState, useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Play,
  ShieldCheck,
  TrendingDown,
  X,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { api } from '../services/api';
import { PlanRecord, SimulationStateResponse, VerificationResponse } from '../types/api';

interface VerificationProps {
  simState: SimulationStateResponse | null;
  plans: PlanRecord[];
  onRefreshPlans?: () => void;
}

export const Verification: React.FC<VerificationProps> = ({ simState, plans, onRefreshPlans }) => {
  const [verification, setVerification] = useState<VerificationResponse | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    onRefreshPlans?.();
  }, [simState?.simulation_id]);

  useEffect(() => {
    if (plans.length > 0 && (!selectedPlanId || !plans.some((p) => p.plan_id === selectedPlanId))) {
      setSelectedPlanId(plans[0].plan_id);
    }
  }, [plans]);

  useEffect(() => {
    if (!selectedPlanId) return;
    api
      .getVerifications(selectedPlanId)
      .then((list) => {
        if (list.length > 0) setVerification(list[0]);
        else setVerification(null);
      })
      .catch(() => {});
  }, [selectedPlanId]);

  const handleRunVerification = async () => {
    if (!simState || !selectedPlanId) return;
    setIsRunning(true);
    setMessage('Computing counterfactual rollout: Baseline (no action) vs. Operator Intervention...');
    try {
      const res = await api.runVerification(simState.simulation_id, selectedPlanId, 6);
      setVerification(res);
      setMessage(`Counterfactual verification completed (seed ${res.seed}, ${res.horizon_ticks} ticks).`);
    } catch (err: any) {
      setMessage(`Verification notice: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const base = verification?.baseline;
  const intv = verification?.intervention;
  const congestedSaved =
    base && intv ? Math.round((base.congested_cell_minutes - intv.congested_cell_minutes) * 10) / 10 : 0;
  const congestedPct =
    base && base.congested_cell_minutes > 0
      ? ((congestedSaved / base.congested_cell_minutes) * 100).toFixed(1)
      : '0.0';
  const energyDeltaPct =
    base && intv && base.total_energy_units > 0
      ? (((intv.total_energy_units - base.total_energy_units) / base.total_energy_units) * 100).toFixed(1)
      : '0.0';

  return (
    <div className="space-y-5">
      {/* Notice Banner */}
      {message && (
        <div className="px-4 py-2.5 bg-blue-50/80 border border-blue-200/80 rounded-xl text-xs text-blue-900 flex items-center justify-between gap-3">
          <span>{message}</span>
          <button
            onClick={() => setMessage(null)}
            className="text-blue-600 hover:text-blue-800 p-0.5 rounded"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Control Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 shadow-card flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 flex flex-wrap items-center gap-2">
              <span>Deterministic Counterfactual Verification Engine</span>
              <Badge type="SYNTHETIC" label="Digital Twin Simulation" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Compares unmitigated baseline against operator-approved capacity intervention with matched initial state.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-shrink-0">
          <select
            value={selectedPlanId}
            onChange={(e) => setSelectedPlanId(e.target.value)}
            className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          >
            {plans.length === 0 ? (
              <option value="">No plans generated yet</option>
            ) : (
              plans.map((p) => (
                <option key={p.plan_id} value={p.plan_id}>
                  v{p.version ?? 1} · {p.plan_id.substring(0, 8)} ({p.status})
                </option>
              ))
            )}
          </select>

          <button
            onClick={handleRunVerification}
            disabled={isRunning || !selectedPlanId}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-40"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isRunning ? 'Verifying...' : 'Run Verification'}</span>
          </button>
        </div>
      </div>

      {!verification ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-2.5 shadow-card">
          <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mx-auto text-slate-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="text-sm font-semibold text-slate-900">No Counterfactual Verification Selected</div>
          <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
            {plans.length === 0
              ? 'Generate an intervention plan in Prediction & Plans first, then select it here and click Run Verification.'
              : 'Select a plan above and click Run Verification to simulate matched-seed Baseline vs. Intervention rollouts.'}
          </p>
        </div>
      ) : (
        <>
          {/* Side-by-Side Counterfactual Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Branch A: No-Action Baseline */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 shadow-card space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Branch A: No-Action Baseline</h3>
                  <div className="text-xs text-slate-500">Unmitigated event surge progression</div>
                </div>
                <Badge type="CRITICAL" label="Unmitigated" />
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-4 bg-red-50/70 border border-red-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-red-700 text-[11px] font-medium block">Congested cell minutes</span>
                    <span className="text-2xl font-semibold font-mono tabular-nums text-red-600 mt-0.5 block">
                      {base!.congested_cell_minutes.toFixed(1)} min
                    </span>
                  </div>
                  <AlertTriangle className="w-6 h-6 text-red-500" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">Peak utilization</span>
                    <span className="text-slate-900 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {base!.peak_utilisation_pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">P95 latency</span>
                    <span className="text-slate-900 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {base!.simulated_latency_p95_ms.toFixed(1)} ms
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">Unserved demand</span>
                    <span className="text-red-600 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {base!.total_unserved_mbps.toFixed(1)} Mbps
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">Energy units</span>
                    <span className="text-slate-900 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {base!.total_energy_units.toFixed(1)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Branch B: Approved Intervention */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-5 shadow-card space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Branch B: NeuralGrid Intervention</h3>
                  <div className="text-xs text-slate-500 font-mono">
                    {intv!.action_count} plan actions · Seed {verification.seed}
                  </div>
                </div>
                <Badge type="LOW" label="Optimized" />
              </div>

              <div className="space-y-3 text-xs">
                <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-lg flex items-center justify-between">
                  <div>
                    <span className="text-emerald-700 text-[11px] font-medium block">Congested cell minutes</span>
                    <span className="text-2xl font-semibold font-mono tabular-nums text-emerald-700 mt-0.5 block">
                      {intv!.congested_cell_minutes.toFixed(1)} min
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-emerald-700 font-mono font-semibold tabular-nums inline-flex items-center gap-1.5 text-sm bg-white px-2.5 py-1 rounded-lg border border-emerald-200">
                      <TrendingDown className="w-4 h-4" />
                      <span>
                        {congestedSaved >= 0 ? `-${congestedSaved}` : `+${Math.abs(congestedSaved)}`} min (
                        {congestedSaved >= 0 ? `-${congestedPct}%` : `+${Math.abs(Number(congestedPct))}%`})
                      </span>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">Peak utilization</span>
                    <span className="text-emerald-700 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {intv!.peak_utilisation_pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">P95 latency</span>
                    <span className="text-emerald-700 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {intv!.simulated_latency_p95_ms.toFixed(1)} ms
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">Unserved demand</span>
                    <span className="text-emerald-700 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {intv!.total_unserved_mbps.toFixed(1)} Mbps
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-lg border border-slate-200/80">
                    <span className="text-slate-500 text-[11px] block">Energy units</span>
                    <span className="text-slate-900 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                      {intv!.total_energy_units.toFixed(1)} (
                      {Number(energyDeltaPct) >= 0 ? `+${energyDeltaPct}%` : `${energyDeltaPct}%`})
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* TwinNode Distributed Compute Verification Panel */}
          <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-card space-y-3.5 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-semibold text-slate-900">TwinNode Physical Workload Execution Metrics</h3>
              </div>
              <Badge type="PHYSICAL_HOST" />
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <span className="text-slate-500 text-[11px] block">Tasks dispatched</span>
                <span className="text-slate-900 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                  {verification.twinnode_metrics.tasks_total} tasks
                </span>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <span className="text-slate-500 text-[11px] block">Tasks completed</span>
                <span className="text-emerald-700 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                  {verification.twinnode_metrics.tasks_completed} / {verification.twinnode_metrics.tasks_total}
                </span>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <span className="text-slate-500 text-[11px] block">Avg compute time</span>
                <span className="text-slate-900 font-mono font-semibold tabular-nums text-sm mt-0.5 block">
                  {verification.twinnode_metrics.avg_duration_ms.toFixed(1)} ms
                </span>
              </div>
              <div className="bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                <span className="text-slate-500 text-[11px] block">Executed nodes</span>
                <span className="text-emerald-700 font-mono font-semibold flex items-center gap-1.5 text-sm mt-0.5">
                  <ShieldCheck className="w-4 h-4 flex-shrink-0" />
                  <span className="truncate">
                    {verification.twinnode_metrics.executed_nodes.length > 0
                      ? verification.twinnode_metrics.executed_nodes.join(', ')
                      : 'LOCAL CONTROLLER'}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-500 text-center">
        Disclaimer: Results represent a deterministic simulation counterfactual on a 100-cell synthetic network, not live Nokia base station handover.
      </div>
    </div>
  );
};
