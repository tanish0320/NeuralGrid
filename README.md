# NeuralGrid

**AI-Driven Telecom Digital Twin, Event-Aware Multi-Horizon Demand Forecasting & Human-in-the-Loop RAN Orchestration Platform**

> **Showcased at Nokia Bangalore University Connect (NBUC) & Nokia Innovation Day**  
> Created and demonstrated as an end-to-end urban telecom operations prototype combining real-world public event intelligence, a deterministic 100-cell Bengaluru digital twin, multi-horizon ML forecasting, human-governed load splitting, counterfactual verification, and distributed TwinNode compute offload.

---

## Overview

### The Challenge
High-density urban events across Bengaluru—concerts, matches, rallies, and festivals—trigger localized cellular demand surges, packet queueing delays, and unserved traffic faster than reactive network alarms can respond.

### The NeuralGrid Solution
NeuralGrid closes the loop from **external public signals** to **verified network mitigation** before congestion cascades:

1. **Discover (`EventSense`)**: Ingests public web, GDELT, RSS, ticketing, and social event leads under a fail-closed SSRF/HTTPS policy, filters for crowd-surge relevance, corroborates across sources, and maps geospatial impact onto affected cell sectors.
2. **Simulate (`Network Twin`)**: Runs a deterministic 5-minute tick digital twin across 100 Bengaluru cells (`CELL-BLR-001` through `CELL-BLR-100`) enforcing strict mass conservation (`demand = served + queued + unserved`).
3. **Forecast (`ML + Queueing`)**: Predicts cell-level demand across 5, 15, 30, 60, and 120-minute horizons using XGBoost with `P10`/`P50`/`P90` uncertainty bounds and Kleinrock / M/M/1 queueing latency modeling.
4. **Orchestrate & Govern (`Prediction & Plans`)**: Generates constrained load-splitting plans (`<= 78%` destination fill cap, emergency cell safeguards) gated behind human-in-the-loop approval and state-version checks.
5. **Verify & Audit (`Verification` & `Governance`)**: Evaluates each intervention against a matched-seed baseline counterfactual replay and records every action in an append-only UTC SHA-256 audit ledger.
6. **Offload (`TwinNode Live Lab`)**: Distributes simulation and counterfactual compute batches across paired laptops (`NODE-TANISH`, `NODE-JUNAID`) over LAN/loopback while keeping physical host telemetry strictly separated from synthetic cellular KPIs.

---

## System Architecture

```mermaid
flowchart LR
    subgraph UI["Operations Console (apps/web)"]
        WEB["React 18 + TypeScript + Tailwind\n7 NOC Screens · Epistemic Badges"]
        MAP["Leaflet Bengaluru Geo Map\n& Cytoscape.js 100-Cell Graph"]
    end

    subgraph API["FastAPI Control Plane (apps/api)"]
        REST["REST API (/api/v1/*) & WS (/ws/live)"]
        DB["SQLite WAL (19 Tables)\n& Immutable UTC Audit Ledger"]
        POL["Fail-Closed URL / SSRF Policy"]
    end

    subgraph ENGINES["Core Intelligence & Twin Engines"]
        ES["EventSense Pipeline\nConnectors · Extraction · Resolution · Geo Impact"]
        TWIN["100-Cell Digital Twin (simulation/)\nNetworkX Topology · 5-Min Tick Engine"]
        ML["Multi-Horizon Forecaster (ml/traffic/)\nXGBoost (P10/P50/P90) + Kleinrock M/M/1"]
        PLAN["Constrained Load-Splitting Planner\n& Human Approval Lifecycle"]
        VER["Counterfactual Verification\nMatched-Seed Baseline vs Intervention"]
    end

    subgraph TWINNODE["TwinNode Distributed Execution (agents/twinnode)"]
        CTRL["Controller (NodeManager & TaskDispatcher)\nX-Node-Token Auth · Leases · SHA-256"]
        AGENTS["Remote Node Agents\nNODE-TANISH · NODE-JUNAID"]
    end

    UI <-->|REST + WebSocket| REST
    REST --> DB
    ES --> POL
    REST --> ES & TWIN & ML & PLAN & VER
    REST <--> CTRL
    CTRL <-->|Heartbeat & Task Dispatch| AGENTS
```

