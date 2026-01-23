"use client";

import { Box } from "@mui/material";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Trash2 } from "lucide-react";
import { useMemo } from "react";

interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: Date | string;
}

interface NoteCardProps {
  note: Note;
  onClick?: () => void;
  onDelete?: (noteId: string) => void;
}

export function NoteCard({ note, onClick, onDelete }: NoteCardProps) {
  const formatDate = (date: Date | string) => {
    try {
      const dateObj = typeof date === "string" ? new Date(date) : date;
      const year = dateObj.getFullYear();
      const month = String(dateObj.getMonth() + 1).padStart(2, "0");
      const day = String(dateObj.getDate()).padStart(2, "0");
      const hours = String(dateObj.getHours()).padStart(2, "0");
      const minutes = String(dateObj.getMinutes()).padStart(2, "0");
      return `${year}.${month}.${day} ${hours}:${minutes}`;
    } catch {
      return "";
    }
  };

  // Extract text from HTML content for preview
  const { preview, displayTitle } = useMemo(() => {
    if (typeof window === "undefined") {
      return { preview: "", displayTitle: note.title || "Untitled" };
    }
    const div = document.createElement("div");
    div.innerHTML = note.content;
    const text = div.textContent || div.innerText || "";
    const trimmedText = text.trim();
    const title = note.title || trimmedText.split("\n")[0] || "Untitled";
    return { preview: trimmedText, displayTitle: title };
  }, [note.content, note.title]);

  const handleDelete = (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent triggering onClick
    if (onDelete) {
      onDelete(note.id);
    }
  };

  return (
    <Card
      className="NoteCard cursor-pointer hover:shadow-md transition-shadow group relative"
      onClick={onClick}
    >
      <CardContent className="p-4">
        <Box className="space-y-2">
          <Box className="flex items-start justify-between gap-2">
            <Box className="font-semibold text-base line-clamp-2 flex-1">
              {displayTitle}
            </Box>
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity shrink-0"
                onClick={handleDelete}
                title="Xóa ghi chú"
              >
                <Trash2 className="size-4 text-destructive" />
              </Button>
            )}
          </Box>
          {preview && (
            <Box className="text-sm text-muted-foreground line-clamp-3">
              {preview}
            </Box>
          )}
          <Box className="text-xs text-muted-foreground">
            {formatDate(note.createdAt)}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
}

