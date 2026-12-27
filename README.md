# TERRA | Student sustainability decision agent (AGENTRA 2K26)

A GIS-powered, human-reviewed soil conservation agent that helps planners allocate a constrained annual budget under rising treatment costs. Washington State land and soil datasets underpin the existing 3D map, soil digital twin, storm model and agricultural management simulation.

## Run locally
- Node.js 22+ and a WebGL2-compatible browser with floating-point render support.
- Run `npm start` in this folder, then open http://localhost:8795/?nointro.
- No API key is required for the local Chinese rule-based agent, GIS and optimization. Optional provider access is configured locally in Settings; never commit data/keys.json. Do not enter keys in a public demo. This is a local-only application: the HTTP server binds to 127.0.0.1, and must not be exposed using a reverse proxy, tunneling service, or public hosting. The public source bundle carries no provider credentials; each local user must supply their own credentials if they opt in.
- Run `npm test` for model, knapsack, agent-audit and mocked provider protocol tests. No external calls are made in these tests.

## New work during the contest
The prior TERRA implementation used a marginal-benefit convex-envelope heuristic. In discrete small-budget cases this incorrectly discarded affordable non-envelope treatments. This contest variant introduces:
- Exact multiple-choice knapsack for up to 9 management units; one or zero treatment choices per unit.
- Bounded hybrid for larger datasets: retain the legacy incumbent, consider every affordable single-action choice, then feasible per-unit improvements. Calculate and display the theoretical gap, not an accuracy claim.
- Cost-stress audit with a 0–50% uniform treatment price increase and fixed hard annual budget. Compare nominal and stressed allocations without mutating the current map. The tool verifies worst-case spend and shows the recommended nominal cap.
- New deterministic agent tool audit_plan_budget, available via local natural-language rules and provider tool calling. Stale storm input is rejected; it must not silently run or apply a plan. User can manually adjust the budget then re-run the integrated storm model.
- User-specified zero or small budgets are now honored instead of clamped to 2% of maximum.

## Reproducible evidence
- 300 seeded seven-unit cases: exact optimum in all 300; worst-case ratio 100.0% versus prior 0.0%.
- 1,500 synthetic units: 99.993% of computed fractional theoretical upper bound. No claim of real-world accuracy.
- Stress example: $58 budget; nominal optimizer predicts 90 model tonnes avoided; +15% cost scenario selects a feasible $33.35 action, 40 model tonnes avoided. Pure synthetic test, not geographical observations.
- Read-only audit tests: budget guard, cost stress, output and tool event behavior; model test uses bundled data; provider test uses local mock services.
- Existing scientific limitation: the storm simulation is not calibrated against real events; uniform price stress does not cover differential price or rainfall uncertainty; additive benefits ignore spatial interactions; rerun entire storm scenario and seek local field confirmation. Annual costs are compared with one event's simulated sediment loss; they are not annual sediment benefits.

## Contributions and AI disclosure
- Original TERRA project: entrant-confirmed original work of Chen Chaowei (陈朝炜), Huazhong Agricultural University. Pre-existing work is not claimed as hackathon-created.
- Contest-specific code, tests and documentation: generated with assistance from OpenAI ChatGPT (Dot), under entrant direction. Entrant must review and be able to reproduce, explain and disclose the assistance. No other teammate claimed.
- Optional external language-model runtime is a configurable provider choice; the tested contest feature is deterministic and does not depend on any particular API.

## Official submission checklist (not submitted)
Rules: https://agentra-2k26.devpost.com/rules ; dates: https://agentra-2k26.devpost.com/details/dates . Verify individual eligibility and current requirements before registering. Student eligibility applies. Prepare a public repository only after entrant review and explicit submission workflow; review the data attribution and third-party notices before publication. See 说明.md for data sources, model methods and limitations. Never include local credentials. Required deliverables include project description, source/setup, truthful 2–5-minute demo, PPT/PDF and contributions.

## Public-source edition
This edition replaces all original satellite backdrops with generated DEM terrain shading. The display layer is now labeled 地形底图 (terrain background), not satellite imagery; the underlying analytical datasets remain unchanged. See DATA_ATTRIBUTION.md and public/vendor/licenses. Processed datasets are already bundled; optional pipeline reconstruction requires public source data, Python GIS dependencies and cache preparation. No license for the original application code is granted or implied by this competition source release.
