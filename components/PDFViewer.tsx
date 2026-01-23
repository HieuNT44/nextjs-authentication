"use client";

import { useEffect, useRef, useState } from "react";

interface PDFViewerProps {
  url: string;
  pageNumber?: number;
  onPageChange?: (page: number) => void;
  onLoadSuccess?: (numPages: number) => void;
}

export default function PDFViewer({
  url,
  pageNumber = 1,
  onPageChange,
  onLoadSuccess,
}: PDFViewerProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const urlRef = useRef<string | null>(null);
  const [viewerUrl, setViewerUrl] = useState<string>("");
  const baseViewerUrlRef = useRef<string>("");

  // Generate base viewer URL when url changes
  useEffect(() => {
    if (!url) {
      setLoading(false);
      setViewerUrl("");
      baseViewerUrlRef.current = "";
      return;
    }

    // Only reload if URL actually changed
    if (urlRef.current === url) {
      setLoading(false);
      return;
    }

    urlRef.current = url;
    setLoading(true);
    setError(null);

    // Encode the PDF URL for use in query parameter
    const encodedUrl = encodeURIComponent(url);
    // Use Mozilla PDF.js viewer from CDN
    const baseUrl = `https://mozilla.github.io/pdf.js/web/viewer.html?file=${encodedUrl}`;
    baseViewerUrlRef.current = baseUrl;
    
    // Set initial URL with page number
    const initialUrl = pageNumber > 1 ? `${baseUrl}#page=${pageNumber}` : baseUrl;
    setViewerUrl(initialUrl);

    // Fallback: clear loading after reasonable time if load event doesn't fire
    const fallbackTimeout = setTimeout(() => {
      setLoading(false);
    }, 3000); // 3 seconds should be enough for PDF to load

    return () => {
      clearTimeout(fallbackTimeout);
    };
  }, [url]);

  // Handle iframe load
  const handleLoad = () => {
    setLoading(false);
    if (onLoadSuccess) {
      // We can't easily get page count from CDN viewer
      // Use default 100 pages as fallback
      onLoadSuccess(100);
    }
  };

  const handleError = () => {
    setError("Failed to load PDF viewer");
    setLoading(false);
  };

  // Handle page navigation by updating iframe src with hash
  useEffect(() => {
    if (!baseViewerUrlRef.current || !pageNumber || !viewerUrl) {
      return;
    }

    const iframe = iframeRef.current;
    if (!iframe) return;

    // Update viewer URL with page hash
    const newViewerUrl = pageNumber > 1 
      ? `${baseViewerUrlRef.current}#page=${pageNumber}`
      : baseViewerUrlRef.current;

    // Update iframe src directly if URL is different
    // PDF.js viewer will handle hash navigation
    if (iframe.src !== newViewerUrl) {
      // Check if only hash changed (same base URL)
      const currentBaseUrl = iframe.src.split("#")[0];
      const newBaseUrl = newViewerUrl.split("#")[0];
      
      if (currentBaseUrl === newBaseUrl && iframe.contentWindow) {
        // Same base URL, try to update hash directly via location
        try {
          iframe.contentWindow.location.hash = `page=${pageNumber}`;
        } catch (e) {
          // Cross-origin restriction, update src instead
          iframe.src = newViewerUrl;
        }
      } else {
        // Base URL changed or can't access location, update src
        iframe.src = newViewerUrl;
      }
    }
  }, [pageNumber, viewerUrl]);

  if (error) {
    return (
      <div className="flex items-center justify-center p-8 text-destructive">
        <p>Failed to load PDF: {error}</p>
      </div>
    );
  }

  return (
    <div className="h-full w-full relative min-h-0">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/80 z-10">
          <p>Loading PDF viewer...</p>
        </div>
      )}
      {viewerUrl && (
        <iframe
          ref={iframeRef}
          src={viewerUrl}
          onLoad={handleLoad}
          onError={handleError}
          className="w-full h-full border-0 absolute inset-0"
          title="PDF Viewer"
          allow="fullscreen"
        />
      )}
    </div>
  );
}
