// Supabase Edge Function: mastercommerce-ai
// Gemini API keys and service-role keys stay on the server.
// Public actions: get_config, chat
// Owner-only actions: admin_get, admin_update, admin_test (validated through the existing paper_delete RPC).

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MODEL_ALLOWLIST = new Set([
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-pro-preview",
]);

const DEFAULT_SYSTEM_INSTRUCTION =
  "You are Mastercommerce, an educational assistant. Explain clearly, adapt to the learner, show workings for Accounting and Mathematics, and acknowledge uncertainty.";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function cleanConfig(row: Record<string, unknown>) {
  return {
    model: String(row.model || "gemini-3.8-flash"),
    language: String(row.language || "Auto-detect"),
    mode: String(row.mode || "Simple"),
    systemInstruction: String(row.system_instruction || DEFAULT_SYSTEM_INSTRUCTION),
    temperature: Number(row.temperature ?? 0.65),
  };
}

function buildPrompt(question: string, history: unknown[]) {
  const safeHistory = Array.isArray(history) ? history.slice(-20) : [];
  const lines: string[] = [];
  for (const item of safeHistory) {
    if (!item || typeof item !== "object") continue;
    const role = (item as Record<string, unknown>).role === "assistant" ? "Mastercommerce" : "Learner";
    const text = String((item as Record<string, unknown>).text || "").slice(0, 12000);
    if (text) lines.push(`${role}: ${text}`);
  }
  lines.push(`Learner: ${question}`);
  lines.push("Mastercommerce:");
  return lines.join("\n\n");
}

async function getConfig(url: string, serviceKey: string) {
  const response = await fetch(
    `${url}/rest/v1/mastercommerce_ai_config?select=id,model,language,mode,system_instruction,temperature&id=eq.1`,
    {
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
    },
  );
  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`Could not read AI configuration (${response.status}): ${detail}`);
  }
  const rows = await response.json();
  if (!Array.isArray(rows) || !rows.length) {
    throw new Error("AI configuration is missing. Run the supplied SQL migration first.");
  }
  return cleanConfig(rows[0]);
}

async function verifyAdmin(
  code: string,
  url: string,
  anonKey: string,
) {
  if (!code || code.length > 512) throw new Error("Admin session is missing. Unlock /admin again.");
  const headers: Record<string, string> = {
    apikey: anonKey,
    "Content-Type": "application/json",
  };
  if (anonKey.startsWith("eyJ")) headers.Authorization = `Bearer ${anonKey}`;

  // This is the same server-side validation RPC already used by Mastercommerce's
  // existing Face ID/passcode administrator flow.
  const response = await fetch(`${url}/rest/v1/rpc/paper_delete`, {
    method: "POST",
    headers,
    body: JSON.stringify({ p_code: code, p_id: "__check__" }),
  });
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new Error("Admin verification failed. Unlock /admin again.");
    }
    throw new Error("Could not verify the administrator session using the existing Supabase admin check.");
  }
}

