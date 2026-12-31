ZC LOCAL AI — NO API KEYS / NO SIGN-IN (Xu Helper fixed build)

WebLLM (MLC) runs open-weight models fully on-device with WebGPU.
No API keys, no accounts, chats stay in the browser.

WHAT WAS FIXED
- Clearer error messages when WebGPU is missing (common on iPhone/iPad)
- Extra CDN fallback (esm.run → jsDelivr → unpkg) so the runtime is more likely to load
- Status text updated: “No API key · Runs on device · WebGPU + desktop recommended”
- Cleaner glass + accent polish on the AI page and overall Novix UI

HOW TO USE
1. Deploy the whole folder to HTTPS (Cloudflare Pages works)
2. Open ZC → AI
3. Pick the model (Qwen 2.5 0.5B is the light one)
4. First load downloads ~0.9–1 GB and caches it
5. Chat. Everything stays local.

IMPORTANT FOR iOS / MOBILE
Local AI needs real WebGPU + enough VRAM. Many iPhones still struggle or lack full support.
Best experience = desktop Chrome or Edge.
If you see “WebGPU unavailable” that is the browser/device limit, not a missing key.

MODELS INCLUDED
- Qwen2.5-0.5B-Instruct-q4f16_1-MLC  (recommended, lowest memory)

No OpenRouter / no API keys are used in this local path.