---

## Key Capabilities

### 1. 100-Cell Bengaluru Digital Twin
- **Topology**: 100 synthetic cells (`CELL-BLR-001`..`CELL-BLR-100`) connected via a NetworkX dependency graph (`seed=42`, average degree `4–6`) across Bengaluru zones.
- **Mass Conservation Invariant**: Every 5-minute deterministic simulation tick guarantees exact flow accounting:
  $$\text{demand} = \text{served} + \text{queued} + \text{unserved}$$
- **Fault Injection**: Supports live injection and clearing of `CELL_FAILURE` and `BACKHAUL_CONGESTION` faults to test network resilience.

### 2. EventSense Multi-Source Intelligence
- **Modular Connector Registry**: Supports `gdelt`, `rss_news`, `crawl4ai_web`, `ticketing`, and social adapters (`reddit`, `twitter`, `instagram`, `telegram`, `youtube`) under `apps/api/app/modules/event_intelligence/connectors/`.
- **Extraction & Crowd-Surge Relevance**: Schema.org JSON-LD extraction with bounded Markdown/text fallback, crowd-surge relevance filtering, and canonical event resolution with multi-domain corroboration (`SOURCE_DISCOVERED` → `CORROBORATED`).
- **Geospatial Event-to-Cell Impact**: Translates confirmed venue coordinates and attendance envelopes into sector-level traffic surge footprints.
- **Security & Demo Resilience**: Enforces HTTPS-only, domain-allowlist, DNS/private-IP blocking, and redirect validation (`core/url_policy.py`), plus an offline seeded demo scenario (`palace-grounds-demo`).

### 3. Multi-Horizon ML Demand & Queueing Latency Forecasting
- **Model**: Multi-horizon XGBoost regressor (`ml/traffic/xgb_multi_horizon.json`) producing `P10`/`P50`/`P90` uncertainty bounds across 5, 15, 30, 60, and 120-minute horizons.
- **Queueing Delay**: End-to-end simulated latency follows a Kleinrock / M/M/1 queueing delay curve with a soft-saturation cap at `250 ms`.
- **Benchmark Performance** (`ml/reports/multi_horizon_evaluation.md` — 58,500 samples, strict 80/20 chronological time-series split):

| Horizon | Persistence Baseline MAE | Trend Baseline MAE | XGBoost MAE | XGBoost RMSE | MAPE (%) | Improvement vs. Persistence |
|---|---:|---:|---:|---:|---:|---:|
| **5 min** | 14.26 Mbps | 15.13 Mbps | **14.18 Mbps** | 18.41 Mbps | 4.43% | **+0.5%** |
| **15 min** | 14.99 Mbps | 17.72 Mbps | **14.56 Mbps** | 18.88 Mbps | 4.49% | **+2.9%** |
| **30 min** | 17.81 Mbps | 22.91 Mbps | **14.68 Mbps** | 19.19 Mbps | 4.48% | **+17.6%** |
| **60 min** | 24.07 Mbps | 33.95 Mbps | **17.17 Mbps** | 22.87 Mbps | 5.07% | **+28.7%** |
| **120 min** | 36.85 Mbps | 57.30 Mbps | **20.57 Mbps** | 27.13 Mbps | 5.82% | **+44.2%** |

*(The initial single-horizon 15-minute traffic forecast prototype `xgb_traffic_model.json` achieved `17.76 Mbps` MAE vs. `84.15 Mbps` persistence MAE—a **78.9% error reduction**; see `ml/reports/experiment_results.md`.)*

