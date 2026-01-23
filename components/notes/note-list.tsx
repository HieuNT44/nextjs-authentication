"use client";

import { Box } from "@mui/material";
import { NoteCard } from "./note-card";
import { ScrollArea } from "@/components/ui/scroll-area";

interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: Date | string;
}

interface NoteListProps {
  notes: Note[];
  onNoteClick?: (note: Note) => void;
  onDelete?: (noteId: string) => void;
  emptyMessage?: string;
}

export function NoteList({
  notes,
  onNoteClick,
  onDelete,
  emptyMessage = "Chưa có ghi chú nào",
}: NoteListProps) {
  if (notes.length === 0) {
    return (
      <Box className="NoteList flex items-center justify-center h-full">
        <Box className="text-center text-muted-foreground">
          <p>{emptyMessage}</p>
        </Box>
      </Box>
    );
  }

  return (
    <Box className="NoteList h-full">
      <ScrollArea className="h-full">
        <Box className="grid gap-4 p-4">
          {notes.map((note) => (
            <NoteCard
              key={note.id}
              note={note}
              onClick={() => onNoteClick?.(note)}
              onDelete={onDelete}
            />
          ))}
        </Box>
      </ScrollArea>
    </Box>
  );
}

