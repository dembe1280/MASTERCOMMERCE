import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-mc-owner-code",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});
const allowedModels = [
  "gemini-3.8-flash", "gemini-3.7-flash", "gemini-3.6-flash", "gemini-3.5-flash",
  "gemini-3.5-flash-lite", "gemini-3.1-pro-preview", "gemini-3-flash-preview",
  "gemini-2.5-flash", "gemini-2.5-pro",
];

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const ownerCode = Deno.env.get("MC_OWNER_CODE");
  if (!supabaseUrl || !serviceKey || !ownerCode) {
    return json({ error: "Server configuration is incomplete. Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and MC_OWNER_CODE in this existing project's Edge Function secrets." }, 500);
  }
  let input: any;
  try { input = await req.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const dbHeaders = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" };
  const tableUrl = `${supabaseUrl}/rest/v1/mastercommerce_ai_config`;

  if (input.action === "get_config") {
    const r = await fetch(`${tableUrl}?id=eq.1&select=model,language,mode,gemini_api_key`, { headers: dbHeaders });
    if (!r.ok) return json({ error: "Could not load shared AI settings. Run the latest setup SQL in the existing Supabase project.", detail: (await r.text()).slice(0, 300) }, 502);
    const rows = await r.json();
    const row = rows[0] || {};
    return json({ config: { model: row.model || "gemini-3.8-flash", language: row.language || "Auto-detect", mode: row.mode || "Normal tutoring", configured: !!row.gemini_api_key } });
  }

  if (input.action === "save_config") {
    if (req.headers.get("x-mc-owner-code") !== ownerCode) return json({ error: "Owner verification failed. Unlock /admin and try again." }, 403);
    const c = input.config || {};
    const apiKey = typeof input.apiKey === "string" ? input.apiKey.trim() : "";
    if (apiKey && !/^AIza[\w-]{20,}$/.test(apiKey)) return json({ error: "That Gemini API key format does not look valid. Copy the API key from Google AI Studio and try again." }, 400);
    const current = await fetch(`${tableUrl}?id=eq.1&select=gemini_api_key`, { headers: dbHeaders });
    if (!current.ok) return json({ error: "Could not verify the existing AI configuration. Run the latest setup SQL first.", detail: (await current.text()).slice(0, 300) }, 502);
    const rows = await current.json();
    if (!apiKey && !rows[0]?.gemini_api_key) return json({ error: "Paste your Gemini API key before saving for everyone." }, 400);
    const config: Record<string, unknown> = {
      id: 1,
      model: allowedModels.includes(c.model) ? c.model : "gemini-3.8-flash",
      language: String(c.language || "Auto-detect"),
      mode: String(c.mode || "Normal tutoring"),
      updated_at: new Date().toISOString(),
    };
    if (apiKey) config.gemini_api_key = apiKey;
    const r = await fetch(`${tableUrl}?on_conflict=id`, {
      method: "POST", headers: { ...dbHeaders, Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify(config),
    });
    if (!r.ok) return json({ error: "Could not save shared AI settings.", detail: (await r.text()).slice(0, 400) }, 502);
    return json({ ok: true });
  }

  if (input.action === "ask") {
    const settings = await fetch(`${tableUrl}?id=eq.1&select=model,language,mode,gemini_api_key`, { headers: dbHeaders });
    if (!settings.ok) return json({ error: "Could not load shared AI configuration. Please contact the Mastercommerce owner." }, 502);
    const rows = await settings.json();
    const saved = rows[0];
    if (!saved?.gemini_api_key) return json({ error: "Gemini has not been connected yet. The owner must open /admin → Owner AI Settings and add the Gemini API key." }, 503);
    const model = allowedModels.includes(saved.model) ? saved.model : "gemini-3.8-flash";
    const system = `You are Mastercommerce, an educational tutor for Accounting, Economics, Mathematics, Business Studies and related school/university learning. Teach accurately and clearly, give worked steps when helpful, use South African examples and curricula when appropriate. Response language: ${String(saved.language || "Auto-detect")}. Teaching mode: ${String(saved.mode || "Normal tutoring")}. Keep continuity with the supplied conversation. Do not invent citations or facts; flag uncertainty. In practice mode, give questions and feedback.`;
    const contents = Array.isArray(input.history) ? input.history.slice(-12) : [{ role: "user", parts: [{ text: String(input.question || "") }] }];
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${encodeURIComponent(saved.gemini_api_key)}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.5, maxOutputTokens: 2048 } }),
    });
    if (!upstream.ok) return json({ error: `Gemini request failed (${upstream.status}).`, detail: (await upstream.text()).slice(0, 700), model }, upstream.status);
    return new Response(upstream.body, { status: 200, headers: { ...cors, "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" } });
  }
  return json({ error: "Unknown action" }, 400);
});