### 4. Constrained Orchestration & Human-in-the-Loop Governance
- **Constrained Load-Splitting Optimizer**: Allocates overflow traffic across neighboring cells while respecting a `<= 78%` destination utilization ceiling and emergency cell protections, surfaced with an explainable `LoadSplittingJustificationPanel`.
- **Strict Governance Lifecycle**: Every generated action plan tracks `PENDING_APPROVAL`, `APPROVED`, `REJECTED`, `EXPIRED`, `STALE`, and `EXECUTED` states. Executing unapproved, rejected, expired, or stale-state-version plans is blocked server-side (`HTTP 409`).

### 5. Counterfactual Verification & Immutable Audit Trail
- **Matched-Seed Replay**: Compares the intervened simulation against an identical-seed unmitigated baseline over a configurable horizon to quantify recovered throughput, reduced queueing, and avoided unserved traffic.
- **UTC Audit Ledger**: Every simulation step, discovery run, event confirmation, plan decision, node state transition, and task completion is persisted with UTC timestamps and SHA-256 verification metadata.

### 6. TwinNode Distributed Execution Lab
- **Dual-Node Controller & Agents**: Coordinates `NODE-TANISH` and `NODE-JUNAID` over HTTP with constant-time `X-Node-Token` authentication, heartbeat leases, `STANDBY -> ACTIVATING -> ACTIVE` lifecycle transitions, and disconnect recovery.
- **Allowlisted Tasks**: Executes `traffic_batch`, `scenario_evaluation`, and `counterfactual_batch` with SHA-256 payload/result checksums.
- **Explicit Telemetry Separation**: Physical host metrics (CPU, RAM, ping RTT) are explicitly labeled `"PHYSICAL HOST TELEMETRY — NOT CELLULAR KPI"`.

### 7. NOC Operations Console (`apps/web`)
Seven dark-mode NOC screens built for clarity and operational accountability:
1. **Command Centre**: Live KPI ribbon, mass-conservation summary, Bengaluru geo map, and active incident spotlight.
2. **EventSense**: Multi-source discovery trigger, crawl inspection, crowd-surge filtering, operator confirmation, and geospatial cell-impact mapping.
3. **Network Twin**: Interactive Cytoscape.js 100-cell dependency graph, Leaflet Bengaluru map, 5-minute timeline scrubber, and fault injection controls.
4. **Prediction & Plans**: Multi-horizon P10/P50/P90 forecast curves, load-splitting justification panel, and human-in-the-loop approval modal.
5. **TwinNode Live Lab**: Side-by-side node health, lifecycle controls (`activate`/`standby`/`drain`), and distributed task dispatch.
6. **Verification**: Side-by-side counterfactual baseline vs. intervention impact comparison.
7. **Governance & Audit**: Append-only UTC audit trail with entity filtering and JSON payload inspector.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Backend & API** | Python 3.11+, FastAPI, Uvicorn, Pydantic v2, pydantic-settings, HTTPX, WebSockets, SQLite (WAL mode) |
| **Digital Twin & Graph** | NetworkX, deterministic 5-minute tick simulation engine |
| **Event Intelligence** | Crawl4AI, feedparser, BeautifulSoup4, GDELT DOC 2.0, Schema.org JSON-LD extractor |
| **Machine Learning** | XGBoost (`xgb_multi_horizon.json`, `xgb_traffic_model.json`), Kleinrock / M/M/1 queueing model |
| **Frontend Console** | React 18, TypeScript, Vite, Tailwind CSS, Leaflet, Cytoscape.js, Lucide React |
| **Distributed Agents** | FastAPI Node Agent, psutil (with Windows `ctypes` fallback), `X-Node-Token` auth, SHA-256 verification |
| **Testing & Tooling** | Pytest, pytest-asyncio, PowerShell operational runbooks (`infra/scripts/*.ps1`) |

---

## Repository Structure

