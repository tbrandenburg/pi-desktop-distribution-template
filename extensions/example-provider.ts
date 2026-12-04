// Native Pi extension example. Remove it if models.json is sufficient.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

export default function (pi: ExtensionAPI) {
  pi.registerProvider("local-ollama-extension", {
    baseUrl: "http://127.0.0.1:11434/v1",
    api: "openai-completions",
    apiKey: "ollama", // Local Ollama placeholder, not a credential.
    models: [{
      id: "qwen2.5:7b",
      name: "Local Qwen 2.5 (extension)",
      reasoning: false,
      input: ["text"],
      contextWindow: 32768,
      maxTokens: 4096,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    }],
  });
}
