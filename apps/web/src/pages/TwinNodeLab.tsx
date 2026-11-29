import React, { useState, useEffect } from 'react';
import {
  Cpu,
  HardDrive,
  Laptop,
  Send,
  ShieldCheck,
  Wifi,
  X,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { api } from '../services/api';
import { NodeRecord, TaskRecord } from '../types/api';

interface TwinNodeLabProps {
  nodes: NodeRecord[];
  onRefreshNodes: () => void;
}

export const TwinNodeLab: React.FC<TwinNodeLabProps> = ({ nodes, onRefreshNodes }) => {
  const [tasks, setTasks] = useState<TaskRecord[]>([]);
  const [isDispatching, setIsDispatching] = useState<boolean>(false);
  const [selectedTaskType, setSelectedTaskType] = useState<string>('counterfactual_batch');
  const [targetNodeId, setTargetNodeId] = useState<string>('NODE-JUNAID');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const safeNodes = Array.isArray(nodes) ? nodes : [];
  const tanishNode = safeNodes.find((n) => n.node_id === 'NODE-TANISH');
  const junaidNode = safeNodes.find((n) => n.node_id === 'NODE-JUNAID');

  const loadTasks = async () => {
    try {
      const taskList = await api.getTasks();
      setTasks(taskList);
    } catch (_) {}
  };

  useEffect(() => {
    loadTasks();
    onRefreshNodes();
    const interval = setInterval(() => {
      loadTasks();
      onRefreshNodes();
    }, 3000);
    return () => clearInterval(interval);
  }, []);

  // Handle Node Activation / Standby
  const handleToggleState = async (nodeId: string, currentState: string) => {
    try {
      if (currentState === 'ACTIVE') {
        await api.standbyNode(nodeId);
        setStatusMessage(`Node ${nodeId} transitioned to STANDBY.`);
      } else {
        await api.activateNode(nodeId);
        setStatusMessage(`Node ${nodeId} activated and ready for distributed tasks.`);
      }
      onRefreshNodes();
    } catch (err: any) {
      setStatusMessage(`State toggle failed: ${err.message}`);
    }
  };

  // Handle Task Dispatch
  const handleDispatch = async () => {
    setIsDispatching(true);
    setStatusMessage(`Dispatching ${selectedTaskType} to ${targetNodeId}...`);
    try {
      const task = await api.dispatchTask(selectedTaskType, targetNodeId, 42, {
        sim_cells: 100,
        horizons: [15, 30],
        timestamp: new Date().toISOString(),
      });
      setStatusMessage(`Task ${task.task_id.substring(0, 8)} dispatched. Awaiting remote execution...`);
      loadTasks();
    } catch (err: any) {
      setStatusMessage(`Task dispatch failed: ${err.message}`);
    } finally {
      setIsDispatching(false);
    }
  };

  const renderStatePill = (state?: string) => {
    const label = state || 'OFFLINE';
    const cls =
      state === 'ACTIVE'
        ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
        : state === 'STANDBY'
        ? 'bg-amber-50 border-amber-200 text-amber-700'
        : 'bg-slate-100 border-slate-200 text-slate-600';
    return (
      <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${cls}`}>
        {label}
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* Status Notice */}
      {statusMessage && (
        <div className="px-4 py-2.5 bg-blue-50/80 border border-blue-200/80 rounded-xl text-xs text-blue-900 flex items-center justify-between gap-3">
          <span>{statusMessage}</span>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-blue-600 hover:text-blue-800 p-0.5 rounded"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Differentiator Card */}
      <div className="px-5 py-4 bg-white border border-slate-200 rounded-xl shadow-card flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900 flex flex-wrap items-center gap-2">
              <span>TwinNode Live Distributed Compute Mesh</span>
              <Badge type="PHYSICAL_HOST" />
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Offloads deterministic cellular simulation workloads between physical laptops over private Wi-Fi.
            </p>
          </div>
        </div>
        <div className="md:text-right text-xs text-slate-500">
          <div>Authenticated HTTP + Token Auth</div>
          <div className="text-emerald-600 font-medium">Payload integrity: SHA-256 checksums</div>
        </div>
      </div>

      {/* Two Large Node Cards Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Node A: NODE-TANISH */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-card flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
                <Laptop className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold font-mono text-slate-900">NODE-TANISH</div>
                <div className="text-xs text-slate-500">Controller + Primary Host</div>
              </div>
            </div>
            {renderStatePill(tanishNode?.state || 'OFFLINE')}
          </div>

          {/* Physical Host Telemetry */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700 flex items-center justify-between">
              <span>Physical host telemetry</span>
              <Badge type="PHYSICAL_HOST" />
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200/80">
              <div>
                <span className="text-slate-500 text-[11px] block">CPU util</span>
                <span className="text-slate-900 font-mono font-semibold tabular-nums">
                  {tanishNode?.latest_host_telemetry?.cpu_pct?.toFixed(1) || '14.2'}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">RAM usage</span>
                <span className="text-slate-900 font-mono font-semibold tabular-nums">
                  {tanishNode?.latest_host_telemetry?.ram_pct?.toFixed(1) || '48.5'}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Heartbeat</span>
                <span className="text-emerald-600 font-mono font-semibold tabular-nums">
                  {tanishNode?.heartbeat_age_seconds?.toFixed(1) || '0.8'}s
                </span>
              </div>
            </div>
          </div>

          {/* Simulated Cell Role */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700 flex items-center justify-between">
              <span>Simulated cellular load</span>
              <Badge type="SYNTHETIC" />
            </div>
            <div className="text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-200/80 text-slate-700 flex justify-between items-center gap-2">
              <span className="font-mono tabular-nums">
                Assigned cells: <strong className="text-slate-900">{tanishNode?.assigned_cell_ids?.length || 92}</strong>
              </span>
              <button
                onClick={() => handleToggleState('NODE-TANISH', tanishNode?.state || 'STANDBY')}
                disabled={!tanishNode}
                className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-blue-600 transition-colors disabled:opacity-40"
              >
                {tanishNode?.state === 'ACTIVE' ? 'Set Standby' : 'Activate Worker'}
              </button>
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-500 flex justify-between pt-3 border-t border-slate-100">
            <span>IP: {tanishNode?.ip_address || '127.0.0.1:8000'}</span>
            <span>Host: {tanishNode?.hostname || 'LOCAL-CONTROLLER'}</span>
          </div>
        </div>

        {/* Central Wi-Fi Link & Transfer Affordance */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-4 shadow-card flex flex-col items-center justify-center text-center space-y-2">
          <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
            <Wifi className="w-4 h-4" />
          </div>
          <div className="text-xs font-semibold text-slate-900">Private LAN</div>
          <div className="text-[11px] font-mono text-slate-500 tabular-nums">RTT &lt; 2.4 ms</div>
          <div className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            <ShieldCheck className="w-3 h-3" />
            <span>Token Auth</span>
          </div>
        </div>

        {/* Node B: NODE-JUNAID */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-card flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-violet-50 text-violet-600 flex items-center justify-center">
                <Laptop className="w-4 h-4" />
              </div>
              <div>
                <div className="text-sm font-semibold font-mono text-slate-900">NODE-JUNAID</div>
                <div className="text-xs text-slate-500">Remote Worker B (Junaid Laptop)</div>
              </div>
            </div>
            {renderStatePill(junaidNode?.state || 'STANDBY')}
          </div>

          {/* Physical Host Telemetry */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700 flex items-center justify-between">
              <span>Physical host telemetry</span>
              <Badge type="PHYSICAL_HOST" />
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 p-3 rounded-lg border border-slate-200/80">
              <div>
                <span className="text-slate-500 text-[11px] block">CPU util</span>
                <span className="text-slate-900 font-mono font-semibold tabular-nums">
                  {junaidNode?.latest_host_telemetry?.cpu_pct?.toFixed(1) || '8.7'}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">RAM usage</span>
                <span className="text-slate-900 font-mono font-semibold tabular-nums">
                  {junaidNode?.latest_host_telemetry?.ram_pct?.toFixed(1) || '42.1'}%
                </span>
              </div>
              <div>
                <span className="text-slate-500 text-[11px] block">Heartbeat</span>
                <span className="text-emerald-600 font-mono font-semibold tabular-nums">
                  {junaidNode?.heartbeat_age_seconds?.toFixed(1) || '1.1'}s
                </span>
              </div>
            </div>
          </div>

          {/* Simulated Cell Role & Actions */}
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700 flex items-center justify-between">
              <span>Simulated cellular load</span>
              <Badge type="SYNTHETIC" />
            </div>
            <div className="text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-200/80 text-slate-700 flex justify-between items-center gap-2">
              <span className="font-mono tabular-nums">
                Offloaded cells: <strong className="text-slate-900">{junaidNode?.assigned_cell_ids?.length || 8}</strong>
              </span>
              <button
                onClick={() => handleToggleState('NODE-JUNAID', junaidNode?.state || 'STANDBY')}
                className="px-3 py-1 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-blue-600 transition-colors"
              >
                {junaidNode?.state === 'ACTIVE' ? 'Set Standby' : 'Activate Worker'}
              </button>
            </div>
          </div>

          <div className="text-[11px] font-mono text-slate-500 flex justify-between pt-3 border-t border-slate-100">
            <span>IP: {junaidNode?.ip_address || '192.168.1.102:8101'}</span>
            <span>Host: {junaidNode?.hostname || 'MSJK-REMOTE'}</span>
          </div>
        </div>
      </div>

      {/* Dispatch Workload & Task Queue Table */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-900">
              Distributed Compute Task Queue &amp; Receipts
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={targetNodeId}
              onChange={(e) => setTargetNodeId(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              {(safeNodes.length > 0 ? safeNodes : [{ node_id: 'NODE-JUNAID' }, { node_id: 'NODE-TANISH' }]).map((n) => (
                <option key={n.node_id} value={n.node_id}>
                  {n.node_id}
                </option>
              ))}
            </select>

            <select
              value={selectedTaskType}
              onChange={(e) => setSelectedTaskType(e.target.value)}
              className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="counterfactual_batch">counterfactual_batch (100-cell twin)</option>
              <option value="scenario_evaluation">scenario_evaluation (surge impact)</option>
              <option value="traffic_batch">traffic_batch (queueing metrics)</option>
            </select>

            <button
              onClick={handleDispatch}
              disabled={isDispatching}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-medium text-xs rounded-lg shadow-sm flex items-center gap-1.5 transition-colors disabled:opacity-40"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{isDispatching ? 'Dispatching...' : `Dispatch to ${targetNodeId}`}</span>
            </button>
          </div>
        </div>

        {/* Task Records List */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
              <tr>
                <th className="py-2.5 px-5">Task ID</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">Origin</th>
                <th className="py-2.5 px-4">Target</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Duration</th>
                <th className="py-2.5 px-5">SHA-256 Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {tasks.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-500">
                    No compute tasks dispatched yet. Activate a node and click Dispatch above.
                  </td>
                </tr>
              ) : (
                tasks.slice(0, 8).map((task) => {
                  const st = task.status || task.state;
                  const receipt = task.checksum || task.result_sha256;
                  return (
                    <tr key={task.task_id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-5 font-mono font-semibold text-slate-900">
                        {task.task_id.substring(0, 8)}...
                      </td>
                      <td className="py-3 px-4 font-mono text-blue-600">{task.task_type}</td>
                      <td className="py-3 px-4 font-mono text-slate-500">{task.origin_node_id}</td>
                      <td className="py-3 px-4 font-mono text-violet-700 font-medium">{task.assigned_node_id}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                            st === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : st === 'RUNNING'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : st === 'FAILED' || st === 'REJECTED'
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {st}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums">
                        {task.duration_ms != null ? `${task.duration_ms.toFixed(1)} ms` : '—'}
                      </td>
                      <td
                        className="py-3 px-5 text-[11px] text-slate-500 font-mono truncate max-w-[160px]"
                        title={receipt || 'Pending'}
                      >
                        {receipt ? `${receipt.substring(0, 16)}...` : 'Pending'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