```text
NeuralGrid/
├── apps/
│   ├── api/app/
│   │   ├── api/v1/                  # REST endpoints (networks, simulations, event_intelligence, events, predictions, plans, nodes, tasks, verification, audit)
│   │   ├── api/websocket.py         # /ws/live broadcast manager
│   │   ├── core/                    # SQLite WAL database, fail-closed url_policy, security, UTC audit logger, app state
│   │   ├── modules/
│   │   │   ├── data_generator/      # 100-cell Bengaluru network generator
│   │   │   ├── dependency_graph/    # NetworkX cell dependency graph builder
│   │   │   ├── digital_twin/        # Simulation engine & pluggable forecast/risk provider
│   │   │   ├── event_intelligence/  # Orchestrator, connectors, providers, extraction, normalization, resolution, relevance, geospatial
│   │   │   ├── governance/          # Plan approval & stale/expiry enforcement
│   │   │   ├── planner/             # Constrained load-splitting optimizer
│   │   │   ├── scenario_engine/     # Event demand projection
│   │   │   └── verification/        # Matched-seed counterfactual replay engine
│   │   ├── repositories/            # SQLite persistence repositories
│   │   └── schemas/                 # Canonical Pydantic v2 contracts
│   └── web/                         # React + TypeScript + Vite Operations Console (7 NOC screens)
├── agents/twinnode/
│   ├── controller/                  # NodeManager & TaskDispatcher
│   ├── node_agent/                  # FastAPI agent runtime, worker, host_metrics
│   └── tasks/                       # Allowlisted tasks (traffic_batch, scenario_evaluation, counterfactual_batch)
├── ml/
│   ├── traffic/                     # Feature contracts, training scripts, XGBoost models, queueing model, ForecastProvider adapters
│   └── reports/                     # Benchmark evaluation reports
├── simulation/                      # Standalone 100-cell seeding & deterministic tick engine
├── infra/scripts/                   # Windows PowerShell launchers, LAN check, smoke tests, and demo reset scripts
├── scripts/                         # Phase 5 audit & live ingestion validation scripts
├── docs/                            # Integration log & research documentation (dataset provenance, prediction definitions)
├── tests/                           # 14 Pytest unit & integration test modules
├── .env.example                     # Environment template
├── pyproject.toml                   # Python project & pytest configuration
├── requirements-backend.txt         # Control plane & backend dependencies
└── requirements-node-agent.txt      # Lightweight remote TwinNode agent dependencies
```

---

## Quick Start & Local Setup

### Prerequisites
- **Python 3.11+**
- **Node.js 18+** & **npm**

### 1. Configure Environment
Copy the example environment file:

```powershell
Copy-Item .env.example .env
```

> **Note on EventSense Allowlist:** `EVENTSENSE_ALLOWED_DOMAINS` is **fail-closed** by default (`replace-with-approved-domain-list` blocks live external crawls). Add comma-separated approved HTTPS domains to `.env` for live scraping, or keep `EVENTSENSE_ALLOW_SEEDED_FALLBACK=true` to demonstrate the built-in `palace-grounds-demo` scenario offline.

### 2. Install Dependencies

**Backend (Controller Laptop):**
```powershell
python -m pip install -r requirements-backend.txt
# Optional live EventSense & ML runtime packages:
python -m pip install crawl4ai==0.9.6 feedparser==6.0.14 beautifulsoup4 xgboost numpy pandas
```

**Frontend (`apps/web`):**
```powershell
cd apps/web
npm install
cd ../..
```

### 3. Run the Platform

**Terminal 1 — FastAPI Control Plane (`http://127.0.0.1:8000`):**
```powershell
.\infra\scripts\start-controller.ps1
# Or directly:
python -m uvicorn apps.api.app.main:app --host 0.0.0.0 --port 8000
```
- Swagger UI: `http://127.0.0.1:8000/docs`
- Health Check: `http://127.0.0.1:8000/health`

**Terminal 2 — NOC Operations Console (`http://127.0.0.1:5173`):**
```powershell
.\infra\scripts\start-web.ps1
# Or directly:
npm run dev --prefix apps/web
```

