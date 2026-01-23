import { mistral } from "@ai-sdk/mistral";
import { generateText } from "ai";
import { NextRequest } from "next/server";

export const runtime = "edge";

export async function POST(req: NextRequest) {
  try {
    const { prompt, modelId } = await req.json();

    if (!prompt) {
      return new Response("Prompt is required", { status: 400 });
    }

    const result = await generateText({
      model: mistral(modelId || "mistral-large-latest"),
      prompt,
    });

    // Fake source reference for PDF chat
    // Add source reference to response if it's a PDF-related question
    let responseText = result.text;
    const isPdfQuestion = prompt.toLowerCase().includes("tài liệu") || 
                          prompt.toLowerCase().includes("pdf") ||
                          prompt.toLowerCase().includes("sách") ||
                          prompt.toLowerCase().includes("chương");
    
    if (isPdfQuestion && !responseText.includes("trang")) {
      // Add fake source reference
      responseText += "\n\nNguồn tham khảo:\n+ Chương: Thế nào là đọc xong một cuốn sách - trang 29";
    }

    return Response.json({
      text: responseText,
      usage: result.usage,
    });
  } catch (error) {
    console.error("Error in generate API:", error);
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

