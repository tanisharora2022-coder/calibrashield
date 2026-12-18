import {
  AIExtractionError,
  assertServerEnvironment,
  DEFAULT_AI_TIMEOUT_MS,
  normalizeProviderError,
  type AIProvider,
  type StructuredGenerationRequest,
} from "./provider";

const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_GROQ_MODEL = "llama-3.3-70b-versatile";

interface GroqChatCompletionResponse {
  choices?: Array<{
    message?: {
      content?: string | null;
    };
  }>;
}

export class GroqProvider implements AIProvider {
  readonly name = "groq" as const;
  private readonly model: string;

  constructor(options?: { model?: string }) {
    this.model = options?.model ?? process.env.GROQ_MODEL ?? DEFAULT_GROQ_MODEL;
  }

  private getApiKey(): string | undefined {
    assertServerEnvironment();
    const key = process.env.GROQ_API_KEY?.trim();
    return key && key.length > 0 ? key : undefined;
  }

  isConfigured(): boolean {
    return Boolean(this.getApiKey());
  }

  async generateStructuredJson(
    request: StructuredGenerationRequest
  ): Promise<string> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new AIExtractionError({
        code: "MISSING_API_KEY",
        message: "GROQ_API_KEY is not configured.",
        provider: this.name,
        attempts: 0,
      });
    }

    const timeoutMs = request.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new Error(`Groq request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    try {
      const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: request.temperature ?? 0,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: request.systemInstruction },
            { role: "user", content: request.userPrompt },
          ],
        }),
        signal: controller.signal,
      });

      if (response.status === 429) {
        throw new AIExtractionError({
          code: "RATE_LIMITED",
          message: "Groq rate limit exceeded (HTTP 429).",
          provider: this.name,
          attempts: 1,
        });
      }

      if (!response.ok) {
        throw new AIExtractionError({
          code: "PROVIDER_ERROR",
          message: `Groq API returned HTTP ${response.status}.`,
          provider: this.name,
          attempts: 1,
        });
      }

      let payload: GroqChatCompletionResponse;
      try {
        payload = (await response.json()) as GroqChatCompletionResponse;
      } catch {
        throw new AIExtractionError({
          code: "INVALID_JSON",
          message: "Groq API response envelope was not valid JSON.",
          provider: this.name,
          attempts: 1,
        });
      }

      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== "string" || content.trim().length === 0) {
        throw new AIExtractionError({
          code: "INVALID_JSON",
          message: "Groq returned an empty message payload.",
          provider: this.name,
          attempts: 1,
        });
      }

      return content;
    } catch (error) {
      throw normalizeProviderError(error, this.name, 1);
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createGroqProvider(options?: { model?: string }): GroqProvider {
  return new GroqProvider(options);
}
