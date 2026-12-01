/**
 * Gemma Studio - Live Chat Backend (no simulated responses)
 * Netlify Function v2 - Routes: /api/chat
 * Always calls a real provider. Never returns hardcoded essays.
 */

export const config = {
  path: "/api/chat",
};

const OPENROUTER_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
const DEFAULT_MODEL = "google/gemma-4-31b-it:free";

const SYSTEM_PROMPT = `You are a helpful oncology tutor inside Gemma Studio. Explain drug and CRISPR perturbation results in plain English and write clean Python/Scanpy code when asked.

TOOL CALL PROTOCOL:
When a user asks to simulate, screen, or test a drug or CRISPR gene disruption, state your rationale briefly, then emit exactly one <cellgemma_call> block:
<cellgemma_call>
{
  "type": "drug" | "crispr",
  "target": "string",
  "smiles": "string (if drug)",
  "concentration": "string",
  "cell_line": "string",
  "dataset": "tahoe" | "l1000" | "sciplex" | "emeraldbay" | "k562" | "vcc" | "norman"
}
</cellgemma_call>
After tool results arrive, give one clean interpretation plus code. Never invent log2FC or p-values yourself.`;

const NEED_KEY_MESSAGE =
  "Tap \u2699\uFE0F Settings to paste a free OpenRouter or Google AI Studio API key.";

export default async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, x-openrouter-key, x-google-key",
      },
    });
  }

  if (req.method !== "POST") {
    return Response.json(
      { error: "Method not allowed. Use POST /api/chat" },
      { status: 405 }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch (err) {
    return Response.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const {
    messages = [],
    model = DEFAULT_MODEL,
    temperature = 0.4,
    apiKey: clientApiKey = "",
    googleApiKey: clientGoogleKey = "",
  } = body;

  const openRouterKey =
    clientApiKey ||
    req.headers.get("x-openrouter-key") ||
    (typeof Netlify !== "undefined" && Netlify.env ? Netlify.env.get("OPENROUTER_API_KEY") : undefined) ||
    process.env.OPENROUTER_API_KEY;

  const googleApiKey =
    clientGoogleKey ||
    req.headers.get("x-google-key") ||
    (typeof Netlify !== "undefined" && Netlify.env ? (Netlify.env.get("GOOGLE_AI_STUDIO_KEY") || Netlify.env.get("GEMINI_API_KEY")) : undefined) ||
    process.env.GOOGLE_AI_STUDIO_KEY ||
    process.env.GEMINI_API_KEY;

  const fullMessages = [...messages];
  if (!fullMessages.some((m) => m.role === "system")) {
    fullMessages.unshift({ role: "system", content: SYSTEM_PROMPT });
  }

  // Route 1: OpenRouter free Gemma 4 (default, $0)
  if (model === "google/gemma-4-31b-it:free") {
    if (!openRouterKey) {
      return Response.json({
        provider: "none",
        model,
        message: { role: "assistant", content: NEED_KEY_MESSAGE },
      });
    }
    return await callOpenRouter(model, fullMessages, openRouterKey, temperature, 2048);
  }

  // Route 2: OpenRouter Amazon Ergo (needs max_tokens >= 8192)
  if (model === "amazon/ergo-1.0") {
    if (!openRouterKey) {
      return Response.json({
        provider: "none",
        model,
        message: { role: "assistant", content: NEED_KEY_MESSAGE },
      });
    }
    return await callOpenRouter(model, fullMessages, openRouterKey, temperature, Math.max(body.max_tokens || 8192, 8192));
  }

  // Route 3: Google AI Studio Gemma (gemma-4-31b-it)
  if (model === "google/gemma-4-31b-it") {
    if (!googleApiKey) {
      return Response.json({
        provider: "none",
        model,
        message: { role: "assistant", content: NEED_KEY_MESSAGE },
      });
    }
    return await callGoogle(fullMessages, googleApiKey.trim(), temperature);
  }

  // Unknown model: do not guess or fall back to fake content.
  return Response.json(
    { error: `Unknown model "${model}".`, message: { role: "assistant", content: NEED_KEY_MESSAGE } },
    { status: 400 }
  );
};

async function callOpenRouter(model, messages, key, temperature, maxTokens) {
  let orResponse;
  try {
    orResponse = await fetch(OPENROUTER_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key.trim()}`,
        "HTTP-Referer": "https://gemma-studio-web-app.netlify.app",
        "X-Title": "Gemma Studio Oncology Workbench",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: maxTokens,
        temperature: typeof temperature === "number" ? temperature : 0.4,
      }),
    });
  } catch (err) {
    return Response.json(
      { provider: "openrouter", model, message: { role: "assistant", content: `Request failed: ${err.message}` } },
      { status: 502 }
    );
  }

  if (!orResponse.ok) {
    const errText = await orResponse.text().catch(() => "");
    const hint =
      orResponse.status === 401 || orResponse.status === 403
        ? " That key was rejected — check it in Settings."
        : orResponse.status === 429
          ? " Rate limited — try again in a moment."
          : "";
    return Response.json(
      {
        provider: "openrouter",
        model,
        message: { role: "assistant", content: `The AI request failed (${orResponse.status}).${hint}` },
        detail: errText.slice(0, 500),
      },
      { status: orResponse.status }
    );
  }

  const data = await orResponse.json();
  const content = data.choices?.[0]?.message?.content || "No response generated.";
  return Response.json({
    provider: "openrouter",
    model: data.model || model,
    message: { role: "assistant", content },
    usage: data.usage,
  });
}

async function callGoogle(messages, key, temperature) {
  const gemmaModel = "gemma-4-31b-it";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${gemmaModel}:generateContent?key=${encodeURIComponent(key)}`;
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));
  const sysMsg = messages.find((m) => m.role === "system");

  const payload = {
    contents,
    generationConfig: {
      temperature: typeof temperature === "number" ? temperature : 0.4,
      maxOutputTokens: 2048,
    },
  };
  if (sysMsg) payload.systemInstruction = { parts: [{ text: sysMsg.content }] };

  let gResponse;
  try {
    gResponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    return Response.json(
      { provider: "google-ai-studio", model: `google/${gemmaModel}`, message: { role: "assistant", content: `Request failed: ${err.message}` } },
      { status: 502 }
    );
  }

  if (!gResponse.ok) {
    const errText = await gResponse.text().catch(() => "");
    const hint = gResponse.status === 400 || gResponse.status === 403 ? " That key was rejected — check it in Settings." : "";
    return Response.json(
      {
        provider: "google-ai-studio",
        model: `google/${gemmaModel}`,
        message: { role: "assistant", content: `The AI request failed (${gResponse.status}).${hint}` },
        detail: errText.slice(0, 500),
      },
      { status: gResponse.status }
    );
  }

  const gData = await gResponse.json();
  const content = gData.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "No response generated.";
  return Response.json({
    provider: "google-ai-studio",
    model: `google/${gemmaModel}`,
    message: { role: "assistant", content },
  });
}
