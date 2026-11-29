MASTERCOMMERCE — GEMINI SHARED AI CODE

This package keeps the existing website files and uses the existing Supabase project configured in script.js:
https://rxqxkwqyozwiilqgkclo.supabase.co

It reuses the existing public.mastercommerce_ai_config table. It does not include SQL to create another table, bucket, database, or project. It does not modify question-paper storage.

FILES
- index.html
- script.js
- style.css
- supabase/functions/mastercommerce-ai/index.ts
- supabase/config.toml

IMPORTANT MODEL NOTE
The selector uses published Gemini API model IDs included in this code: gemini-3-flash-preview, gemini-3-pro-preview, gemini-2.5-flash, gemini-2.5-pro, and gemini-2.5-flash-lite. Model access and availability depend on the Google AI Studio project and can change. If Google retires or restricts a model, choose another available model.

DEPLOYMENT
1. Replace the existing website's index.html, script.js, and style.css with the files in this package.
2. Deploy supabase/functions/mastercommerce-ai/index.ts to the SAME Supabase project, with the function name exactly mastercommerce-ai.
3. In that project's Edge Function secrets, set:
   SUPABASE_URL = https://rxqxkwqyozwiilqgkclo.supabase.co
   SUPABASE_SERVICE_ROLE_KEY = the service-role key from this same project
   MC_OWNER_CODE = the same owner/admin verification code used by Mastercommerce
4. Do not put the service-role key or Gemini API key in script.js or share them in chat.
5. Open Mastercommerce, unlock owner mode, open Owner AI Settings, enter the Gemini API key, choose a model, and press Save for everyone.

DATABASE ASSUMPTION
This function expects the already-existing public.mastercommerce_ai_config table to have columns:
id (integer, single row id=1), model, language, mode, gemini_api_key, updated_at.
The prior SQL setup described in this conversation was run successfully. This package does not run or create database objects. If the actual existing table has different columns, deployment may succeed but save/load will return an error; do not create another table to work around it. Inspect the existing table schema instead.

STATUS
These are source files prepared for deployment. They are not deployed to Supabase or published to your website by this package.
