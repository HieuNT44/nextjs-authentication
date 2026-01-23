import { mistral, createMistral } from "@ai-sdk/mistral";

// Default model instance using environment variable MISTRAL_API_KEY
export const mistralModel = mistral("mistral-large-latest");

// Create custom Mistral instance with API key (optional, defaults to MISTRAL_API_KEY env var)
export function createMistralModel(
  modelId: string = "mistral-large-latest",
  apiKey?: string
) {
  if (apiKey) {
    const customMistral = createMistral({
      apiKey,
    });
    return customMistral(modelId);
  }
  return mistral(modelId);
}

// Available Mistral models
export const MISTRAL_MODELS = {
  LARGE: "mistral-large-latest",
  MEDIUM: "mistral-medium-latest",
  SMALL: "mistral-small-latest",
  PIXTRAL: "pixtral-large-latest",
  MINISTRAL_3B: "ministral-3b-latest",
  MINISTRAL_8B: "ministral-8b-latest",
} as const;

