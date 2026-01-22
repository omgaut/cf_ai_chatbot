export interface Env {
  AI: Ai;
  DEFAULT_MODEL: string;
  SYSTEM_PROMPT: string;
  CHAT_SESSION: DurableObjectNamespace;
  SESSION_INDEX: KVNamespace;
}

type ChatMessage = { role: "user" | "assistant" | "system"; content: string; id: string; ts: number };

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/chat" && request.method === "POST") {
      return handleChat(request, env);
    }

    if (url.pathname === "/api/history" && request.method === "GET") {
      const sessionId = url.searchParams.get("sessionId");
      if (!sessionId) return new Response(JSON.stringify({ error: "sessionId required" }), { status: 400 });
      const stub = env.CHAT_SESSION.get(env.CHAT_SESSION.idFromName(sessionId));
      const history = await stub.fetch("https://do/session/history").then((r) => r.json());
      return new Response(JSON.stringify(history), { headers: { "content-type": "application/json" } });
    }

    if (url.pathname === "/api/session" && request.method === "POST") {
      return createSession(env);
    }

    if (url.pathname === "/api/health") {
      return new Response(JSON.stringify({ ok: true, model: env.DEFAULT_MODEL }), {
        headers: { "content-type": "application/json" },
      });
    }

    return new Response("Not Found", { status: 404 });
  },
};

async function createSession(env: Env): Promise<Response> {
  const sessionId = crypto.randomUUID();
  await env.SESSION_INDEX.put(sessionId, JSON.stringify({ created: Date.now() }));
  return new Response(JSON.stringify({ sessionId }), { headers: { "content-type": "application/json" } });
}

async function handleChat(request: Request, env: Env): Promise<Response> {
  const { sessionId, message } = await request.json<{ sessionId?: string; message: string }>();
  if (!message?.trim()) return new Response(JSON.stringify({ error: "Message required" }), { status: 400 });

  const id = sessionId || crypto.randomUUID();
  const stub = env.CHAT_SESSION.get(env.CHAT_SESSION.idFromName(id));

  const coordinator = new WorkflowCoordinator(env);
  const result = await coordinator.runConversation(stub, message);

  return new Response(
    JSON.stringify({
      sessionId: id,
      reply: result.reply,
      steps: result.steps,
    }),
    { headers: { "content-type": "application/json" } },
  );
}

class WorkflowCoordinator {
  constructor(private env: Env) {}

  async runConversation(stub: DurableObjectStub, userMessage: string) {
    const steps: string[] = [];
    steps.push("queue:fetch-memory");
    const memory = await stub.fetch("https://do/session/history").then((r) => r.json());

    steps.push("llm:prepare-prompt");
    const messages: ChatMessage[] = [
      { role: "system", content: this.env.SYSTEM_PROMPT, id: "system", ts: Date.now() },
      ...memory.history,
      { role: "user", content: userMessage, id: crypto.randomUUID(), ts: Date.now() },
    ];

    steps.push("llm:invoke");
    const aiResponse = await this.env.AI.run(this.env.DEFAULT_MODEL, {
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
      temperature: 0.4,
    });

    const reply = aiResponse.response ?? aiResponse;

    steps.push("queue:store-memory");
    await stub.fetch("https://do/session/history", {
      method: "POST",
      body: JSON.stringify({
        userMessage,
        assistantMessage: reply,
      }),
    });

    return { reply, steps };
  }
}

export class ChatSession {
  state: DurableObjectState;
  log: DurableObjectStorage;

  constructor(state: DurableObjectState) {
    this.state = state;
    this.log = state.storage;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname.endsWith("/history") && request.method === "GET") {
      const history = (await this.log.get<ChatMessage[]>("history")) ?? [];
      return new Response(JSON.stringify({ history }), { headers: { "content-type": "application/json" } });
    }

    if (url.pathname.endsWith("/history") && request.method === "POST") {
      const { userMessage, assistantMessage } = await request.json();
      const history = (await this.log.get<ChatMessage[]>("history")) ?? [];
      const now = Date.now();
      history.push({ role: "user", content: userMessage, id: crypto.randomUUID(), ts: now });
      history.push({ role: "assistant", content: assistantMessage, id: crypto.randomUUID(), ts: now + 1 });
      const trimmed = history.slice(-16); // keep recent context
      await this.log.put("history", trimmed);
      return new Response(JSON.stringify({ ok: true }), { headers: { "content-type": "application/json" } });
    }

    return new Response("Not found", { status: 404 });
  }
}
