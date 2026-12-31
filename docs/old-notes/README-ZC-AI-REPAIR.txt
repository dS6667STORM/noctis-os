ZC AI repair

The old in-page model adapter pointed at a separate Nook service and used hard-coded model IDs that were not a reliable live catalog. It has been replaced with OpenRouter's documented Chat Completions API and public model catalog.

To use an in-page model:
1. Open ZC AI.
2. Choose a model from the model picker. The picker loads available text models from OpenRouter; free endpoints are listed first when available.
3. Select a model and use the key icon to add an OpenRouter API key.
4. Send a message. Your key is stored in this browser's local storage only.

OpenRouter requires an API key even for models with free endpoints. Some models require credits, have provider rate limits, or do not accept image input. The app now reports common authentication, credit, rate-limit, and vision errors rather than silently falling back to the retired service.

ZC AI remains connected to the existing ZC chat service and requires a valid ZC session. Other AI websites (Gemini, Claude, ChatGPT, Grok, Perplexity, Copilot, DeepSeek, Pi, You.com, Poe, Meta AI, Character.AI) remain available from the AI hub and open through the browser app view. External sites may require their own sign-in and may restrict embedded/proxied browsing.

References:
- https://openrouter.ai/docs/api/api-reference/chat/create-a-chat-completion
- https://openrouter.ai/docs/api_reference/models