**Terminal 3 & 4 (Optional) — TwinNode Distributed Agents:**
```powershell
# Local Agent (NODE-TANISH)
.\infra\scripts\start-agent.ps1 -NodeId "NODE-TANISH" -ControllerUrl "http://127.0.0.1:8000" -NodeToken "dev-token-tanish" -AgentPort 8102

# Remote or Second Local Agent (NODE-JUNAID)
.\infra\scripts\start-agent.ps1 -NodeId "NODE-JUNAID" -ControllerUrl "http://127.0.0.1:8000" -NodeToken "dev-token-junaid" -AgentPort 8101
```

**Operational Scripts (`infra/scripts/`):**
- `check-lan.ps1` — Verify private LAN connectivity and firewall reachability between controller and remote agent
- `demo-smoke-test.ps1` — End-to-end live TwinNode task offload verification
- `demo-reset.ps1` — Reset simulation and demo state cleanly between runs

---

## API & WebSocket Summary

All REST endpoints are mounted under `/api/v1` with ISO-8601 UTC (`...Z`) timestamps:

| Domain | Key Endpoints |
|---|---|
| **System & Live Stream** | `GET /health`, `WS /ws/live` |
| **Network Twin** | `POST /api/v1/networks/seed`, `GET /api/v1/networks/current`, `GET /api/v1/networks/current/cells`, `GET /api/v1/networks/current/graph` |
| **Simulations** | `POST /api/v1/simulations`, `GET /api/v1/simulations/{id}/state`, `POST /api/v1/simulations/{id}/{step,start,pause,reset,events,faults}` |
| **EventSense** | `POST /api/v1/event-intelligence/{discover,crawl}`, `GET /api/v1/event-intelligence/{runs/{run_id},sources}`, `GET /api/v1/events`, `POST /api/v1/events/{id}/{confirm,impact}` |
| **Predictions & Plans** | `POST /api/v1/predictions/generate`, `GET /api/v1/predictions/{simulation_id}`, `POST /api/v1/plans/generate`, `POST /api/v1/plans/{plan_id}/{approve,reject,execute}` |
| **TwinNode** | `GET /api/v1/nodes`, `POST /api/v1/nodes/{node_id}/{activate,standby,drain}`, `POST /api/v1/tasks`, `GET /api/v1/tasks` |
| **Verification & Audit** | `POST /api/v1/verification/run`, `GET /api/v1/verification`, `GET /api/v1/audit` |

---

## Testing & Verification

Run the automated backend unit and integration suite (14 test modules under `tests/`):
```powershell
python -m pytest -v
```

Build and type-check the frontend production bundle:
```powershell
npm run build --prefix apps/web
```

---

## Epistemic Transparency & Safety Guarantees

NeuralGrid strictly distinguishes data provenance across the entire stack via UI epistemic badges and API schema metadata:
- **`[SYNTHETIC]`**: 100-cell Bengaluru radio topology, traffic simulation ticks, and counterfactual replays.
- **`[PUBLIC SOURCE]`**: Unverified or corroborated public leads from GDELT, RSS, and allowlisted web pages (never fabricated when fields are missing).
- **`[MODEL PREDICTION]`**: XGBoost multi-horizon forecasts (`P10`/`P50`/`P90`) and M/M/1 queueing latency estimates.
- **`[PHYSICAL HOST METRIC]`**: Real laptop CPU, RAM, and RTT telemetry reported by TwinNode agents.
- **`[SIMULATED ACTION]`**: Constrained load-splitting interventions applied only after explicit human-in-the-loop approval.

---

## Additional Documentation

- [Multi-Horizon ML Evaluation Report](ml/reports/multi_horizon_evaluation.md)
- [Baseline ML Experiment Results](ml/reports/experiment_results.md)
- [Dataset Provenance](docs/research/dataset_provenance.md)
- [Prediction Definitions](docs/research/prediction_definitions.md)
- [Backend Handover Guide](HANDOVER.md)
- [Frontend, ML & EventSense Integration Guide](Handover_Tanish.md)
