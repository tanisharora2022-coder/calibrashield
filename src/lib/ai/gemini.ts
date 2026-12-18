import { GoogleGenAI } from "@google/genai";
import {
  AIExtractionError,
  assertServerEnvironment,
  DEFAULT_AI_TIMEOUT_MS,
  normalizeProviderError,
  type AIProvider,
  type StructuredGenerationRequest,
} from "./provider";

const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export class GeminiProvider implements AIProvider {
  readonly name = "gemini" as const;
  private readonly model: string;

  constructor(options?: { model?: string }) {
    this.model =
      options?.model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL;
  }

  private getApiKey(): string | undefined {
    assertServerEnvironment();
    const key = process.env.GEMINI_API_KEY?.trim();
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
        message: "GEMINI_API_KEY is not configured.",
        provider: this.name,
        attempts: 0,
      });
    }

    const timeoutMs = request.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new Error(`Gemini request timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    try {
      const client = new GoogleGenAI({ apiKey });
      const response = await client.models.generateContent({
        model: this.model,
        contents: request.userPrompt,
        config: {
          systemInstruction: request.systemInstruction,
          temperature: request.temperature ?? 0,
          responseMimeType: "application/json",
          abortSignal: controller.signal,
        },
      });

      const text = response.text;
      if (typeof text !== "string" || text.trim().length === 0) {
        throw new AIExtractionError({
          code: "INVALID_JSON",
          message: "Gemini returned an empty response.",
          provider: this.name,
          attempts: 1,
        });
      }

      return text;
    } catch (error) {
      throw normalizeProviderError(error, this.name, 1);
    } finally {
      clearTimeout(timer);
    }
  }
}

export function createGeminiProvider(options?: {
  model?: string;
}): GeminiProvider {
  return new GeminiProvider(options);
}
