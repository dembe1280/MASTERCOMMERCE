# Mastercommerce AI centralisation upgrade

## What changed
- Replaced the public, direct-from-browser Gemini API key panel with an administrator-only AI Management button.
- Reuses the existing Mastercommerce `/admin` Face ID/passcode session.
- Routes learner AI requests through a Supabase Edge Function.
- Uses Google's Gemini Interactions API with `gemini-3.8-flash` by default.
- Stores the shared model, language, teaching mode, temperature and system instructions in a private Supabase table.
- The Gemini API key and Supabase service-role key remain server-side.

## Deploy steps
1. In Supabase SQL Editor, run:
   `supabase/migrations/202611290001_mastercommerce_ai_config.sql`
2. In Supabase Edge Function secrets, set:
   - `GEMINI_API_KEY` = your Google AI Studio API key
   - `SUPABASE_URL` = your existing Supabase project URL (usually already available)
   - `SUPABASE_ANON_KEY` = your project's anon key (usually already available)
   - `SUPABASE_SERVICE_ROLE_KEY` = your project's service-role key (usually already available)
   Never put the Gemini key or service-role key in `script.js`.
3. Add the `[functions.mastercommerce-ai] verify_jwt = false` section from `supabase/config-function-snippet.toml` to your existing `supabase/config.toml`. Do not overwrite other settings in that file.
4. Deploy the function named `mastercommerce-ai` from `supabase/functions/mastercommerce-ai/index.ts`.
5. Upload the updated `index.html`, `style.css` and `script.js` to the same website directory. The supplied HTML already references `script.js` and `style.css`.
6. Open Mastercommerce, type `/admin`, unlock with your existing Face ID/passcode flow, then select **AI management**.
7. Use **Test connection**, then **Save for everyone**.

## Important security notes
- Learners can call the public chat action, but cannot read or update the configuration table directly.
- The Edge Function verifies all administrator actions using the same `paper_delete` RPC already used by the current admin system.
- The Gemini key is stored as a Supabase Edge Function secret, not in the browser or database.
- Model/instruction updates are read centrally for each new learner request, so learners do not need to reinstall the app.
- Because the Edge Function is public for learner chat, configure sensible usage/billing limits in Google AI Studio and monitor usage. The existing administrator code should be strong and kept private.
