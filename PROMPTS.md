## Architecture and patterns
- “Design a multi-tenant chat system on Cloudflare Workers where each tenant has an isolated Durable Object for memory and a KV index for session lookup. Explain how to shard DO names, handle eviction, and limit per-tenant AI spend using usage metadata.”
- “Given Workers AI Llama 3.3 and a `WorkflowCoordinator` in a Worker, propose a retry and timeout strategy that surfaces orchestration steps to the UI. Include how to fall back to a smaller model when tokens or latency exceed thresholds.”
- “Describe how to stream partial tokens from Workers AI to a Pages front-end over the WebSocket API in a Worker, while still persisting full turns in a Durable Object.”

## Observability and ops
- “Outline how to instrument this Worker with `ctx.waitUntil`, `console`, and Logpush to spot high error-rate sessions. Suggest metrics for LLM cost, cache hit rate, and DO storage growth.”
- “Recommend a load test plan for the Worker + DO + KV stack using `wrk` or `k6` against `wrangler dev --remote`, including limits to avoid abusing Workers AI.”

## Guardrails and product thinking
- “Draft a system prompt for a support bot that keeps answers concise, avoids hallucinating internal-only data, cites source when possible, and politely declines harmful requests. Include an example refusal.”
- “Propose a persona prompt for an onboarding guide that teaches new interns how to ship a Worker with durable state, then gives them a short checklist to deploy safely.”

## Voice and UX
- “Ask the AI to summarize the last 5 turns into a one-line status update for the memory sidebar, then offer a follow-up question. Return both the status and the suggested question.”
- “Request a short, upbeat voice-ready reply that avoids acronyms, aimed at screen readers and TTS.”

## Debugging help
- “Given an intermittent 1101 Durable Object storage error, ask the AI to enumerate likely causes and a stepwise triage plan specific to Cloudflare’s storage API.”
