import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-mc-owner-code",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const geminiKey = Deno.env.get("GEMINI_API_KEY")!;
  const ownerCode = Deno.env.get("MC_OWNER_CODE")!;
  if (!supabaseUrl || !serviceKey || !geminiKey || !ownerCode) {
    return json({ error: "Server configuration is incomplete. Set the required Edge Function secrets." }, 500);
  }

  let input: any;
  try { input = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const dbHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" };

  if (input.action === "get_config") {
    const r = await fetch(`${supabaseUrl}/rest/v1/mastercommerce_ai_config?id=eq.1&select=model,language,mode`, { headers: dbHeaders });
    if (!r.ok) return json({ error: "Could not load shared AI settings" }, 502);
    const rows = await r.json();
    return json({ config: rows[0] || { model: "gemini-2.5-flash", language: "Auto-detect", mode: "Normal tutoring" } });
  }

  if (input.action === "save_config") {
    if (req.headers.get("x-mc-owner-code") !== ownerCode) return json({ error: "Owner verification failed. Unlock /admin and try again." }, 403);
    const c = input.config || {};
    const allowedModels = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
    const allowedLanguages = ["Auto-detect", "English", "Tshivenda", "Sepedi", "Setswana", "isiZulu", "isiXhosa", "Sesotho", "siSwati", "itsonga", "Afrikaans"];
    const allowedModes = ["Normal tutoring", "Simple explanation", "University level", "Step-by-step", "Exam preparation", "Practice questions"];
    const config = {
      id: 1,
      model: allowedModels.includes(c.model) ? c.model : "gemini-2.5-flash",
      language: allowedLanguages.includes(c.language) ? c.language : "Auto-detect",
      mode: allowedModes.includes(c.mode) ? c.mode : "Normal tutoring",
      updated_at: new Date().toISOString(),
    };
    const r = await fetch(`${supabaseUrl}/rest/v1/mastercommerce_ai_config?on_conflict=id`, {
      method: "POST", headers: { ...dbHeaders, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(config),
    });
    if (!r.ok) return json({ error: "Could not save shared AI settings", detail: await r.text() }, 502);
    return json({ ok: true });
  }

  if (input.action === "ask") {
    const config = input.config || {};
    const allowedModels = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"];
    const model = allowedModels.includes(config.model) ? config.model : "gemini-2.5-flash";
    const system = `You are Mastercommerce, an educational tutor for Accounting, Economics, Mathematics, Business Studies and related school/university learning. Teach accurately and clearly, give worked steps when helpful, use South African examples and curricula when appropriate. Response language: ${String(config.language || "Auto-detect")}. Teaching mode: ${String(config.mode || "Normal tutoring")}. Keep continuity with the supplied conversation. Do not invent citations or facts; flag uncertainty. In practice mode, give questions and feedback.`;
    const contents = Array.isArray(input.history) ? input.history.slice(-12) : [{ role: "user", parts: [{ text: String(input.question || "") }] }];
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(geminiKey)}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.5, maxOutputTokens: 2048 } }),
    });
    if (!upstream.ok) return json({ error: `Gemini request failed (${upstream.status})`, detail: (await upstream.text()).slice(0, 500) }, upstream.status);
    return new Response(upstream.body, { status: 200, headers: { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" } });
  }
  return json({ error: "Unknown action" }, 400);
});
