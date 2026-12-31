# AI integration

Gemini is optional. The demo has 14 seeded items and defaults to local parsing. To offer optional Gemini samples, set DEMO_AI_ENABLED=true together with AI_ENABLED and a server-side key. Every parse requires fresh consent. The server compares the message to four preset strings, requires an empty previous order and constructs a static synthetic menu with temporary identifiers. Tenant edits, free text, uploads, translations and previous notes are excluded from demo provider calls. Returned IDs map back to available products in the active restaurant. Confirm quantity and notes before sending. A normal restaurant can run without any AI credentials.

## Enabling Gemini

Set AI_ENABLED=true and GEMINI_API_KEY in the ignored root .env. Restart the Java process or recreate the backend container. Register a restaurant, add its menu and inspect AI usage. The browser never receives the key. Keep paid billing disabled and review data policies before sending any customer content.

The default model is gemini-3.5-flash-lite. Review the [official model card](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite), [pricing and eligibility](https://ai.google.dev/gemini-api/docs/pricing), [audio formats](https://ai.google.dev/gemini-api/docs/audio) and [structured output](https://ai.google.dev/gemini-api/docs/structured-output) for the project and region. Availability can change. No billing is provisioned.

## Interpretation

The provider adapter uses the Google generateContent endpoint with a server-only key header. Direct HTTP keeps the JSON schema, transient media and timeout behavior explicit. System instructions and customer content use separate fields. Menu context excludes prices. Validate required keys, extra properties, shapes and quantities, then verify menu identifiers, textual evidence and option names. Unknowns require review. Text failures return a clearly identified local result where possible. Audio and image failures surface errors.

The deterministic path normalizes Arabic letter forms, diacritics, Arabic and Western digits, names, aliases and common quantity words. It asks on ambiguous names, suggests nearby spellings and keeps prior cart lines for corrections. Full dialect coverage and every possible phrasing are outside the grammar. Re-enter the complete item when a terse follow-up is ambiguous. Review the original message and any allergy indication before confirmation.

## Media and privacy

The browser decodes supported WebM, MP3, OGG or WAV files using Web Audio and emits mono 16 kHz PCM WAV. Its sample count gives the server a duration check. The API accepts the canonical WAV only. The default limit is 120 seconds and 6 MiB, under a 10 MiB servlet limit. JPEG, PNG and WebP menu images must decode, match their content type and contain at most 16 million pixels. Editing an extraction changes a local draft until an operator confirms import.

Translation of common items and instructions uses a static five-language glossary. Other requests can send labels and notes to Gemini. Short translations up to 100 characters can be cached per tenant. Original instructions remain visible. Never infer allergy safety from the output.

Usage counts reserved operations, including failures. A 503 can trigger one separately charged retry for signed-in restaurants. Demo requests never retry. PostgreSQL serializes daily reservations on a shared row, then commits before the network call. Defaults are two attempts per demo session, ten demo attempts per Riyadh day and fifty attempts per day overall. The local parser takes over when text reservations run out. Provider errors and quota exhaustion are labelled separately. A matching short-lived server record links successful parsing to an order draft for analytics. The connect timeout is five seconds and the per-attempt request timeout defaults to 25 seconds. The configured default daily limit is 25 per restaurant. The application cannot guarantee provider costs or availability.

## Live acceptance checklist

With a test key and fictional data, parse a bilingual order, compare it with the local result, transcribe a short local clip, import a two-row photo draft and translate an unfamiliar note. Check usage after each action. Disable AI and confirm manual entry still works. The automated provider fixture exercises an HTTP success and timeout without contacting Google.

## Observed live results

The configured model returned HTTP 200 from Google’s model lookup and advertised generateContent. Live checks used a separate synthetic restaurant, with no customer data. The backend recorded successful validated responses with a matching model version and nonzero output token counts. No billing settings were changed.

| Input | Observed behavior |
| --- | --- |
| ابي ٣ شاورما دجاج بدون ثوم و٢ بيبسي | Gemini returned three chicken shawarmas without garlic and two Pepsis. The server calculated SAR 42.00. Without consent the same message returned local mode and no usage increment. |
| Synthetic Arabic speech | The first robotic clip gave incorrect words. A clearer 5.9-second synthetic voice clip produced أريد عصير برتقال وشاورما دجاج بدون ثوم and a two-item Gemini draft with the correct exclusion. |
| Bilingual PNG | Two editable rows appeared in Chromium. Chicken Shawarma was SAR 12 and Orange Juice was SAR 9. The draft was left unpublished. |
| Arabic instructions | Live English, Hindi, Urdu and Bengali responses preserved the no-garlic instruction after prompt and validation changes. |

![Live order review in the synthetic restaurant](screens/gemini-live.png)

Google rejected a nested array schema with too many decoder states. The adapter now sends a simpler schema and validates the 50-entry bound on the server. It skips thought parts and only accepts structured output. Translation revision 2 avoids reusing old entries that may contain phonetic renderings or missed exclusions. Server checks cover number preservation, scripts and selected ingredient restrictions. These checks cannot guarantee the meaning of every translation. Always confirm critical instructions, especially when the recording is unclear.

For a live check, use a registered restaurant with menu entries. In New order, explicitly consent to Gemini processing. Look for the Gemini badge in **Review order** after parsing. A local recovery warning, quota counter or enabled flag alone is insufficient proof of success. For the public demo only the optional predefined text flow can contact Gemini.