async function callGemini(
  config: ReturnType<typeof cleanConfig>,
  input: string,
  apiKey: string,
) {
  const modeInstructions: Record<string, string> = {
    Simple: "Explain simply using clear, basic English.",
    University: "Use appropriate university-level depth and terminology.",
    "Step-by-step": "Show a clear, numbered step-by-step solution.",
    Exam: "Use structured, concise, exam-ready answers and respect mark allocations.",
    Practice: "Teach interactively. Give hints and practice before revealing a full solution unless asked.",
    Explain: "Explain the reasoning, common misconceptions and why the answer works.",
  };
  const languageInstruction = config.language === "Auto-detect"
    ? "Detect the learner's language and respond in that language."
    : `Respond in ${config.language}.`;

  const response = await fetch("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      model: config.model,
      input,
      system_instruction: `${config.systemInstruction}\n\n${modeInstructions[config.mode] || ""}\n${languageInstruction}`,
      generation_config: { temperature: config.temperature },
      store: false,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || data?.message || `Gemini request failed (${response.status}).`;
    throw new Error(String(message).slice(0, 1000));
  }

  const output = (Array.isArray(data.steps) ? data.steps : [])
    .filter((step: Record<string, unknown>) => step.type === "model_output")
    .flatMap((step: Record<string, unknown>) => Array.isArray(step.content) ? step.content : [])
    .filter((part: Record<string, unknown>) => part.type === "text")
    .map((part: Record<string, unknown>) => String(part.text || ""))
    .join("\n")
    .trim();

  const answer = output || String(data.output_text || "").trim();
  if (!answer) throw new Error("Gemini returned no text. Please try again.");
  return answer;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") || "";
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") || "";

    if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE_KEY) {
      return json({ error: "Supabase Edge Function secrets are incomplete." }, 500);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return json({ error: "Invalid request body." }, 400);
    const action = String(body.action || "");

    if (action === "get_config") {
      const config = await getConfig(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      return json({ config });
    }

    if (action === "admin_get" || action === "admin_update" || action === "admin_test") {
      await verifyAdmin(String(body.adminCode || ""), SUPABASE_URL, SUPABASE_ANON_KEY);
      if (action === "admin_get") {
        const config = await getConfig(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
        return json({ config });
      }

      const submitted = body.config && typeof body.config === "object" ? body.config : {};
      const config = {
        model: String(submitted.model || "gemini-3.8-flash"),
        language: String(submitted.language || "Auto-detect"),
        mode: String(submitted.mode || "Simple"),
        system_instruction: String(submitted.systemInstruction || DEFAULT_SYSTEM_INSTRUCTION).slice(0, 20000),
        temperature: Number(submitted.temperature ?? 0.65),
      };

      if (!MODEL_ALLOWLIST.has(config.model)) return json({ error: "That Gemini model is not on the approved model list." }, 400);
      if (!Number.isFinite(config.temperature) || config.temperature < 0 || config.temperature > 1) {
        return json({ error: "Temperature must be between 0 and 1." }, 400);
      }
      if (!["Auto-detect", "English", "isiZulu", "isiXhosa", "Afrikaans", "Sepedi", "Sesotho", "Setswana", "siSwati", "Tshivenda", "itsonga", "isiNdebele", "South African Sign Language"].includes(config.language)) {
        return json({ error: "Unsupported response language." }, 400);
      }
      if (!["Simple", "University", "Step-by-step", "Exam", "Practice", "Explain"].includes(config.mode)) {
        return json({ error: "Unsupported teaching mode." }, 400);
      }

      if (action === "admin_test") {
        if (!GEMINI_API_KEY) return json({ error: "GEMINI_API_KEY is not configured in Supabase Edge Function secrets." }, 503);
        const answer = await callGemini(cleanConfig(config), "Reply with exactly: Mastercommerce AI connection successful.", GEMINI_API_KEY);
        return json({ answer });
      }

      const saveResponse = await fetch(
        `${SUPABASE_URL}/rest/v1/mastercommerce_ai_config?on_conflict=id`,
        {
          method: "POST",
          headers: {
            apikey: SUPABASE_SERVICE_ROLE_KEY,
            Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
            "Content-Type": "application/json",
            Prefer: "resolution=merge-duplicates,return=representation",
          },
          body: JSON.stringify({
            id: 1,
            ...config,
            updated_at: new Date().toISOString(),
          }),
        },
      );
      if (!saveResponse.ok) {
        const detail = await saveResponse.text();
        throw new Error(`Could not save central AI settings (${saveResponse.status}): ${detail}`);
      }
      const rows = await saveResponse.json();
      return json({ config: cleanConfig(Array.isArray(rows) && rows[0] ? rows[0] : config) });
    }

    if (action === "chat") {
      if (!GEMINI_API_KEY) return json({ error: "Mastercommerce AI is not configured yet. Please try again later." }, 503);
      const question = String(body.question || "").trim();
      if (!question || question.length > 12000) return json({ error: "Question must contain 1 to 12,000 characters." }, 400);
      const config = await getConfig(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
      const input = buildPrompt(question, Array.isArray(body.history) ? body.history : []);
      const answer = await callGemini(config, input, GEMINI_API_KEY);
      return json({ answer });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected AI service error.";
    return json({ error: message.slice(0, 1200) }, 500);
  }
});
