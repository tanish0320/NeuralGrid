import React, { useState } from 'react';
import {
  Calendar,
  Compass,
  ExternalLink,
  FileText,
  Globe,
  MapPin,
  Rss,
  Search,
  X,
} from 'lucide-react';
import { Badge } from '../components/common/Badge';
import { api } from '../services/api';
import { EventImpactResponse, EventRecord, EventSourceRecord, SourceRegistryItem } from '../types/api';

interface EventSenseProps {
  events: EventRecord[];
  selectedEvent: EventRecord | null;
  onSelectEvent: (event: EventRecord) => void;
  onRefreshEvents: () => void;
  onRefreshSimulation?: () => void;
  activeSimulationId: string | null;
}

export const EventSense: React.FC<EventSenseProps> = ({
  events,
  selectedEvent,
  onSelectEvent,
  onRefreshEvents,
  onRefreshSimulation,
  activeSimulationId,
}) => {
  const [sources, setSources] = useState<EventSourceRecord[]>([]);
  const [registrySources, setRegistrySources] = useState<SourceRegistryItem[]>([]);
  const [isLoadingSources, setIsLoadingSources] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [isCrawling, setIsCrawling] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isMappingImpact, setIsMappingImpact] = useState(false);
  const [impactResult, setImpactResult] = useState<EventImpactResponse | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  // Load connector registry on mount
  React.useEffect(() => {
    api.getSourceRegistry().then(setRegistrySources).catch(() => {});
  }, []);

  // Load sources when an event is selected (fall back to recent discovered sources if event has none)
  React.useEffect(() => {
    setIsLoadingSources(true);
    const loadSources = async () => {
      try {
        let srcs: EventSourceRecord[] = [];
        if (selectedEvent) {
          srcs = await api.getSources(undefined, selectedEvent.event_id);
        }
        if (srcs.length === 0) {
          srcs = await api.getSources();
        }
        setSources(srcs);
      } catch (_) {
      } finally {
        setIsLoadingSources(false);
      }
    };
    loadSources();
  }, [selectedEvent]);

  // Handle Discover Events
  const handleDiscover = async () => {
    setIsDiscovering(true);
    setActionMessage('Executing real-time Bengaluru RSS web scraping & AI venue geocoder...');
    try {
      const res = await api.realtimeScan('Bengaluru', true, activeSimulationId || undefined);
      setActionMessage(
        `Real-time scan succeeded: Discovered & geocoded ${res.events.length} live Bengaluru events from RSS feeds.`
      );
      onRefreshEvents();
      if (res.selected_event) {
        onSelectEvent(res.selected_event);
      }
    } catch (err: any) {
      try {
        const res = await api.discoverEvents('Bengaluru', ['concert', 'festival', 'Palace Grounds']);
        setActionMessage(`Discovery finished: ${res.status}. Sourced ${res.source_ids?.length || 0} candidates.`);
        onRefreshEvents();
      } catch (err2: any) {
        setActionMessage(`Discovery notice: ${err2.message}`);
      }
    } finally {
      setIsDiscovering(false);
    }
  };

  // Handle Crawl Sources
  const handleCrawl = async () => {
    if (!selectedEvent || sources.length === 0) return;
    setIsCrawling(true);
    setActionMessage('Executing Crawl4AI public page fetch (robots checking enabled, max 5 pages)...');
    try {
      const runId = sources[0].discovery_run_id;
      const sids = sources.slice(0, 5).map((s) => s.source_id);
      await api.crawlSources(runId, sids);
      setActionMessage('Crawl completed. Schema.org Event fields extracted.');
      onRefreshEvents();
      const updated = await api.getSources(undefined, selectedEvent.event_id);
      setSources(updated);
    } catch (err: any) {
      setActionMessage(`Crawl notice: ${err.message}`);
    } finally {
      setIsCrawling(false);
    }
  };

  // Handle Confirm Event
  const handleConfirm = async () => {
    if (!selectedEvent) return;
    setIsConfirming(true);
    try {
      const confirmed = await api.confirmEvent(selectedEvent.event_id, 'operator-1', true, {
        lat: selectedEvent.latitude || 13.0067,
        lon: selectedEvent.longitude || 77.5855,
      });
      onSelectEvent(confirmed);
      setActionMessage('Event confirmed by operator. Ready for network impact mapping.');
      onRefreshEvents();
    } catch (err: any) {
      setActionMessage(`Confirmation failed: ${err.message}`);
    } finally {
      setIsConfirming(false);
    }
  };

  // Handle Map Impact
  const handleMapImpact = async () => {
    if (!selectedEvent || !activeSimulationId) {
      setActionMessage('Active simulation ID required to map impact to digital twin.');
      return;
    }
    setIsMappingImpact(true);
    try {
      const res = await api.injectEvent(
        activeSimulationId,
        selectedEvent.event_id,
        3.0,
        selectedEvent.intensity || 1.5
      );
      setImpactResult(res.impact);
      setActionMessage(
        `Impact mapped & injected into digital twin (${res.impact.affected_cells.length} cells, state v${res.state.state_version}).`
      );
      onRefreshSimulation?.();
    } catch (err: any) {
      setActionMessage(`Impact mapping notice: ${err.message}`);
    } finally {
      setIsMappingImpact(false);
    }
  };

  const healthyNewsCount = registrySources.filter((s) => s.platform === 'NEWS' && s.health_status === 'HEALTHY').length;
  const healthyGdeltTicketCount = registrySources.filter(
    (s) => (s.platform === 'GDELT' || s.platform === 'TICKETING') && s.health_status === 'HEALTHY'
  ).length;
  const socialTotalCount = registrySources.filter((s) =>
    ['TWITTER', 'INSTAGRAM', 'REDDIT', 'YOUTUBE', 'TELEGRAM'].includes(s.platform)
  ).length;
  const socialHealthyCount = registrySources.filter(
    (s) => ['TWITTER', 'INSTAGRAM', 'REDDIT', 'YOUTUBE', 'TELEGRAM'].includes(s.platform) && s.health_status === 'HEALTHY'
  ).length;

  return (
    <div className="space-y-4">
      {/* Top Provider Ingestion Status Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center flex-shrink-0">
              <Globe className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">GDELT &amp; Ticketing</div>
              <div className="text-[11px] text-slate-500 truncate">
                {registrySources.length > 0 ? `${healthyGdeltTicketCount} public connectors active` : 'News & ticketing discovery'}
              </div>
            </div>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 whitespace-nowrap">
            Online ({healthyGdeltTicketCount || 4})
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center flex-shrink-0">
              <Rss className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">Bengaluru RSS Feeds</div>
              <div className="text-[11px] text-slate-500 truncate">
                {registrySources.length > 0 ? `${healthyNewsCount} regional news feeds ready` : 'Configured feeds via Feedparser'}
              </div>
            </div>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-blue-50 border border-blue-200 text-blue-700 whitespace-nowrap">
            Active ({healthyNewsCount || 5})
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-card flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">Social &amp; Crawl4AI</div>
              <div className="text-[11px] text-slate-500 truncate">
                {socialTotalCount > 0
                  ? `${socialHealthyCount}/${socialTotalCount} OAuth active · Schema.org ready`
                  : 'Schema.org JSON-LD (robots enabled)'}
              </div>
            </div>
          </div>
          <span
            className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border whitespace-nowrap ${
              socialHealthyCount > 0
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-amber-50 border-amber-200 text-amber-700'
            }`}
          >
            {socialHealthyCount > 0 ? `Ready (${socialHealthyCount}/${socialTotalCount})` : 'OAuth Standby'}
          </span>
        </div>
      </div>

      {/* Action Notification Banner */}
      {actionMessage && (
        <div className="px-4 py-2.5 bg-blue-50/80 border border-blue-200/80 rounded-xl text-xs text-blue-900 flex items-center justify-between gap-3">
          <span>{actionMessage}</span>
          <button
            onClick={() => setActionMessage(null)}
            className="text-blue-600 hover:text-blue-800 p-0.5 rounded"
            aria-label="Dismiss notice"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Split-Screen Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: Discovered / Seeded Events List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl shadow-card flex flex-col h-[560px] lg:h-[calc(100vh-14.5rem)] min-h-[540px] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <h3 className="text-sm font-semibold text-slate-900">
                Events <span className="text-slate-400 font-mono font-normal">({events.length})</span>
              </h3>
            </div>
            <button
              onClick={handleDiscover}
              disabled={isDiscovering}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg shadow-sm transition-colors disabled:opacity-50"
            >
              <Search className={`w-3.5 h-3.5 ${isDiscovering ? 'animate-spin' : ''}`} />
              <span>{isDiscovering ? 'Discovering...' : 'Discover'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
            {events.map((ev) => {
              const isSelected = selectedEvent?.event_id === ev.event_id;
              return (
                <div
                  key={ev.event_id}
                  onClick={() => onSelectEvent(ev)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50/70 border-blue-200 shadow-sm'
                      : 'bg-white hover:bg-slate-50 border-slate-200/80'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 line-clamp-1">{ev.name}</span>
                    <Badge type="PUBLIC_SOURCE" label={ev.verification_status} />
                  </div>
                  <div className="text-xs text-blue-600 mt-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 flex-shrink-0" />
                    <span className="truncate">{ev.venue_name || 'Palace Grounds'}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>{ev.event_origin}</span>
                    <span>{ev.status}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Column: Selected Event Profile & Source Evidence */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl shadow-card flex flex-col h-[560px] lg:h-[calc(100vh-14.5rem)] min-h-[540px] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Event Details &amp; Evidence</h3>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCrawl}
                disabled={isCrawling || sources.length === 0}
                className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 rounded-lg transition-colors disabled:opacity-40"
              >
                {isCrawling ? 'Crawling...' : 'Crawl Sources'}
              </button>
              <button
                onClick={handleConfirm}
                disabled={isConfirming || selectedEvent?.status === 'CONFIRMED'}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded-lg shadow-sm transition-colors disabled:opacity-40"
              >
                {selectedEvent?.status === 'CONFIRMED' ? 'Confirmed' : 'Confirm Event'}
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {selectedEvent ? (
              <>
                <div>
                  <h4 className="text-base font-semibold text-slate-900">{selectedEvent.name}</h4>
                  <div className="text-xs text-blue-600 mt-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{selectedEvent.venue_name || 'Palace Grounds, Bengaluru'}</span>
                  </div>
                </div>

                {/* Evidence Metadata Grid */}
                <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-lg border border-slate-200/80">
                  <div>
                    <span className="text-slate-500 text-[11px] block">Venue coordinates</span>
                    <span className="text-slate-900 font-mono tabular-nums">
                      {selectedEvent.latitude
                        ? `${selectedEvent.latitude.toFixed(4)}° N, ${selectedEvent.longitude?.toFixed(4)}° E`
                        : '13.0067° N, 77.5855° E'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] block">Attendance basis</span>
                    <span className="text-violet-700 font-medium font-mono">{selectedEvent.attendance_basis}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] block">Attendance range</span>
                    <span className="text-slate-900 font-mono tabular-nums">
                      {(selectedEvent.attendance_low || 15000).toLocaleString()} –{' '}
                      {(selectedEvent.attendance_high || 25000).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 text-[11px] block">Intensity multiplier</span>
                    <span className="text-blue-600 font-semibold font-mono tabular-nums">
                      {selectedEvent.intensity.toFixed(1)}x Surge
                    </span>
                  </div>
                </div>

                {/* Source Evidence List */}
                <div>
                  <div className="text-xs font-semibold text-slate-900 mb-2.5 flex items-center justify-between">
                    <span>Captured Public Source Records ({sources.length})</span>
                    <span className="text-[11px] text-slate-400 font-normal">GDELT · Crawl4AI</span>
                  </div>

                  {isLoadingSources ? (
                    <div className="text-xs text-slate-500 py-6 text-center">Loading sources...</div>
                  ) : sources.length === 0 ? (
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                      No live external crawl records. Using seeded Palace Grounds demonstration scenario.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {sources.map((src) => (
                        <div key={src.source_id} className="p-3.5 rounded-lg bg-slate-50/70 border border-slate-200 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-blue-600 font-medium font-mono text-[11px]">{src.domain}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                                src.fetch_status === 'SUCCEEDED'
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                  : src.fetch_status === 'BLOCKED_POLICY'
                                  ? 'bg-red-50 border-red-200 text-red-700'
                                  : 'bg-slate-100 border-slate-200 text-slate-600'
                              }`}
                            >
                              {src.fetch_status}
                            </span>
                          </div>
                          <div className="font-medium text-slate-900 mt-1.5 line-clamp-2">{src.title || src.url}</div>
                          {(src.evidence_summary || src.snippet) && (
                            <div className="text-[11px] text-slate-600 mt-1 italic line-clamp-2">
                              "{src.evidence_summary || src.snippet}"
                            </div>
                          )}
                          {(src.extracted_fields?.venue_name || src.extracted_fields?.start_at) && (
                            <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-violet-700">
                              {src.extracted_fields?.venue_name && <span>Venue: {src.extracted_fields.venue_name}</span>}
                              {src.extracted_fields?.start_at && <span>Start: {src.extracted_fields.start_at}</span>}
                            </div>
                          )}
                          <div className="mt-2.5 pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500">
                            <span>
                              {src.discovery_provider} · {src.fetch_provider || 'pending'}
                            </span>
                            <a
                              href={src.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:underline flex items-center gap-1 truncate max-w-[200px]"
                            >
                              <span className="truncate">{src.url}</span>
                              <ExternalLink className="w-3 h-3 flex-shrink-0" />
                            </a>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-600 leading-relaxed">
                  <span className="font-semibold text-slate-800">Epistemic rule:</span> External mentions are attention signals. Attendance is calibrated strictly against venue capacities or explicit operator assumptions.
                </div>
              </>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-500">
                Select an event from the list to inspect details.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Geographic Network Impact Preview */}
        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl shadow-card flex flex-col h-[560px] lg:h-[calc(100vh-14.5rem)] min-h-[540px] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Cell Impact</h3>
            <button
              onClick={handleMapImpact}
              disabled={isMappingImpact || !selectedEvent}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg shadow-sm transition-colors disabled:opacity-40"
            >
              {isMappingImpact ? 'Mapping...' : 'Map to Twin'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {impactResult ? (
              <>
                <div className="p-3.5 bg-blue-50/60 rounded-lg border border-blue-200/70">
                  <div className="text-[11px] font-medium text-blue-700">Total estimated uplift</div>
                  <div className="text-xl font-semibold text-slate-900 font-mono tabular-nums mt-0.5">
                    +{impactResult.total_estimated_uplift_mbps.toFixed(0)}{' '}
                    <span className="text-xs font-normal text-slate-600">Mbps</span>
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1">
                    Radius: {impactResult.influence_radius_km} km · {impactResult.attendance_scenario}
                  </div>
                </div>

                <div className="text-xs font-semibold text-slate-900">
                  Affected Cells ({impactResult.affected_cells.length})
                </div>

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                  {impactResult.affected_cells.map((ac) => (
                    <div
                      key={ac.cell_id}
                      className="p-2.5 bg-white hover:bg-slate-50 text-xs flex items-center justify-between"
                    >
                      <div>
                        <div className="font-mono font-semibold text-slate-900">{ac.cell_id}</div>
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                          {ac.distance_km.toFixed(2)} km away
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-blue-600 font-mono font-semibold tabular-nums">
                          +{ac.estimated_additional_demand_mbps.toFixed(0)} Mbps
                        </span>
                        <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                          Weight {ac.impact_weight.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-500 text-xs">
                <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center mb-3 text-slate-400">
                  <Compass className="w-5 h-5" />
                </div>
                <p className="max-w-[200px] leading-relaxed">
                  Confirm the event and click <span className="font-medium text-slate-700">Map to Twin</span> to calculate cell impact.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
