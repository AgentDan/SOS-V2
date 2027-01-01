# Architecture

Working name: sos. Each turn block lives in its own folder under `backend/blocks/`. The orchestrator in `backend/pipeline/` is the only place that knows the block list and which steps run for `text`, `answer` and `open`.

- CL-1 entry — `backend/blocks/cl-1-entry/`
- AI-1 dictionary — `backend/blocks/ai-1-dictionary/`
- AI-2 choose — `backend/blocks/ai-2-choose/` (stub)
- AI-3 threshold — `backend/blocks/ai-3-threshold/` (stub)
- DM-1 receive — `backend/blocks/dm-1-receive/`
- DM-2 remember — `backend/blocks/dm-2-remember/`
- NP-1 needs — `backend/blocks/np-1-needs/` (stub)
- DM-3 decide — `backend/blocks/dm-3-decide/` (stub)
- ST-1 what — `backend/blocks/st-1-what/` (stub)
- ST-2 where — `backend/blocks/st-2-where/` (stub)
- DM-4 conflict — `backend/blocks/dm-4-conflict/` (stub)
- SC-1 scene — `backend/blocks/sc-1-scene/`
- DM-5 next — `backend/blocks/dm-5-next/`
- DM-6 response — `backend/blocks/dm-6-response/`
- `backend/blocks/shared/` — helpers used by more than one block or by a block and the dialog service
- `backend/pipeline` — orchestrator, run-turn, packets, trace
- `backend/ai` — client and prompt files
- `backend/sessions` — session store
- `backend/config` — config
- `client` — Vite room is real; api, session, chat, summary, order are stubs
- `admin` — separate Vite admin app, served at `/admin/`
- `data` — empty JSON placeholders (stub)
- `runtime/clients` — reserved (stub)
- `tests/scenarios` — reserved (stub)
