// Utility functions for parsing PDF sources from AI responses

export interface PDFSource {
  chapter?: string;
  page: number;
  text: string; // Original text that was matched
}

/**
 * Parse sources from AI response text
 * Format: "Chương: [chapter name] - trang [page number]"
 * Example: "Chương: Thế nào là đọc xong một cuốn sách - trang 29"
 * Also supports "Nguồn tham khảo:" section
 */
export function parseSourcesFromText(text: string): {
  content: string;
  sources: PDFSource[];
} {
  const sources: PDFSource[] = [];
  
  // Check for "Nguồn tham khảo:" section
  const sourceSectionPattern = /Nguồn tham khảo:\s*\n((?:[+\-•]\s*.+\n?)+)/i;
  const sourceSectionMatch = text.match(sourceSectionPattern);
  
  if (sourceSectionMatch) {
    const sourceSection = sourceSectionMatch[1];
    // Remove the source section from content
    const contentWithoutSection = text.replace(sourceSectionPattern, "").trim();
    
    // Parse individual sources from the section
    // Pattern: "+ Chương: [chapter] - trang [page]" or "+ trang [page]"
    const sourceLinePattern = /[+\-•]\s*(?:Chương:\s*([^-]+)\s*-\s*)?trang\s*(\d+)/gi;
    let lineMatch;
    
    while ((lineMatch = sourceLinePattern.exec(sourceSection)) !== null) {
      const chapter = lineMatch[1]?.trim();
      const page = parseInt(lineMatch[2], 10);
      
      if (page > 0) {
        sources.push({
          chapter,
          page,
          text: lineMatch[0].replace(/^[+\-•]\s*/, ""),
        });
      }
    }
    
    return {
      content: contentWithoutSection,
      sources,
    };
  }
  
  // Fallback: search for sources anywhere in text
  const sourcePattern = /(?:Chương:\s*([^-]+)\s*-\s*)?trang\s*(\d+)/gi;
  const foundSources = new Set<string>();
  let match;
  
  while ((match = sourcePattern.exec(text)) !== null) {
    const chapter = match[1]?.trim();
    const page = parseInt(match[2], 10);
    const sourceKey = `${chapter || ""}-${page}`;
    
    if (page > 0 && !foundSources.has(sourceKey)) {
      sources.push({
        chapter,
        page,
        text: match[0],
      });
      foundSources.add(sourceKey);
    }
  }
  
  return {
    content: text,
    sources,
  };
}

/**
 * Format source text for display
 */
export function formatSourceText(source: PDFSource): string {
  if (source.chapter) {
    return `${source.chapter} - trang ${source.page}`;
  }
  return `trang ${source.page}`;
}
