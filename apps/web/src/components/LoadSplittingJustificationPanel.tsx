import React from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { MitigatingTower, SurgeJustification, SurgeTower } from '../types/api';

interface LoadSplittingJustificationPanelProps {
  surgeTower: SurgeTower | null;
  mitigatingTowers: MitigatingTower[];
  justification: SurgeJustification | null;
  className?: string;
  onSelectTower?: (cellId: string) => void;
}

export const LoadSplittingJustificationPanel: React.FC<LoadSplittingJustificationPanelProps> = ({
  surgeTower,
  mitigatingTowers,
  justification,
  className = '',
  onSelectTower,
}) => {
  if (!surgeTower || !justification || !justification.traffic_breakdown || !justification.hard_constraints) {
    return (
      <div className={`bg-white border border-slate-200 rounded-xl p-8 text-center shadow-card ${className}`}>
        <div className="w-10 h-10 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center mx-auto mb-3 text-slate-500">
          <Radio className="w-5 h-5" />
        </div>
        <h4 className="text-sm font-semibold text-slate-900">Awaiting Real-Time Surge Scan</h4>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
          Run a real-time Bengaluru scan to parse live RSS feeds, detect crowd gatherings, identify overloaded cell towers, and calculate load-splitting justification.
        </p>
      </div>
    );
  }

  const tb = justification.traffic_breakdown;
  const hc = justification.hard_constraints;

  return (
    <div className={`bg-white border border-slate-200 rounded-xl shadow-card overflow-hidden ${className}`}>
      {/* 1. Header: Locality, Reason & Real-Time Provenance */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-50 border border-red-200 text-red-700">
              Surge Load-Splitting
            </span>
            <h3 className="text-base font-semibold text-slate-900 flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <span>{justification.locality}</span>
            </h3>
          </div>
          <p className="text-xs text-slate-600">
            <span className="font-medium text-slate-700">Spike reason:</span> {justification.spike_reason}
          </p>
        </div>

        {/* Event Time & Live Source Citation */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="inline-flex items-center gap-1.5 text-slate-700 bg-slate-50 px-2.5 py-1.5 rounded-lg border border-slate-200">
            <Clock className="w-3.5 h-3.5 text-slate-400" />
            <span>{justification.event_window}</span>
          </div>

          <a
            href={justification.source_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-blue-600 hover:text-blue-700 hover:underline bg-blue-50/70 px-2.5 py-1.5 rounded-lg border border-blue-200/80 font-medium"
          >
            <span>Source: {justification.source_citation}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* 2. Unified 6-Column Traffic Breakdown Bar */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 divide-y md:divide-y-0 md:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/50">
        <div className="p-4">
          <div className="text-xs text-slate-500">Est. attendees</div>
          <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-1">
            ~{justification.estimated_attendees.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Venue capacity range</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Base demand</div>
          <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {tb.base_demand_mbps} <span className="text-xs font-normal text-slate-500">Mbps</span>
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Typical CBD baseline</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Surge uplift</div>
          <div className="text-lg font-semibold text-amber-600 font-mono tabular-nums mt-1">
            +{tb.surge_uplift_mbps} <span className="text-xs font-normal text-slate-500">Mbps</span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">1.55 Mbps / 100 attendees</div>
        </div>

        <div className="p-4">
          <div className="text-xs text-slate-500">Tower capacity</div>
          <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums mt-1">
            {tb.tower_capacity_mbps} <span className="text-xs font-normal text-slate-500">Mbps</span>
          </div>
          <div className="text-[11px] text-slate-400 font-mono mt-0.5">{surgeTower.cell_id}</div>
        </div>

        <div className="p-4 bg-red-50/40">
          <div className="text-xs text-red-700 font-medium">Unmitigated load</div>
          <div className="text-lg font-semibold text-red-600 font-mono tabular-nums mt-1">
            {tb.total_unmitigated_demand_mbps} <span className="text-xs font-normal text-red-500">Mbps</span>
          </div>
          <div className="text-[11px] text-red-600 font-medium mt-0.5">
            {tb.overload_pct}% overload deficit
          </div>
        </div>

        <div className="p-4 bg-blue-50/40">
          <div className="text-xs text-blue-700 font-medium">Load offloaded</div>
          <div className="text-lg font-semibold text-blue-600 font-mono tabular-nums mt-1">
            {tb.total_offloaded_mbps} <span className="text-xs font-normal text-blue-500">Mbps</span>
          </div>
          <div className="text-[11px] text-emerald-600 font-medium mt-0.5">
            To {mitigatingTowers.length} donor towers
          </div>
        </div>
      </div>

      {/* 3. Mitigating Towers Table */}
      <div className="p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-semibold text-slate-900">
            Mitigating Donor Towers
          </h4>
          <span className="text-xs text-slate-500">
            Load splitting via co-sited handover vectors
          </span>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-medium">
              <tr>
                <th className="py-2.5 px-4">Donor Tower</th>
                <th className="py-2.5 px-4">Locality / Sector</th>
                <th className="py-2.5 px-4">Distance</th>
                <th className="py-2.5 px-4">Capacity</th>
                <th className="py-2.5 px-4">Headroom Before</th>
                <th className="py-2.5 px-4 text-blue-700">Offload Allocated</th>
                <th className="py-2.5 px-4">Headroom After</th>
                <th className="py-2.5 px-4">Post-Mitigation Util</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {mitigatingTowers.map((donor) => (
                <tr
                  key={donor.cell_id}
                  onClick={() => onSelectTower && onSelectTower(donor.cell_id)}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <td className="py-3 px-4 font-mono font-semibold text-blue-600">
                    <span className="inline-flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-blue-600" />
                      <span>{donor.cell_id}</span>
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-900 font-medium">{donor.locality}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{donor.distance_km} km</td>
                  <td className="py-3 px-4 font-mono tabular-nums">{donor.capacity_mbps} Mbps</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500">{donor.headroom_before_mbps} Mbps</td>
                  <td className="py-3 px-4 font-mono tabular-nums font-semibold text-blue-600 bg-blue-50/40">
                    +{donor.offload_allocated_mbps} Mbps
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-emerald-700">{donor.headroom_after_mbps} Mbps</td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-mono font-medium bg-emerald-50 border border-emerald-200 text-emerald-700">
                      {donor.util_after_pct}% (&lt; 78% SLA)
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Engineering Hard Constraints & Justification */}
      <div className="px-6 pb-6">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 mb-3">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Hard-Constraint Verification</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="flex items-start gap-2.5 bg-slate-50/70 p-3.5 rounded-lg border border-slate-200/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-slate-900">Fiber Backhaul Headroom Margin</div>
              <div className="text-slate-600 mt-0.5 leading-relaxed">{hc.backhaul_margin}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-slate-50/70 p-3.5 rounded-lg border border-slate-200/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-slate-900">Edge Latency SLA Protection</div>
              <div className="text-slate-600 mt-0.5 leading-relaxed">{hc.latency_sla}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-slate-50/70 p-3.5 rounded-lg border border-slate-200/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-slate-900">Session Continuity &amp; Handover Churn</div>
              <div className="text-slate-600 mt-0.5 leading-relaxed">{hc.handover_churn}</div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 bg-slate-50/70 p-3.5 rounded-lg border border-slate-200/80">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
            <div>
              <div className="font-medium text-slate-900">Standby Booster Cell Provisioning</div>
              <div className="text-slate-600 mt-0.5 leading-relaxed">{hc.standby_activation}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
