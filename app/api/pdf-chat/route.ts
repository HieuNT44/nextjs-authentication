import { mistral } from "@ai-sdk/mistral";
import { generateText } from "ai";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    
    // Support both formats: messages array (from useChat) or prompt string (from /api/generate)
    let prompt: string;
    
    if (body.prompt) {
      // Direct prompt format (like /api/generate)
      prompt = body.prompt;
    } else if (body.messages && Array.isArray(body.messages)) {
      // Messages array format (from useChat hook)
      // Get the last user message as prompt
      const userMessages = body.messages.filter((msg: { role: string }) => msg.role === "user");
      if (userMessages.length === 0) {
        return new Response("No user message found", { status: 400 });
      }
      const lastUserMessage = userMessages[userMessages.length - 1];
      
      // Extract text from message parts
      if (lastUserMessage.parts && Array.isArray(lastUserMessage.parts)) {
        const textParts = lastUserMessage.parts
          .filter((part: { type: string }) => part.type === "text")
          .map((part: { text: string }) => part.text);
        prompt = textParts.join("\n\n");
      } else if (lastUserMessage.content) {
        prompt = typeof lastUserMessage.content === "string" 
          ? lastUserMessage.content 
          : lastUserMessage.content.join("\n\n");
      } else {
        return new Response("Invalid message format", { status: 400 });
      }
    } else {
      return new Response("Prompt or messages array is required", { status: 400 });
    }

    if (!prompt || prompt.trim().length === 0) {
      return new Response("Prompt cannot be empty", { status: 400 });
    }

    const result = await generateText({
      model: mistral("mistral-large-latest"),
      prompt,
    });

    return Response.json({
      text: result.text,
      usage: result.usage,
    });
  } catch (error) {
    console.error("Error in PDF chat API:", error);
    return new Response(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Internal server error",
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }
    );
  }
}

