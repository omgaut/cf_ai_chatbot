# Cloudflare AI Chat

LLM-powered chat on Cloudflare Workers using Workers AI (Llama 3.3), Durable Objects for memory, and a Pages UI with workflow/step visualization plus optional voice input.

## Architecture
- **LLM**: Workers AI (`DEFAULT_MODEL=@cf/meta/llama-3.3-8b-instruct`).
- **Workflow**: `WorkflowCoordinator` in `src/worker.ts` orchestrates memory fetch → prompt assembly → LLM call → memory writeback (steps returned to UI).
- **Memory/state**: Durable Object `ChatSession` stores rolling history; KV (`SESSION_INDEX`) keeps a minimal session index.
- **UI**: Static Pages assets in `pages/` (HTML/CSS/JS) for chat, workflow steps, memory panel, mic input, and text-to-speech.

## Prerequisites
- Node 18+ and npm
- Wrangler 3+: `npm i -g wrangler`
- Cloudflare account with Workers AI access
- A KV namespace for `SESSION_INDEX` (create via dashboard or `wrangler kv:namespace create "SESSION_INDEX"` and replace the id in `wrangler.toml`)

## Local development (try everything locally)
1. Install deps (only Wrangler is needed for this repo):  
   ```bash
   npm i -g wrangler
   ```
2. Start the combined dev server (serves Pages + Worker, with Durable Object storage persisted locally):  
   ```bash
   wrangler dev --local --persist
   ```
   - UI: open http://127.0.0.1:8787  
   - Worker APIs: http://127.0.0.1:8787/api/*
3. Optional quick API smoke test (after `wrangler dev` is running):  
   ```bash
   curl -X POST http://127.0.0.1:8787/api/session
   # => {"sessionId":"..."}

   curl -X POST http://127.0.0.1:8787/api/chat \
     -H "content-type: application/json" \
     -d '{"sessionId":"<id>","message":"Hello!"}'

   curl "http://127.0.0.1:8787/api/history?sessionId=<id>"
   ```
4. Voice input works in browsers that support `SpeechRecognition`; replies use `speechSynthesis` when available. On unsupported browsers it falls back to text-only.

## Deploying to Cloudflare
1. Ensure `wrangler.toml` bindings are set:
   - `AI` binding for Workers AI
   - `CHAT_SESSION` Durable Object
   - `SESSION_INDEX` KV (replace `dummy-kv-id` with your namespace)
   - `DEFAULT_MODEL` and `SYSTEM_PROMPT` vars as desired
2. Deploy:  
   ```bash
   wrangler deploy
   ```

## Worker bindings (wrangler.toml)
- `AI`: Workers AI binding
- `CHAT_SESSION`: Durable Object
- `SESSION_INDEX`: KV namespace id (replace placeholder)
- `DEFAULT_MODEL`, `SYSTEM_PROMPT`: runtime vars

## API surface
- `POST /api/session` → `{ sessionId }`
- `POST /api/chat` body `{ sessionId?, message }` → `{ sessionId, reply, steps }`
- `GET /api/history?sessionId=...` → `{ history }`
- `GET /api/health` → basic model info

## Customizing
- Swap the model via `DEFAULT_MODEL`.
- Tweak the system instructions with `SYSTEM_PROMPT`.
- Change memory window in `ChatSession` (`history.slice(-16)`).

## Prompts
See `PROMPTS.md` for AI prompts that showcase Cloudflare-specific design, ops, guardrails, and UX considerations.
