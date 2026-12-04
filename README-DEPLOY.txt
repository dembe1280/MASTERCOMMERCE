MASTERCOMMERCE UPDATED WEBSITE FILES
===================================

CORE REPLACEMENTS
- index.html
- script.js
- style.css

NEW PUBLIC PAGES / SEARCH FILES
- study-guides.html
- calculator.html
- privacy.html
- terms.html
- robots.txt
- sitemap.xml
- ads.txt

DEPLOYMENT
1. Make a backup of the current website repository.
2. Replace the existing index.html, script.js and style.css with the updated versions.
3. Upload the seven new public/search files to the same website root folder.
4. Keep your existing business.js, manifest.json and icon.PNG files in that same root folder.
   The updated index still loads business.js and manifest.json and uses icon.PNG.
5. Confirm that each new page opens on the live domain.
6. Submit https://mastercommerce.site/sitemap.xml in Google Search Console.
7. Verify https://mastercommerce.site/ads.txt in a browser and confirm the publisher ID is correct.
8. Review all study-guide facts before publishing and have the Privacy Policy and Terms checked for your actual setup.

IMPORTANT OWNER ACTIONS
- The supplied project files did not contain a verified contact email. Add your real support/privacy email to privacy.html and terms.html before public launch.
- The Privacy Policy is a practical draft, not legal advice. Confirm actual Supabase, AI-provider, document-upload and AdSense data flows and obtain legal review for POPIA compliance.
- The current AI calls are made from the visitor's browser. A key returned to browser JavaScript or stored in client-side code can be inspected. Move provider calls to a server-side proxy / Supabase Edge Function and keep the provider key in server-side secrets before using a paid key publicly. The frontend-only files cannot make that key secret.
- ads.txt was created from the AdSense publisher ID in the supplied index.html. Check it against your AdSense account.
- No ad unit code was added to the chat. If Auto ads are enabled in AdSense, configure URL/placement exclusions so ads do not appear beside AI chat responses. Approval or earnings are not guaranteed.

PRESERVED BY REQUEST
- The viewport meta tag and existing zoom-prevention/touch gesture code were left unchanged. This means the pinch-zoom restriction remains, as requested.

TESTS TO RUN AFTER DEPLOYMENT
- Scientific: 0.1 + 0.2 = 0.3; 1.1 × 1.1 = 1.21; sin(180 DEG) = 0; tan(90 DEG) = Error.
- Scientific errors: sqrt(-4), 1 ÷ 0, ln(0), and 171! should show Error.
- Percentage: 200 + 10% = 220.
- TVM: PV=-10000, I/Y=10, N=5, P/Y=1, C/Y=1 => FV=16105.10.
- TVM: PV=-1000, FV=2000, N=10, P/Y=1, C/Y=1 => I/Y≈7.1773%.
- Loan: 100000, 12%, 5 years, 12 payments/year => payment≈2224.44; total interest≈33466.69; final displayed balance 0.00.
- Compound: 10000, 8%, 10 years, 12 compounding periods/year => 22196.40; with 500 contribution per period => 113669.42.
- Test laptop keyboard input, refresh to restore chat, Clear chat confirmation, Escape to close dialogs, and phone table scrolling.
