"use client";

import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai/message";
import {
  PromptInput,
  PromptInputActionAddAttachments,
  PromptInputActionMenu,
  PromptInputActionMenuContent,
  PromptInputActionMenuTrigger,
  PromptInputAttachment,
  PromptInputAttachments,
  PromptInputBody,
  PromptInputButton,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
  type PromptInputMessage,
} from "@/components/ai/prompt-input";
import { Shimmer } from "@/components/ai/shimmer";
import { Suggestion, Suggestions } from "@/components/ai/suggestion";
import { NoteEditor } from "@/components/notes/note-editor";
import { NoteList } from "@/components/notes/note-list";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/lib/firebase/auth";
import { formatSourceText, type PDFSource } from "@/lib/pdf-sources";
import { supabase } from "@/lib/supabase/client";
import {
  Bot,
  CheckIcon,
  GlobeIcon,
  Home,
  MessageSquare,
  MicIcon,
  Plus,
  Search,
  User,
} from "lucide-react";
import { nanoid } from "nanoid";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

// Dynamically import PDFViewer to avoid SSR issues with pdfjs-dist
const PDFViewer = dynamic(() => import("@/components/PDFViewer"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center p-8">
      <p>Loading PDF viewer...</p>
    </div>
  ),
});

async function convertFilesToDataURLs(
  files: FileList
): Promise<
  { type: "file"; filename: string; mediaType: string; url: string }[]
> {
  return Promise.all(
    Array.from(files).map(
      (file) =>
        new Promise<{
          type: "file";
          filename: string;
          mediaType: string;
          url: string;
        }>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            resolve({
              type: "file",
              filename: file.name,
              mediaType: file.type,
              url: reader.result as string, // Data URL
            });
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        })
    )
  );
}

interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
}

export default function PDFChatPage() {
  const quizQuestions: QuizQuestion[] = [
    {
      question: "Đọc sách giúp chúng ta làm gì?",
      options: [
        "Mở rộng kiến thức và hiểu biết",
        "Chỉ để giải trí",
        "Tốn thời gian",
        "Không có lợi ích gì",
      ],
      correctAnswer: 0,
    },
    {
      question: "Thế nào là đọc xong một cuốn sách?",
      options: [
        "Đọc hết tất cả các trang",
        "Hiểu và áp dụng được nội dung chính",
        "Chỉ cần đọc lướt qua",
        "Đọc được 50% nội dung",
      ],
      correctAnswer: 1,
    },
    {
      question: "Làm thế nào để đọc nhanh hơn?",
      options: [
        "Bỏ qua các phần không quan trọng",
        "Đọc từng từ một cách cẩn thận",
        "Luyện tập đọc thường xuyên và có kỹ thuật",
        "Chỉ đọc tiêu đề",
      ],
      correctAnswer: 2,
    },
  ];

  const chapters = [
    { title: "Đọc sách để làm gì?", page: 9 },
    { title: "Tôi nên đọc sách gì?", page: 13 },
    {
      title: "Đọc sách giấy hay sách điện tử tốt hơn?",
      page: 25,
    },
    { title: "Thế nào là đọc xong một cuốn sách?", page: 29 },
    {
      title: "Làm thế nào để tạo được thói quen đọc sách?",
      page: 32,
    },
    { title: "Làm thế nào để đọc được nhiều hơn?", page: 38 },
    { title: "Làm thế nào để đọc nhanh hơn?", page: 52 },
    {
      title: "Làm sao để đọc sâu và hiểu kĩ cuốn sách?",
      page: 64,
    },
    {
      title: "Làm thế nào để không quên nội dung sách?",
      page: 69,
    },
    { title: "Làm thế nào để việc đọc hữu ích hơn?", page: 79 },
  ];
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(true);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [promptText, setPromptText] = useState("");
  const [useWebSearch, setUseWebSearch] = useState(false);
  const [useMicrophone, setUseMicrophone] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "chat" | "note" | "quiz" | "tutor"
  >("chat");
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    text: string;
  }>({ visible: false, x: 0, y: 0, text: "" });
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const [notes, setNotes] = useState<
    Array<{
      id: string;
      title: string;
      content: string;
      createdAt: Date | string;
    }>
  >([]);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<{
    id: string;
    title: string;
    content: string;
    createdAt: Date | string;
  } | null>(null);
  const [noteEditorTab, setNoteEditorTab] = useState<"edit" | "chat">("edit");
  const [noteChatMessages, setNoteChatMessages] = useState<
    Array<{
      id: string;
      role: "user" | "assistant";
      parts: Array<
        | { type: "text"; text: string }
        | { type: "file"; filename: string; mediaType: string; url: string }
      >;
      sources?: PDFSource[];
      isTyping?: boolean;
    }>
  >([]);
  const [noteChatError, setNoteChatError] = useState<Error | null>(null);
  const [noteChatLoading, setNoteChatLoading] = useState(false);
  const [noteChatPromptText, setNoteChatPromptText] = useState("");
  const [noteSearchQuery, setNoteSearchQuery] = useState("");
  const [hasShownWelcomeMessage, setHasShownWelcomeMessage] = useState(false);
  const [selectedChapters, setSelectedChapters] = useState<Set<number>>(
    new Set()
  );
  const [quizStarted, setQuizStarted] = useState(false);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [quizScore, setQuizScore] = useState<{
    correct: number;
    total: number;
  } | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<number[]>([]);
  const [tutorScreen, setTutorScreen] = useState<
    | "profile"
    | "assessment"
    | "qa"
    | "practice"
    | "progress"
    | "settings"
    | "schedule"
  >("profile");
  const readingStartTimeRef = useRef<number | null>(null);
  const suggestions = [
    "Tóm tắt nội dung chính của tài liệu",
    "Tác giả nói gì về chương 1?",
    "Liệt kê 3 ý quan trọng nhất",
    "Có phần nào nói về dữ liệu không?",
  ];

  const [messages, setMessages] = useState<
    Array<{
      id: string;
      role: "user" | "assistant";
      parts: Array<
        | { type: "text"; text: string }
        | { type: "file"; filename: string; mediaType: string; url: string }
      >;
      sources?: PDFSource[]; // Sources for assistant messages
      isTyping?: boolean; // Flag for typing indicator
    }>
  >([]);
  const [chatError, setChatError] = useState<Error | null>(null);

  // Handle text selection and context menu
  useEffect(() => {
    let lastMousePosition = { x: 0, y: 0 };

    const handleMouseMove = (e: MouseEvent) => {
      lastMousePosition = { x: e.clientX, y: e.clientY };
    };

    const getSelectedText = async (): Promise<string> => {
      try {
        // Try to get selection from main window
        const selection = window.getSelection();
        if (selection && selection.toString().trim()) {
          return selection.toString().trim();
        }

        // Try to read from clipboard (user may have copied text from PDF)
        try {
          const clipboardText = await navigator.clipboard.readText();
          if (clipboardText && clipboardText.trim()) {
            return clipboardText.trim();
          }
        } catch (e) {
          // Clipboard API not available or permission denied
        }
      } catch (e) {
        // Ignore errors
      }
      return "";
    };

    const handleKeyDown = async (e: KeyboardEvent) => {
      // Option key on Mac, Alt key on Windows/Linux
      // Check if Alt/Option is pressed
      if (e.altKey && !e.ctrlKey && !e.shiftKey) {
        const text = await getSelectedText();
        if (text) {
          setContextMenu({
            visible: true,
            x: lastMousePosition.x,
            y: lastMousePosition.y - 10,
            text,
          });
          e.preventDefault();
          e.stopPropagation();
        }
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        contextMenuRef.current &&
        !contextMenuRef.current.contains(e.target as Node)
      ) {
        setContextMenu((prev) => ({ ...prev, visible: false }));
      }
    };

    // Also listen for copy events to capture text from PDF
    const handleCopy = async () => {
      // Small delay to let clipboard update
      setTimeout(async () => {
        try {
          const clipboardText = await navigator.clipboard.readText();
          if (clipboardText && clipboardText.trim()) {
            // Store for later use when Option/Alt is pressed
            // We'll read from clipboard when key is pressed
          }
        } catch (e) {
          // Ignore clipboard errors
        }
      }, 100);
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("click", handleClickOutside);
    document.addEventListener("copy", handleCopy);

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("click", handleClickOutside);
      document.removeEventListener("copy", handleCopy);
    };
  }, []);

  const fileName = useMemo(() => {
    if (pdfFile?.name) return pdfFile.name;
    if (pdfUrl) {
      try {
        const urlObj = new URL(pdfUrl);
        const segments = urlObj.pathname.split("/");
        const lastSegment = segments[segments.length - 1];
        return lastSegment || "PDF Document";
      } catch {
        const parts = pdfUrl.split("/");
        return parts[parts.length - 1] || "PDF Document";
      }
    }
    return "PDF Document";
  }, [pdfFile?.name, pdfUrl]);

  // Initialize and load notes from localStorage
  useEffect(() => {
    if (user) {
      const storageKey = `notes_${user.uid}`;
      const defaultNoteKey = `default_note_created_${user.uid}`;

      // Check if default note has been created
      const hasDefaultNote = localStorage.getItem(defaultNoteKey);

      // Create default note if it hasn't been created yet
      if (!hasDefaultNote) {
        const defaultNote = {
          id: nanoid(),
          title: "Về thể loại sách",
          content: `<p>Để lựa chọn và tổ chức tủ sách, có lẽ bạn cũng nên tìm hiểu về cách phân loại thể loại sách và nhận diện sách khi mua ngoài hiệu sách hoặc trên các kênh thương mại điện tử.</p>
<p>Sách hư cấu (fiction) là những sách có nội dung được tác giả "bịa" ra một cách có ý đồ. Thường là sách văn học, nhưng cũng không nhất thiết. Đọc sách hư cấu thì chúng ta không nên trông chờ vào thông tin khoa học, sự thật mà nó thường mang lại cảm xúc, ấn tượng, những ý nghĩa sâu xa bên dưới các ẩn dụ, bên trong các câu chuyện. Nhưng cũng có những cuốn sách hư cấu lại hàm chứa thông tin khoa học. Ví như cuốn tiểu thuyết kinh doanh "Mục tiêu" của Eliyahu Goldratt lại có thể trở thành một kinh điển về lí thuyết các điểm hạn chế (Theory of Constraints), trở thành tài liệu giảng dạy của nhiều khóa học về quản trị. Hư cấu, trong trường hợp này chỉ là một sự lựa chọn về phong cách để chuyển tải những thông tin học thuật quan trọng của tác giả. Chính sự tự do sáng tác khiến cho nhiều tác phẩm hư cấu rất hấp dẫn và mang lại nhiều ý tứ hay ho.</p>
<p>Sách phi hư cấu (non-fiction) thường chứa thông tin hữu ích trong một loại lĩnh vực nào đó, từ văn học, triết học, lịch sử, khoa học cho đến kinh tế. Nó bao gồm tiểu luận, sách hướng dẫn, cẩm nang, sách chuyên khảo, tạp chí, blog. Cũng có những cuốn sách phi hư cấu rất hay kể về những câu chuyện có thật, hoặc những nhân vật có thật. Trong đó thường chứa nhiều thông tin thực tế, thường rất hữu ích trong nghiên cứu và học hỏi từ trải nghiệm thực của người khác. Tôi từng rất thích thú khi đọc tự truyện "Phúc Ông tự truyện" của Fukuzawa Yukichi hay "Vũ dạ đàm" của Shibusawa Eiichi bên cạnh cách cuốn sách khảo cứu khi tìm hiểu về những cải cách thời Minh Trị ở Nhật Bản. Nhưng có những loại sách tiểu sử nhân vật có thể khiến bạn đọc tranh cãi, không rõ nó là hư cấu hay phi hư cấu. Bao nhiêu</p>`,
          createdAt: new Date(),
        };

        // Get existing notes or start with empty array
        const storedNotes = localStorage.getItem(storageKey);
        let existingNotes: Array<{
          id: string;
          title: string;
          content: string;
          createdAt: Date | string;
        }> = [];

        if (storedNotes) {
          try {
            existingNotes = JSON.parse(storedNotes);
          } catch (error) {
            console.error("Error parsing existing notes:", error);
          }
        }

        // Check if default note already exists (by title)
        const noteExists = existingNotes.some(
          (note) => note.title === defaultNote.title
        );

        if (!noteExists) {
          // Add default note to the beginning
          const updatedNotes = [defaultNote, ...existingNotes];
          localStorage.setItem(storageKey, JSON.stringify(updatedNotes));
          localStorage.setItem(defaultNoteKey, "true");
          setNotes(
            updatedNotes.map((note) => ({
              ...note,
              createdAt:
                note.createdAt instanceof Date
                  ? note.createdAt
                  : new Date(note.createdAt),
            }))
          );
        } else {
          // Just load existing notes
          localStorage.setItem(defaultNoteKey, "true");
          setNotes(
            existingNotes.map((note) => ({
              ...note,
              createdAt: new Date(note.createdAt),
            }))
          );
        }
      } else {
        // Load existing notes
        const storedNotes = localStorage.getItem(storageKey);
        if (storedNotes) {
          try {
            const parsedNotes = JSON.parse(storedNotes);
            setNotes(
              parsedNotes.map((note: { createdAt: string }) => ({
                ...note,
                createdAt: new Date(note.createdAt),
              }))
            );
          } catch (error) {
            console.error("Error loading notes:", error);
          }
        }
      }
    }
  }, [user]);

  // Save notes to localStorage
  useEffect(() => {
    if (user && notes.length >= 0) {
      localStorage.setItem(`notes_${user.uid}`, JSON.stringify(notes));
    }
  }, [notes, user]);

  // Track reading time when PDF is loaded and user is viewing
  useEffect(() => {
    if (!user || !pdfUrl || loadingPdf) return;

    // Start tracking reading time
    readingStartTimeRef.current = Date.now();

    // Update reading time every minute
    const interval = setInterval(() => {
      if (readingStartTimeRef.current && user) {
        const today = new Date().toISOString().split("T")[0];
        const readingTimeData = localStorage.getItem(
          `reading_time_${user.uid}`
        );
        let data: {
          totalTime: number;
          history: Array<{ date: string; pages: number; time: number }>;
        } = { totalTime: 0, history: [] };

        if (readingTimeData) {
          try {
            data = JSON.parse(readingTimeData);
          } catch (e) {
            console.error("Error parsing reading time data:", e);
          }
        }

        // Find or create today's entry
        const todayIndex = data.history.findIndex((h) => h.date === today);
        if (todayIndex >= 0) {
          // Update existing entry - increment time by 1 minute
          data.history[todayIndex].time += 1;
          data.history[todayIndex].pages = Math.max(
            data.history[todayIndex].pages,
            pageNumber
          );
        } else {
          // Create new entry
          data.history.push({
            date: today,
            pages: pageNumber,
            time: 1,
          });
        }

        // Update total time
        data.totalTime = data.history.reduce((sum, h) => sum + h.time, 0);

        // Keep only last 30 days
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        data.history = data.history.filter((h) => {
          const entryDate = new Date(h.date);
          return entryDate >= thirtyDaysAgo;
        });

        localStorage.setItem(`reading_time_${user.uid}`, JSON.stringify(data));
      }
    }, 60000); // Update every minute

    return () => {
      clearInterval(interval);
      readingStartTimeRef.current = null;
    };
  }, [user, pdfUrl, loadingPdf, pageNumber]);

  // Load PDF from Supabase on component mount
  useEffect(() => {
    const loadPdfFromSupabase = async () => {
      try {
        setLoadingPdf(true);
        setPdfError(null);

        // Get public URL for the PDF file (bucket is now public)
        const { data: publicUrlData } = supabase.storage
          .from("chat-pdf")
          .getPublicUrl("Doc-sach-thong-minh-2024-v1.pdf");

        if (publicUrlData?.publicUrl) {
          // Use public URL directly for PDF viewer (works with CDN viewer)
          setPdfUrl(publicUrlData.publicUrl);

          // Also fetch for file object if needed for chat
          const response = await fetch(publicUrlData.publicUrl);
          if (!response.ok) {
            throw new Error(
              `Failed to fetch PDF: ${response.status} ${response.statusText}`
            );
          }
          const blob = await response.blob();
          const derivedName =
            publicUrlData.publicUrl.split("/").pop() || "document.pdf";
          const file = new File([blob], derivedName, {
            type: blob.type || "application/pdf",
          });
          setPdfFile(file);

          // Load saved reading page or default to 21
          // Note: We'll set page number in handlePDFLoadSuccess after showing welcome message
          setPageNumber(1); // Start at page 1, will be updated in handlePDFLoadSuccess
        } else {
          throw new Error("Failed to get public URL");
        }
      } catch (error) {
        console.error("Error loading PDF from Supabase:", error);
        setPdfError(
          error instanceof Error
            ? error.message
            : "Failed to load PDF from Supabase"
        );
      } finally {
        setLoadingPdf(false);
      }
    };

    if (user) {
      loadPdfFromSupabase();
    }

    // Cleanup blob URL on unmount
    return () => {
      // Cleanup will be handled when pdfUrl changes
    };
  }, [user]);

  // No need to cleanup public URLs

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p>Loading...</p>
      </div>
    );
  }

  if (!user) {
    router.push("/login");
    return null;
  }

  const handlePromptSubmit = async (
    message: PromptInputMessage,
    event?: FormEvent<HTMLFormElement>
  ) => {
    event?.preventDefault();
    if (isLoading) return;

    const textValue = message.text?.trim() || "";
    const hasUserContent =
      textValue.length > 0 || (message.files?.length ?? 0) > 0;
    if (!pdfFile && !hasUserContent) return;

    try {
      const pdfParts = pdfFile
        ? await new Promise<
            { type: "file"; filename: string; mediaType: string; url: string }[]
          >((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              resolve([
                {
                  type: "file",
                  filename: pdfFile.name,
                  mediaType: pdfFile.type,
                  url: reader.result as string,
                },
              ]);
            };
            reader.onerror = reject;
            reader.readAsDataURL(pdfFile);
          })
        : [];

      const textParts = textValue
        ? [{ type: "text" as const, text: textValue }]
        : [];

      const attachmentParts: Array<{
        type: "file";
        filename: string;
        mediaType: string;
        url: string;
      }> = (message.files ?? []).map((file) => ({
        type: "file" as const,
        filename: file.filename || "attachment",
        mediaType: file.mediaType || "application/octet-stream",
        url: file.url,
      }));

      setIsLoading(true);
      setChatError(null);

      // Add user message to chat
      const userMessageId = nanoid();
      const allParts: Array<
        | { type: "text"; text: string }
        | { type: "file"; filename: string; mediaType: string; url: string }
      > = [...textParts, ...pdfParts, ...attachmentParts];
      const userMessage = {
        id: userMessageId,
        role: "user" as const,
        parts: allParts,
      };
      setMessages((prev) => [...prev, userMessage]);

      // Add typing indicator message
      const typingMessageId = nanoid();
      const typingMessage = {
        id: typingMessageId,
        role: "assistant" as const,
        parts: [{ type: "text" as const, text: "" }],
        isTyping: true,
      };
      setMessages((prev) => [...prev, typingMessage]);

      // Mockup AI response instead of calling API
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Generate mockup response with sources
      const mockupResponses: Record<string, string> = {
        "tóm tắt": `Dựa trên tài liệu, đây là tóm tắt nội dung chính:

1. **Đọc sách hiệu quả**: Tài liệu đề cập đến các phương pháp đọc sách một cách thông minh và hiệu quả, giúp người đọc tiếp thu kiến thức tốt hơn.

2. **Kỹ thuật đọc**: Có nhiều kỹ thuật được trình bày để cải thiện khả năng đọc và ghi nhớ thông tin.

3. **Ứng dụng thực tế**: Tài liệu cung cấp các ví dụ và bài tập thực hành để áp dụng các kỹ thuật đã học.`,

        "chương 1": `Trong chương 1, tác giả trình bày về các nguyên tắc cơ bản của việc đọc sách thông minh. Nội dung bao gồm:

- Cách tiếp cận một cuốn sách mới
- Phương pháp đọc có hệ thống
- Các bước chuẩn bị trước khi đọc

Tác giả nhấn mạnh tầm quan trọng của việc hiểu rõ mục đích đọc sách trước khi bắt đầu.`,

        "ý quan trọng": `Dựa trên tài liệu, đây là 3 ý quan trọng nhất:

1. **Đọc có mục đích**: Luôn xác định rõ mục tiêu trước khi đọc để tập trung vào thông tin cần thiết.

2. **Ghi chú hiệu quả**: Việc ghi chú giúp củng cố kiến thức và dễ dàng ôn tập sau này.

3. **Áp dụng thực tế**: Kiến thức chỉ có giá trị khi được áp dụng vào thực tế cuộc sống.`,

        "dữ liệu": `Trong tài liệu có đề cập đến việc sử dụng dữ liệu và thông tin:

- Cách thu thập và phân tích dữ liệu từ sách
- Phương pháp tổ chức thông tin một cách logic
- Ứng dụng dữ liệu vào các bài tập thực hành

Tài liệu nhấn mạnh tầm quan trọng của việc xử lý thông tin một cách có hệ thống.`,
      };

      // Find matching response or use default
      const lowerPrompt = textValue.toLowerCase();
      let mockupText = "";

      if (lowerPrompt.includes("tóm tắt")) {
        mockupText = mockupResponses["tóm tắt"];
      } else if (
        lowerPrompt.includes("chương 1") ||
        lowerPrompt.includes("chương một")
      ) {
        mockupText = mockupResponses["chương 1"];
      } else if (
        lowerPrompt.includes("ý quan trọng") ||
        lowerPrompt.includes("quan trọng")
      ) {
        mockupText = mockupResponses["ý quan trọng"];
      } else if (lowerPrompt.includes("dữ liệu")) {
        mockupText = mockupResponses["dữ liệu"];
      } else {
        // Default response
        mockupText = `Dựa trên tài liệu, tôi có thể trả lời câu hỏi của bạn như sau:

Việc nói “đọc xong một cuốn sách” có thể mang
nhiều hàm nghĩa khác nhau. Có thể là “Tôi vừa lướt
qua cái mục lục chi tiết của cuốn sách”, hoặc “Tôi vừa
đọc từ đầu đến cuối cuốn sách”, hoặc “Tôi vừa đọc lần
thứ 10 cuốn sách này”. Tất cả đều là “đọc xong một
cuốn sách”. Như vậy là có nhiều mức độ đọc sách khác
nhau. Với mỗi cuốn sách, bạn định đọc nó ở mức độ
nào? Bạn toàn quyền với một cái “định nghĩa hoàn
thành” đối việc đọc một cuốn sách.`;
      }

      // Generate sources based on prompt type
      const generateSources = (): PDFSource[] => {
        const lowerPrompt = textValue.toLowerCase();
        if (lowerPrompt.includes("tóm tắt")) {
          return [
            {
              chapter: "Thế nào là đọc xong một cuốn sách",
              page: 29,
              text: "Chương: Thế nào là đọc xong một cuốn sách - trang 29",
            },
            {
              chapter: "Kỹ thuật đọc hiệu quả",
              page: 45,
              text: "Chương: Kỹ thuật đọc hiệu quả - trang 45",
            },
          ];
        } else if (
          lowerPrompt.includes("chương 1") ||
          lowerPrompt.includes("chương một")
        ) {
          return [
            {
              chapter: "Thế nào là đọc xong một cuốn sách",
              page: 29,
              text: "Chương: Thế nào là đọc xong một cuốn sách - trang 29",
            },
            {
              chapter: "Nguyên tắc đọc sách",
              page: 15,
              text: "Chương: Nguyên tắc đọc sách - trang 15",
            },
          ];
        } else if (
          lowerPrompt.includes("ý quan trọng") ||
          lowerPrompt.includes("quan trọng")
        ) {
          return [
            {
              chapter: "Thế nào là đọc xong một cuốn sách",
              page: 29,
              text: "Chương: Thế nào là đọc xong một cuốn sách - trang 29",
            },
            {
              chapter: "Ghi chú và ứng dụng",
              page: 52,
              text: "Chương: Ghi chú và ứng dụng - trang 52",
            },
          ];
        } else if (lowerPrompt.includes("dữ liệu")) {
          return [
            {
              chapter: "Thế nào là đọc xong một cuốn sách",
              page: 29,
              text: "Chương: Thế nào là đọc xong một cuốn sách - trang 29",
            },
            {
              chapter: "Xử lý thông tin",
              page: 38,
              text: "Chương: Xử lý thông tin - trang 38",
            },
          ];
        } else {
          // Default sources
          return [
            {
              chapter: "Thế nào là đọc xong một cuốn sách",
              page: 29,
              text: "Chương: Thế nào là đọc xong một cuốn sách - trang 29",
            },
            {
              chapter: "Nội dung liên quan",
              page: 35,
              text: "Chương: Nội dung liên quan - trang 35",
            },
          ];
        }
      };

      // Replace typing message with actual response
      const assistantMessage = {
        id: typingMessageId,
        role: "assistant" as const,
        parts: [{ type: "text" as const, text: mockupText }],
        sources: generateSources(),
        isTyping: false,
      };
      setMessages((prev) =>
        prev.map((msg) => (msg.id === typingMessageId ? assistantMessage : msg))
      );
    } catch (error) {
      console.error("Error in handlePromptSubmit:", error);
      setChatError(
        error instanceof Error ? error : new Error("An error occurred")
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handlePDFLoadSuccess = (numPages: number) => {
    // Use provided numPages or default to 100 if not available
    const totalPages = numPages > 0 ? numPages : 100;
    setNumPages(totalPages);

    // Load reading history and show welcome messages (only once)
    if (user && !hasShownWelcomeMessage) {
      const savedPage = localStorage.getItem(`reading_page_${user.uid}`);
      const lastPage = savedPage ? parseInt(savedPage, 10) : 21; // Default to page 21 if no history

      if (lastPage > 0 && lastPage <= totalPages) {
        // Set page number to last read page
        setPageNumber(lastPage);

        // Calculate reading progress
        const progress = Math.round((lastPage / totalPages) * 100);

        // Show welcome messages
        const greetingMessageId = nanoid();
        const greetingMessage = {
          id: greetingMessageId,
          role: "assistant" as const,
          parts: [
            {
              type: "text" as const,
              text: `Chào bạn đọc!
Cuốn cẩm nang này dành cho những người bận rộn yêu thích đọc sách nhưng lại khó tìm được thời gian và phương pháp phù hợp. Nó bao gồm các mẹo thực tế về cách đọc nhanh hơn, ghi nhớ nhiều hơn và xây dựng thói quen đọc sách đều đặn bất chấp lịch trình bận rộn.
- Làm thế nào để hoàn thành một cuốn sách thành công mà không bỏ dở
- Các phương pháp để đọc nhiều hơn và nhanh hơn mỗi năm
- Cách để việc đọc trở nên sâu sắc và hữu ích hơn trong cuộc sống hàng ngày
Bạn muốn khám phá điều gì?`,
            },
          ],
          isTyping: false,
        };

        const historyMessageId = nanoid();
        const historyMessage = {
          id: historyMessageId,
          role: "assistant" as const,
          parts: [
            {
              type: "text" as const,
              text: `Dựa vào lịch sử đọc của bạn, bạn đã đọc đến trang số ${lastPage}.\n\nTiến độ đọc: 25%`,
            },
          ],
          isTyping: false,
        };

        setMessages([greetingMessage, historyMessage]);
        setHasShownWelcomeMessage(true);
      }
    }
  };

  const handlePageChange = (page: number) => {
    setPageNumber(page);
    // Save reading progress to localStorage
    if (user) {
      localStorage.setItem(`reading_page_${user.uid}`, page.toString());

      // Track reading time
      const today = new Date().toISOString().split("T")[0];
      const readingTimeData = localStorage.getItem(`reading_time_${user.uid}`);
      let data: {
        totalTime: number;
        history: Array<{ date: string; pages: number; time: number }>;
      } = { totalTime: 0, history: [] };

      if (readingTimeData) {
        try {
          data = JSON.parse(readingTimeData);
        } catch (e) {
          console.error("Error parsing reading time data:", e);
        }
      }

      // Find or create today's entry
      const todayIndex = data.history.findIndex((h) => h.date === today);
      if (todayIndex >= 0) {
        // Update existing entry - increment time by 1 minute (simulate reading)
        data.history[todayIndex].time += 1;
        data.history[todayIndex].pages = Math.max(
          data.history[todayIndex].pages,
          page
        );
      } else {
        // Create new entry
        data.history.push({
          date: today,
          pages: page,
          time: 1,
        });
      }

      // Update total time
      data.totalTime = data.history.reduce((sum, h) => sum + h.time, 0);

      // Keep only last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
      data.history = data.history.filter((h) => {
        const entryDate = new Date(h.date);
        return entryDate >= thirtyDaysAgo;
      });

      localStorage.setItem(`reading_time_${user.uid}`, JSON.stringify(data));
    }
  };

  const handleAskAI = () => {
    if (contextMenu.text) {
      setPromptText(contextMenu.text);
      setActiveTab("chat");
      setContextMenu((prev) => ({ ...prev, visible: false }));
      // Clear selection
      window.getSelection()?.removeAllRanges();
    }
  };

  const handleTranslate = () => {
    if (contextMenu.text) {
      const translatePrompt = `Dịch đoạn này sang tiếng Việt:\n\n${contextMenu.text}`;
      setPromptText(translatePrompt);
      setActiveTab("chat");
      setContextMenu((prev) => ({ ...prev, visible: false }));
      // Clear selection
      window.getSelection()?.removeAllRanges();
    }
  };

  const handleAddNote = () => {
    setEditingNote(null);
    setIsEditorOpen(true);
  };

  const handleEditNote = (note: {
    id: string;
    title: string;
    content: string;
    createdAt: Date | string;
  }) => {
    setEditingNote(note);
    setNoteEditorTab("edit");
    setNoteChatMessages([]);
    setNoteChatError(null);
    setIsEditorOpen(true);
  };

  const handleSaveNote = (title: string, content: string) => {
    const finalTitle = title.trim() || "Untitled";
    if (editingNote) {
      // Update existing note
      setNotes((prev) =>
        prev.map((note) =>
          note.id === editingNote.id
            ? { ...note, content, title: finalTitle }
            : note
        )
      );
    } else {
      // Create new note
      const newNote = {
        id: nanoid(),
        title: finalTitle,
        content,
        createdAt: new Date(),
      };
      setNotes((prev) => [newNote, ...prev]);
    }
    setIsEditorOpen(false);
    setEditingNote(null);
  };

  const handleCancelEdit = () => {
    setIsEditorOpen(false);
    setEditingNote(null);
    setNoteEditorTab("edit");
    setNoteChatMessages([]);
    setNoteChatError(null);
  };

  const handleNoteChatSubmit = async (
    message: PromptInputMessage,
    event?: FormEvent<HTMLFormElement>
  ) => {
    event?.preventDefault();
    if (noteChatLoading || !editingNote) return;

    const textValue = message.text?.trim() || "";
    if (!textValue) return;

    try {
      setNoteChatLoading(true);
      setNoteChatError(null);

      // Add user message
      const userMessageId = nanoid();
      const userMessage = {
        id: userMessageId,
        role: "user" as const,
        parts: [{ type: "text" as const, text: textValue }],
      };
      setNoteChatMessages((prev) => [...prev, userMessage]);

      // Add typing indicator
      const typingMessageId = nanoid();
      const typingMessage = {
        id: typingMessageId,
        role: "assistant" as const,
        parts: [{ type: "text" as const, text: "" }],
        isTyping: true,
      };
      setNoteChatMessages((prev) => [...prev, typingMessage]);

      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 1000));

      // Extract text from note content (remove HTML tags)
      const extractTextFromHtml = (html: string): string => {
        if (typeof window === "undefined") return "";
        const div = document.createElement("div");
        div.innerHTML = html;
        return div.textContent || div.innerText || "";
      };

      const noteText = extractTextFromHtml(editingNote.content);

      // Mockup response based on note content
      const mockupResponse = `Dựa trên ghi chú của bạn về "${editingNote.title}", tôi có thể trả lời như sau:

${textValue}

Ghi chú của bạn đề cập đến: ${noteText.substring(0, 200)}${noteText.length > 200 ? "..." : ""}

Bạn có muốn tôi giải thích thêm về phần nào trong ghi chú không?`;

      // Replace typing message with actual response
      const assistantMessage = {
        id: typingMessageId,
        role: "assistant" as const,
        parts: [{ type: "text" as const, text: mockupResponse }],
        isTyping: false,
      };
      setNoteChatMessages((prev) =>
        prev.map((msg) => (msg.id === typingMessageId ? assistantMessage : msg))
      );
    } catch (error) {
      console.error("Error in note chat:", error);
      setNoteChatError(
        error instanceof Error ? error : new Error("An error occurred")
      );
      // Remove typing message on error
      setNoteChatMessages((prev) => prev.filter((msg) => !msg.isTyping));
    } finally {
      setNoteChatLoading(false);
    }
  };

  const handleDeleteNote = (noteId: string) => {
    setNotes((prev) => prev.filter((note) => note.id !== noteId));
  };

  const extractTitle = (html: string): string => {
    const div = document.createElement("div");
    div.innerHTML = html;
    const text = div.textContent || div.innerText || "";
    const firstLine = text.trim().split("\n")[0];
    return firstLine || "Untitled";
  };

  const extractTextFromHtml = (html: string): string => {
    if (typeof window === "undefined") return "";
    const div = document.createElement("div");
    div.innerHTML = html;
    return div.textContent || div.innerText || "";
  };

  const handleChatWithNotes = () => {
    // Get all notes content
    const allNotesText = notes
      .map((note) => {
        const text = extractTextFromHtml(note.content);
        return `[Ghi chú: ${note.title}]\n${text}`;
      })
      .join("\n\n");

    if (allNotesText.trim()) {
      const prompt = `Dựa trên các ghi chú sau, hãy trả lời câu hỏi của tôi:\n\n${allNotesText}\n\nCâu hỏi của tôi:`;
      setPromptText(prompt);
      setActiveTab("chat");
    }
  };

  const handleAIWrite = () => {
    // Open editor for AI to write
    setEditingNote(null);
    setIsEditorOpen(true);
  };

  return (
    <div className="h-screen overflow-hidden relative">
      {/* Context Menu */}
      {contextMenu.visible && (
        <div
          ref={contextMenuRef}
          className="fixed z-50 bg-card border border-border rounded-lg shadow-lg py-1 min-w-[200px]"
          style={{
            left: `${contextMenu.x}px`,
            top: `${contextMenu.y}px`,
            transform: "translate(-50%, -100%)",
          }}
        >
          <button
            onClick={handleAskAI}
            className="w-full px-4 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground flex items-center gap-2 transition-colors"
          >
            <Bot className="size-4 text-primary" />
            <span>Hỏi AI</span>
          </button>
          <button
            onClick={handleTranslate}
            className="w-full px-4 py-2 text-left text-sm hover:bg-accent hover:text-accent-foreground flex items-center gap-2 transition-colors"
          >
            <GlobeIcon className="size-4 text-primary" />
            <span>Dịch</span>
          </button>
        </div>
      )}

      <ResizablePanelGroup direction="horizontal" className="h-full">
        {/* Left Sidebar - PDF Viewer */}
        <ResizablePanel
          defaultSize={60}
          minSize={50}
          className="flex flex-col min-w-[710px]"
        >
          <Card className="h-full rounded-none border-0 border-r flex flex-col">
            <CardHeader className="border-b flex-shrink-0 h-[60px] py-0">
              <div className="flex items-center gap-3 h-full">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => router.push("/")}
                  className="shrink-0"
                  aria-label="Back to home"
                >
                  <Home />
                </Button>
                <span
                  className="truncate text-sm font-semibold"
                  title={fileName}
                >
                  {fileName}
                </span>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0 min-h-0">
              {loadingPdf ? (
                <div className="flex h-full items-center justify-center">
                  <div className="text-center">
                    <p className="text-muted-foreground">
                      Loading PDF from Supabase...
                    </p>
                  </div>
                </div>
              ) : pdfError ? (
                <div className="flex h-full items-center justify-center">
                  <div className="text-center">
                    <p className="text-destructive mb-2">Error loading PDF</p>
                    <p className="text-sm text-muted-foreground">{pdfError}</p>
                  </div>
                </div>
              ) : pdfUrl ? (
                <PDFViewer
                  url={pdfUrl}
                  pageNumber={pageNumber}
                  onPageChange={handlePageChange}
                  onLoadSuccess={handlePDFLoadSuccess}
                />
              ) : (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <p>No PDF available</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </ResizablePanel>

        {/* Resize Handle */}
        <ResizableHandle />

        {/* Right Sidebar - Chat */}
        <ResizablePanel
          defaultSize={40}
          minSize={25}
          className="flex flex-col min-w-[320px] overflow-hidden"
        >
          <Card className="relative w-full h-full rounded-none border-0 flex flex-col">
            {/* Header */}
            <CardHeader className="border-b flex-shrink-0 h-[60px] py-0 px-4">
              <div className="flex items-center justify-between h-full">
                <div className="flex items-center gap-4">
                  <CardTitle className="text-base font-semibold">
                    Libertu AI
                  </CardTitle>
                  <div className="flex items-center gap-2 bg-muted/60 rounded-full p-1 border border-border">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`px-3 py-1 h-8 rounded-full ${
                        activeTab === "chat" ? "bg-background shadow-sm" : ""
                      }`}
                      onClick={() => setActiveTab("chat")}
                    >
                      Trò chuyện
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`px-3 py-1 h-8 rounded-full ${
                        activeTab === "note" ? "bg-background shadow-sm" : ""
                      }`}
                      onClick={() => setActiveTab("note")}
                    >
                      Ghi chú
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`px-3 py-1 h-8 rounded-full ${
                        activeTab === "quiz" ? "bg-background shadow-sm" : ""
                      }`}
                      onClick={() => setActiveTab("quiz")}
                    >
                      Kiểm tra kiến thức
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className={`px-3 py-1 h-8 rounded-full ${
                        activeTab === "tutor" ? "bg-background shadow-sm" : ""
                      }`}
                      onClick={() => setActiveTab("tutor")}
                    >
                      Gia sư AI
                    </Button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-semibold">
                    <User className="size-4" />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col overflow-hidden p-0">
              {activeTab === "chat" && (
                <div className="flex-1 overflow-hidden flex flex-col">
                  <Conversation className="flex-1">
                    {messages.length === 0 && !chatError && (
                      <ConversationEmptyState
                        title={
                          loadingPdf ? "Loading PDF..." : "Hỏi gì về tài liệu?"
                        }
                        description={
                          loadingPdf
                            ? "Đang tải PDF từ Supabase"
                            : pdfFile
                              ? "Đặt câu hỏi về nội dung PDF"
                              : "PDF chưa sẵn sàng"
                        }
                      />
                    )}
                    <ConversationContent>
                      {chatError && (
                        <div className="text-destructive text-sm border border-destructive/20 bg-destructive/5 px-3 py-2 rounded-lg">
                          {chatError.message ||
                            "Failed to get response from AI"}
                        </div>
                      )}
                      {messages.map((message) => {
                        const textContent = message.parts
                          .filter((part) => part.type === "text")
                          .map((part) =>
                            part.type === "text" ? part.text : ""
                          )
                          .join("\n\n");

                        type FilePart = Extract<
                          (typeof message.parts)[number],
                          { type: "file" }
                        >;
                        const fileParts = message.parts.filter(
                          (part): part is FilePart => part.type === "file"
                        );

                        // Get sources from message (not from parsing text)
                        const sources =
                          message.role === "assistant" && message.sources
                            ? message.sources
                            : [];
                        const parsedContent = textContent;

                        return (
                          <Message from={message.role} key={message.id}>
                            <MessageContent>
                              {message.isTyping ? (
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Shimmer duration={1.5}>
                                    AI đang suy nghĩ
                                  </Shimmer>
                                  <span className="animate-pulse">...</span>
                                </div>
                              ) : (
                                <>
                                  <MessageResponse className="whitespace-pre-wrap text-sm leading-relaxed">
                                    {parsedContent || ""}
                                  </MessageResponse>
                                  {sources.length > 0 && (
                                    <div className="mt-3 pt-3 border-t border-border">
                                      <div className="text-xs font-semibold text-muted-foreground mb-2">
                                        Nguồn tham khảo:
                                      </div>
                                      <div className="flex flex-col gap-1.5">
                                        {sources.map((source, idx) => (
                                          <button
                                            key={`${message.id}-source-${idx}`}
                                            onClick={(e) => {
                                              e.preventDefault();
                                              setPageNumber(source.page);
                                            }}
                                            className="text-left text-xs text-primary hover:text-primary/80 underline underline-offset-2 transition-colors font-medium flex items-start gap-1 group"
                                            title={`Xem trang ${source.page}${source.chapter ? ` - ${source.chapter}` : ""}`}
                                          >
                                            <span className="text-muted-foreground group-hover:text-primary">
                                              +
                                            </span>
                                            <span>
                                              {formatSourceText(source)}
                                            </span>
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </>
                              )}
                              {!message.isTyping &&
                                fileParts.map((part, idx) => (
                                  <div
                                    key={`${message.id}-file-${idx}`}
                                    className="mt-2 flex items-center gap-2 rounded border px-3 py-2 text-xs"
                                  >
                                    <span className="font-medium">File:</span>
                                    <span>{part.filename || "attachment"}</span>
                                  </div>
                                ))}
                            </MessageContent>
                          </Message>
                        );
                      })}
                    </ConversationContent>
                    <ConversationScrollButton />
                  </Conversation>

                  <div className="shrink-0 grid gap-4 pt-4 pb-6">
                    <Suggestions className="px-4">
                      {suggestions.map((suggestion) => (
                        <Suggestion
                          key={suggestion}
                          suggestion={suggestion}
                          onClick={() => {
                            setPromptText(suggestion);
                          }}
                        />
                      ))}
                    </Suggestions>

                    <div className="w-full px-4">
                      <PromptInput
                        globalDrop
                        multiple
                        onSubmit={(message, event) => {
                          if (loadingPdf || !pdfFile) return;
                          setPromptText("");
                          void handlePromptSubmit(message, event);
                        }}
                      >
                        <PromptInputHeader>
                          <PromptInputAttachments>
                            {(attachment) => (
                              <PromptInputAttachment data={attachment} />
                            )}
                          </PromptInputAttachments>
                        </PromptInputHeader>

                        <PromptInputBody>
                          <PromptInputTextarea
                            value={promptText}
                            onChange={(e) => setPromptText(e.target.value)}
                            placeholder={
                              loadingPdf
                                ? "Loading PDF..."
                                : pdfFile
                                  ? "Message AI..."
                                  : "PDF is not available"
                            }
                            disabled={isLoading || !pdfFile || loadingPdf}
                            className="focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none"
                          />
                        </PromptInputBody>

                        <PromptInputFooter className="items-end">
                          <PromptInputTools className="gap-2">
                            <PromptInputActionMenu>
                              <PromptInputActionMenuTrigger />
                              <PromptInputActionMenuContent>
                                <PromptInputActionAddAttachments />
                              </PromptInputActionMenuContent>
                            </PromptInputActionMenu>

                            <PromptInputButton
                              onClick={() => setUseMicrophone((v) => !v)}
                              variant={useMicrophone ? "default" : "ghost"}
                            >
                              <MicIcon size={16} />
                              <span className="sr-only">Microphone</span>
                            </PromptInputButton>

                            <PromptInputButton
                              onClick={() => setUseWebSearch((v) => !v)}
                              variant={useWebSearch ? "default" : "ghost"}
                            >
                              <GlobeIcon size={16} />
                              <span className="sr-only">Search</span>
                            </PromptInputButton>
                          </PromptInputTools>

                          <PromptInputSubmit
                            disabled={isLoading || !pdfFile || loadingPdf}
                            status={
                              chatError
                                ? "error"
                                : isLoading
                                  ? "streaming"
                                  : "ready"
                            }
                          >
                            {isLoading ? (
                              <Bot className="size-4" />
                            ) : (
                              <CheckIcon className="size-4" />
                            )}
                          </PromptInputSubmit>
                        </PromptInputFooter>
                      </PromptInput>
                    </div>
                  </div>
                </div>
              )}
              {activeTab === "note" && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  {/* Header with search and add button */}
                  <div className="border-b flex-shrink-0 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 size-4 text-muted-foreground" />
                        <Input
                          type="text"
                          placeholder="Tìm kiếm ghi chú..."
                          value={noteSearchQuery}
                          onChange={(e) => setNoteSearchQuery(e.target.value)}
                          className="pl-9 h-8"
                        />
                      </div>
                      <Button
                        type="button"
                        onClick={handleAddNote}
                        className="flex items-center gap-2 rounded-full px-4 py-1.5 h-8"
                      >
                        <Plus className="size-4" />
                        <span className="text-sm">Thêm ghi chú</span>
                      </Button>
                    </div>
                  </div>
                  {/* Notes List */}
                  <div className="flex-1 overflow-hidden">
                    <NoteList
                      notes={notes.filter((note) => {
                        if (!noteSearchQuery.trim()) return true;
                        const query = noteSearchQuery.toLowerCase();
                        const title = note.title.toLowerCase();
                        const content = (() => {
                          if (typeof window === "undefined") return "";
                          const div = document.createElement("div");
                          div.innerHTML = note.content;
                          return (
                            div.textContent ||
                            div.innerText ||
                            ""
                          ).toLowerCase();
                        })();
                        return title.includes(query) || content.includes(query);
                      })}
                      onNoteClick={handleEditNote}
                      onDelete={handleDeleteNote}
                      emptyMessage={
                        noteSearchQuery.trim()
                          ? "Không tìm thấy ghi chú nào"
                          : "Chưa có ghi chú nào"
                      }
                    />
                  </div>
                </div>
              )}
              {activeTab === "quiz" && !quizStarted && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  <ScrollArea className="flex-1">
                    <div className="p-6">
                      <div className="max-w-2xl mx-auto space-y-6">
                        <div>
                          <h2 className="text-2xl font-bold mb-2">
                            Kiểm tra kiến thức
                          </h2>
                          <p className="text-sm text-muted-foreground">
                            Chọn các chương bạn muốn kiểm tra
                          </p>
                        </div>

                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                if (selectedChapters.size === chapters.length) {
                                  setSelectedChapters(new Set());
                                } else {
                                  setSelectedChapters(
                                    new Set(chapters.map((_, idx) => idx))
                                  );
                                }
                              }}
                            >
                              {selectedChapters.size === chapters.length
                                ? "Bỏ chọn tất cả"
                                : "Chọn tất cả"}
                            </Button>
                          </div>

                          <div className="space-y-3">
                            {chapters.map((chapter, index) => (
                              <label
                                key={index}
                                className="flex items-center gap-3 p-4 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                              >
                                <input
                                  type="checkbox"
                                  checked={selectedChapters.has(index)}
                                  onChange={(e) => {
                                    const newSelected = new Set(
                                      selectedChapters
                                    );
                                    if (e.target.checked) {
                                      newSelected.add(index);
                                    } else {
                                      newSelected.delete(index);
                                    }
                                    setSelectedChapters(newSelected);
                                  }}
                                  className="size-4 rounded border-gray-300 text-primary focus:ring-primary"
                                />
                                <div className="flex-1">
                                  <div className="font-medium">
                                    {chapter.title}
                                  </div>
                                  <div className="text-sm text-muted-foreground">
                                    Trang {chapter.page}
                                  </div>
                                </div>
                              </label>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </ScrollArea>

                  <div className="border-t flex-shrink-0 px-6 py-4">
                    <Button
                      type="button"
                      className="w-full"
                      disabled={selectedChapters.size === 0}
                      onClick={() => {
                        setQuizStarted(true);
                        setCurrentQuestionIndex(0);
                        setSelectedAnswers([]);
                      }}
                    >
                      Bắt đầu
                    </Button>
                  </div>
                </div>
              )}
              {activeTab === "quiz" && quizStarted && !quizCompleted && (
                <div className="flex-1 flex flex-col">
                  <ScrollArea className="flex-1">
                    <div className="h-full flex flex-col p-6">
                      <div className="flex items-center justify-between mb-6">
                        <div className="flex-1">
                          <h2 className="text-2xl font-bold mb-2">
                            Câu hỏi {currentQuestionIndex + 1} /{" "}
                            {quizQuestions.length}
                          </h2>
                          <div className="w-full bg-muted rounded-full h-2">
                            <div
                              className="bg-primary h-2 rounded-full transition-all"
                              style={{
                                width: `${
                                  ((currentQuestionIndex + 1) /
                                    quizQuestions.length) *
                                  100
                                }%`,
                              }}
                            />
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setQuizStarted(false);
                            setCurrentQuestionIndex(0);
                            setSelectedAnswers([]);
                          }}
                        >
                          Quay lại
                        </Button>
                      </div>

                      <div className="flex-1 flex flex-col justify-center space-y-6">
                        <div className="text-xl font-semibold">
                          {quizQuestions[currentQuestionIndex].question}
                        </div>

                        <div className="space-y-3">
                          {quizQuestions[currentQuestionIndex].options.map(
                            (option, optionIndex) => (
                              <label
                                key={optionIndex}
                                className={`flex items-center gap-3 p-4 border rounded-lg cursor-pointer transition-colors ${
                                  selectedAnswers[currentQuestionIndex] ===
                                  optionIndex
                                    ? "bg-primary/10 border-primary"
                                    : "hover:bg-muted/50"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`question-${currentQuestionIndex}`}
                                  checked={
                                    selectedAnswers[currentQuestionIndex] ===
                                    optionIndex
                                  }
                                  onChange={() => {
                                    const newAnswers = [...selectedAnswers];
                                    newAnswers[currentQuestionIndex] =
                                      optionIndex;
                                    setSelectedAnswers(newAnswers);
                                  }}
                                  className="size-4 text-primary focus:ring-primary"
                                />
                                <span className="flex-1">{option}</span>
                              </label>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  </ScrollArea>

                  <div className="border-t flex-shrink-0 px-6 py-4">
                    <div className="flex items-center justify-between gap-4">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={currentQuestionIndex === 0}
                        onClick={() => {
                          setCurrentQuestionIndex((prev) =>
                            Math.max(0, prev - 1)
                          );
                        }}
                      >
                        Câu trước
                      </Button>
                      <div className="text-sm text-muted-foreground">
                        {selectedAnswers[currentQuestionIndex] !== undefined
                          ? "Đã chọn đáp án"
                          : "Chưa chọn đáp án"}
                      </div>
                      {currentQuestionIndex < quizQuestions.length - 1 ? (
                        <Button
                          type="button"
                          disabled={
                            selectedAnswers[currentQuestionIndex] === undefined
                          }
                          onClick={() => {
                            setCurrentQuestionIndex((prev) => prev + 1);
                          }}
                        >
                          Câu tiếp
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          disabled={
                            selectedAnswers[currentQuestionIndex] === undefined
                          }
                          onClick={() => {
                            // Calculate score
                            let correct = 0;
                            quizQuestions.forEach((question, index) => {
                              if (
                                selectedAnswers[index] ===
                                question.correctAnswer
                              ) {
                                correct++;
                              }
                            });
                            const score = {
                              correct,
                              total: quizQuestions.length,
                            };
                            setQuizScore(score);
                            setQuizCompleted(true);

                            // Save quiz history to localStorage
                            if (user) {
                              const quizHistoryKey = `quiz_history_${user.uid}`;
                              const existingHistory = localStorage.getItem(
                                quizHistoryKey
                              );
                              let history: Array<{
                                date: string;
                                score: { correct: number; total: number };
                                chapters: string[];
                              }> = [];

                              if (existingHistory) {
                                try {
                                  history = JSON.parse(existingHistory);
                                } catch (e) {
                                  console.error("Error parsing quiz history:", e);
                                }
                              }

                              // Get selected chapter titles
                              const selectedChapterTitles = Array.from(
                                selectedChapters
                              ).map((idx) => chapters[idx].title);

                              // Add new quiz result
                              history.unshift({
                                date: new Date().toISOString(),
                                score,
                                chapters: selectedChapterTitles,
                              });

                              // Keep only last 50 results
                              if (history.length > 50) {
                                history = history.slice(0, 50);
                              }

                              localStorage.setItem(
                                quizHistoryKey,
                                JSON.stringify(history)
                              );
                            }
                          }}
                        >
                          Hoàn thành
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {activeTab === "quiz" && quizCompleted && quizScore && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  <ScrollArea className="flex-1">
                    <div className="p-6">
                      <div className="max-w-2xl mx-auto space-y-6">
                        <div className="text-center space-y-4">
                          <div className="text-4xl font-bold">
                            {quizScore.correct} / {quizScore.total}
                          </div>
                          <div className="text-lg text-muted-foreground">
                            {quizScore.correct === quizScore.total
                              ? "Xuất sắc! Bạn đã trả lời đúng tất cả câu hỏi!"
                              : quizScore.correct >= quizScore.total * 0.7
                                ? "Tốt lắm! Bạn đã nắm được nội dung chính."
                                : "Cần cố gắng thêm. Hãy đọc lại tài liệu và thử lại nhé!"}
                          </div>
                          <div className="w-full bg-muted rounded-full h-3 mt-6">
                            <div
                              className={`h-3 rounded-full transition-all ${
                                quizScore.correct === quizScore.total
                                  ? "bg-green-500"
                                  : quizScore.correct >= quizScore.total * 0.7
                                    ? "bg-yellow-500"
                                    : "bg-red-500"
                              }`}
                              style={{
                                width: `${
                                  (quizScore.correct / quizScore.total) * 100
                                }%`,
                              }}
                            />
                          </div>
                        </div>

                        <div className="space-y-4">
                          <h3 className="font-semibold text-lg">
                            Chi tiết kết quả:
                          </h3>
                          {quizQuestions.map((question, index) => {
                            const userAnswer = selectedAnswers[index];
                            const isCorrect =
                              userAnswer === question.correctAnswer;
                            return (
                              <div
                                key={index}
                                className={`p-4 border rounded-lg ${
                                  isCorrect
                                    ? "bg-green-50 border-green-200"
                                    : "bg-red-50 border-red-200"
                                }`}
                              >
                                <div className="flex items-start justify-between mb-2">
                                  <div className="font-medium">
                                    Câu {index + 1}: {question.question}
                                  </div>
                                  <div
                                    className={`text-sm font-semibold ${
                                      isCorrect
                                        ? "text-green-600"
                                        : "text-red-600"
                                    }`}
                                  >
                                    {isCorrect ? "✓ Đúng" : "✗ Sai"}
                                  </div>
                                </div>
                                <div className="space-y-1 text-sm">
                                  <div>
                                    <span className="font-medium">
                                      Đáp án của bạn:{" "}
                                    </span>
                                    <span
                                      className={
                                        isCorrect
                                          ? "text-green-600"
                                          : "text-red-600"
                                      }
                                    >
                                      {question.options[userAnswer]}
                                    </span>
                                  </div>
                                  {!isCorrect && (
                                    <div>
                                      <span className="font-medium">
                                        Đáp án đúng:{" "}
                                      </span>
                                      <span className="text-green-600">
                                        {
                                          question.options[
                                            question.correctAnswer
                                          ]
                                        }
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </ScrollArea>

                  <div className="border-t flex-shrink-0 px-6 py-4">
                    <Button
                      type="button"
                      className="w-full"
                      onClick={() => {
                        setQuizStarted(false);
                        setQuizCompleted(false);
                        setQuizScore(null);
                        setCurrentQuestionIndex(0);
                        setSelectedAnswers([]);
                      }}
                    >
                      Làm bài mới
                    </Button>
                  </div>
                </div>
              )}
              {activeTab === "tutor" && (
                <div className="flex-1 flex flex-col overflow-hidden">
                  <div className="flex h-full">
                    {/* Sidebar Menu */}
                    <div className="w-64 border-r bg-muted/30 flex flex-col">
                      <div className="p-4 border-b">
                        <h3 className="font-semibold">Gia sư AI</h3>
                      </div>
                      <nav className="flex-1 p-2 space-y-1 overflow-y-auto">
                        {[
                          { id: "profile" as const, label: "Hồ sơ học tập", icon: "👤" },
                          { id: "assessment" as const, label: "Kiểm tra đầu vào", icon: "📝" },
                          { id: "qa" as const, label: "Hỏi – Đáp", icon: "💬" },
                          { id: "practice" as const, label: "Luyện tập", icon: "✏️" },
                          { id: "progress" as const, label: "Báo cáo tiến độ", icon: "📊" },
                          { id: "settings" as const, label: "Cài đặt", icon: "⚙️" },
                          { id: "schedule" as const, label: "Lịch học", icon: "📅" },
                        ].map((item) => (
                          <button
                            key={item.id}
                            onClick={() => setTutorScreen(item.id)}
                            className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                              tutorScreen === item.id
                                ? "bg-primary text-primary-foreground"
                                : "hover:bg-muted"
                            }`}
                          >
                            <span className="mr-2">{item.icon}</span>
                            {item.label}
                          </button>
                        ))}
                      </nav>
                    </div>

                    {/* Main Content */}
                    <div className="flex-1 flex flex-col overflow-hidden">
                      {tutorScreen === "profile" && (
                        <ScrollArea className="flex-1">
                          <div className="p-6">
                            <div className="max-w-3xl mx-auto space-y-6">
                              <div>
                                <h2 className="text-2xl font-bold mb-2">
                                  Hồ sơ học tập
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                  Thiết lập thông tin học tập của bạn
                                </p>
                              </div>

                              <Card>
                                <CardHeader>
                                  <CardTitle>Thông tin cơ bản</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Trình độ hiện tại
                                    </label>
                                    <select className="w-full px-3 py-2 border rounded-lg">
                                      <option>Mới bắt đầu</option>
                                      <option>Cơ bản</option>
                                      <option>Trung bình</option>
                                      <option>Nâng cao</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Mục tiêu học tập
                                    </label>
                                    <Input
                                      placeholder="Ví dụ: Thi đại học trong 6 tháng"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Lịch học
                                    </label>
                                    <Input
                                      type="text"
                                      placeholder="Ví dụ: 2 giờ/ngày, từ 19:00-21:00"
                                    />
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Môn/Skill ưu tiên
                                    </label>
                                    <Input
                                      placeholder="Ví dụ: Toán, Văn, Tiếng Anh"
                                    />
                                  </div>
                                  <Button className="w-full">Lưu hồ sơ</Button>
                                </CardContent>
                              </Card>
                            </div>
                          </div>
                        </ScrollArea>
                      )}

                      {tutorScreen === "assessment" && (
                        <ScrollArea className="flex-1">
                          <div className="p-6">
                            <div className="max-w-3xl mx-auto space-y-6">
                              <div>
                                <h2 className="text-2xl font-bold mb-2">
                                  Kiểm tra đầu vào
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                  Đánh giá trình độ và phát hiện lỗ hổng kiến thức
                                </p>
                              </div>

                              <Card>
                                <CardHeader>
                                  <CardTitle>Bài kiểm tra nhanh</CardTitle>
                                  <CardDescription>
                                    Trả lời các câu hỏi để xác định level và điểm mạnh/yếu
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div className="text-center py-8">
                                    <p className="text-muted-foreground mb-4">
                                      Bài kiểm tra sẽ giúp đánh giá:
                                    </p>
                                    <ul className="text-left space-y-2 text-sm text-muted-foreground">
                                      <li>• Trình độ hiện tại của bạn</li>
                                      <li>• Lỗ hổng kiến thức cần bổ sung</li>
                                      <li>• Điểm mạnh và điểm yếu theo từng chủ đề</li>
                                    </ul>
                                  </div>
                                  <Button className="w-full">
                                    Bắt đầu kiểm tra
                                  </Button>
                                </CardContent>
                              </Card>
                            </div>
                          </div>
                        </ScrollArea>
                      )}

                      {tutorScreen === "qa" && (
                        <div className="flex-1 flex flex-col overflow-hidden">
                          <Conversation className="flex-1">
                            <ConversationEmptyState
                              title="Hỏi – Đáp với Gia sư AI"
                              description="Đặt câu hỏi về nội dung tài liệu. Gia sư AI sẽ giải thích theo nhiều cách khác nhau để bạn dễ hiểu nhất."
                            />
                          </Conversation>
                          <div className="shrink-0 grid gap-4 pt-4 pb-6">
                            <div className="w-full px-4">
                              <PromptInput
                                globalDrop
                                multiple
                                onSubmit={(message) => {
                                  // TODO: Handle tutor Q&A
                                  console.log("Tutor Q&A:", message);
                                }}
                              >
                                <PromptInputBody>
                                  <PromptInputTextarea
                                    placeholder="Hỏi gia sư AI về nội dung tài liệu..."
                                    className="focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none"
                                  />
                                </PromptInputBody>
                                <PromptInputFooter>
                                  <PromptInputSubmit status="ready">
                                    <CheckIcon className="size-4" />
                                  </PromptInputSubmit>
                                </PromptInputFooter>
                              </PromptInput>
                            </div>
                          </div>
                        </div>
                      )}

                      {tutorScreen === "practice" && (
                        <ScrollArea className="flex-1">
                          <div className="p-6">
                            <div className="max-w-3xl mx-auto space-y-6">
                              <div>
                                <h2 className="text-2xl font-bold mb-2">
                                  Luyện tập thông minh
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                  Bài tập được tạo tự động phù hợp với level và chủ đề của bạn
                                </p>
                              </div>

                              <Card>
                                <CardHeader>
                                  <CardTitle>Tạo bài tập</CardTitle>
                                  <CardDescription>
                                    Chọn chủ đề và độ khó để tạo bài tập phù hợp
                                  </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Chủ đề
                                    </label>
                                    <select className="w-full px-3 py-2 border rounded-lg">
                                      <option>Tất cả chủ đề</option>
                                      <option>Chương 1: Đọc sách để làm gì?</option>
                                      <option>Chương 2: Tôi nên đọc sách gì?</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Độ khó
                                    </label>
                                    <select className="w-full px-3 py-2 border rounded-lg">
                                      <option>Dễ</option>
                                      <option>Trung bình</option>
                                      <option>Khó</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Số lượng câu hỏi
                                    </label>
                                    <Input type="number" defaultValue={10} min={1} max={50} />
                                  </div>
                                  <Button className="w-full">
                                    Tạo bài tập
                                  </Button>
                                </CardContent>
                              </Card>
                            </div>
                          </div>
                        </ScrollArea>
                      )}

                      {tutorScreen === "progress" && (
                        <ScrollArea className="flex-1">
                          <div className="p-6">
                            <div className="max-w-3xl mx-auto space-y-6">
                              <div>
                                <h2 className="text-2xl font-bold mb-2">
                                  Báo cáo tiến độ
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                  Theo dõi quá trình học tập của bạn
                                </p>
                              </div>

                              <div className="grid gap-4 md:grid-cols-3">
                                <Card>
                                  <CardHeader>
                                    <CardTitle className="text-sm">
                                      Lộ trình hoàn thành
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent>
                                    <div className="text-3xl font-bold">45%</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      9/20 chủ đề
                                    </p>
                                  </CardContent>
                                </Card>
                                <Card>
                                  <CardHeader>
                                    <CardTitle className="text-sm">
                                      Điểm trung bình
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent>
                                    <div className="text-3xl font-bold">8.5</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      / 10 điểm
                                    </p>
                                  </CardContent>
                                </Card>
                                <Card>
                                  <CardHeader>
                                    <CardTitle className="text-sm">
                                      Ngày học liên tiếp
                                    </CardTitle>
                                  </CardHeader>
                                  <CardContent>
                                    <div className="text-3xl font-bold">7</div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                      ngày
                                    </p>
                                  </CardContent>
                                </Card>
                              </div>

                              <Card>
                                <CardHeader>
                                  <CardTitle>Chủ đề cần cải thiện</CardTitle>
                                </CardHeader>
                                <CardContent>
                                  <div className="space-y-2">
                                    <div className="flex items-center justify-between p-3 border rounded-lg">
                                      <span>Chương 5: Làm thế nào để đọc được nhiều hơn?</span>
                                      <span className="text-sm text-muted-foreground">
                                        Điểm: 6.0/10
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between p-3 border rounded-lg">
                                      <span>Chương 8: Làm sao để đọc sâu và hiểu kĩ?</span>
                                      <span className="text-sm text-muted-foreground">
                                        Điểm: 6.5/10
                                      </span>
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            </div>
                          </div>
                        </ScrollArea>
                      )}

                      {tutorScreen === "settings" && (
                        <ScrollArea className="flex-1">
                          <div className="p-6">
                            <div className="max-w-3xl mx-auto space-y-6">
                              <div>
                                <h2 className="text-2xl font-bold mb-2">
                                  Cài đặt phong cách gia sư
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                  Tùy chỉnh cách gia sư AI tương tác với bạn
                                </p>
                              </div>

                              <Card>
                                <CardHeader>
                                  <CardTitle>Phong cách giảng dạy</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Tông giọng
                                    </label>
                                    <select className="w-full px-3 py-2 border rounded-lg">
                                      <option>Nghiêm túc</option>
                                      <option>Ngắn gọn</option>
                                      <option>Vui vẻ, thân thiện</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Phong cách giải thích
                                    </label>
                                    <select className="w-full px-3 py-2 border rounded-lg">
                                      <option>Nhiều ví dụ thực tế</option>
                                      <option>Thiên về lý thuyết</option>
                                      <option>Cân bằng</option>
                                    </select>
                                  </div>
                                  <div>
                                    <label className="text-sm font-medium mb-2 block">
                                      Độ chi tiết
                                    </label>
                                    <select className="w-full px-3 py-2 border rounded-lg">
                                      <option>Rất chi tiết</option>
                                      <option>Chi tiết</option>
                                      <option>Ngắn gọn</option>
                                    </select>
                                  </div>
                                  <Button className="w-full">Lưu cài đặt</Button>
                                </CardContent>
                              </Card>
                            </div>
                          </div>
                        </ScrollArea>
                      )}

                      {tutorScreen === "schedule" && (
                        <ScrollArea className="flex-1">
                          <div className="p-6">
                            <div className="max-w-3xl mx-auto space-y-6">
                              <div>
                                <h2 className="text-2xl font-bold mb-2">
                                  Lịch học & Nhắc nhở
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                  Quản lý lịch học và nhận nhắc nhở tự động
                                </p>
                              </div>

                              <Card>
                                <CardHeader>
                                  <CardTitle>Lịch học tuần này</CardTitle>
                                </CardHeader>
                                <CardContent>
                                  <div className="space-y-3">
                                    <div className="flex items-center justify-between p-3 border rounded-lg">
                                      <div>
                                        <div className="font-medium">Thứ 2, 20/01</div>
                                        <div className="text-sm text-muted-foreground">
                                          19:00 - 21:00
                                        </div>
                                      </div>
                                      <Button variant="outline" size="sm">
                                        Xem chi tiết
                                      </Button>
                                    </div>
                                    <div className="flex items-center justify-between p-3 border rounded-lg">
                                      <div>
                                        <div className="font-medium">Thứ 4, 22/01</div>
                                        <div className="text-sm text-muted-foreground">
                                          19:00 - 21:00
                                        </div>
                                      </div>
                                      <Button variant="outline" size="sm">
                                        Xem chi tiết
                                      </Button>
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>

                              <Card>
                                <CardHeader>
                                  <CardTitle>Nhắc nhở</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <div className="font-medium">Nhắc lịch học</div>
                                      <div className="text-sm text-muted-foreground">
                                        Nhắc 30 phút trước giờ học
                                      </div>
                                    </div>
                                    <input type="checkbox" defaultChecked />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <div>
                                      <div className="font-medium">Nhắc ôn lại</div>
                                      <div className="text-sm text-muted-foreground">
                                        Nhắc ôn lại những phần hay quên
                                      </div>
                                    </div>
                                    <input type="checkbox" defaultChecked />
                                  </div>
                                  <Button className="w-full">Lưu cài đặt</Button>
                                </CardContent>
                              </Card>
                            </div>
                          </div>
                        </ScrollArea>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </ResizablePanel>
      </ResizablePanelGroup>

      {/* Note Editor Dialog */}
      <Dialog open={isEditorOpen} onOpenChange={setIsEditorOpen}>
        <DialogContent className="max-w-4xl h-[80vh] flex flex-col p-0">
          <DialogHeader className="px-6 pt-6 pb-0">
            <div className="flex items-center justify-between">
              <DialogTitle>
                {editingNote ? "Chỉnh sửa ghi chú" : "Thêm ghi chú mới"}
              </DialogTitle>
              {editingNote && (
                <div className="flex items-center gap-2 bg-muted/60 rounded-full p-1 border border-border">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={`px-3 py-1 h-8 rounded-full ${
                      noteEditorTab === "edit" ? "bg-background shadow-sm" : ""
                    }`}
                    onClick={() => setNoteEditorTab("edit")}
                  >
                    Chỉnh sửa
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={`px-3 py-1 h-8 rounded-full ${
                      noteEditorTab === "chat" ? "bg-background shadow-sm" : ""
                    }`}
                    onClick={() => setNoteEditorTab("chat")}
                  >
                    <MessageSquare className="size-4 mr-1" />
                    Trò chuyện
                  </Button>
                </div>
              )}
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-hidden flex flex-col px-6 pb-6">
            {noteEditorTab === "edit" ? (
              <NoteEditor
                title={editingNote?.title || ""}
                content={editingNote?.content || ""}
                onSave={handleSaveNote}
                onCancel={handleCancelEdit}
                placeholder="Start writing..."
              />
            ) : (
              <div className="flex-1 flex flex-col overflow-hidden min-h-0">
                {noteChatMessages.length === 0 && !noteChatError ? (
                  <ScrollArea className="flex-1">
                    <div className="p-6">
                      <div className="max-w-2xl mx-auto space-y-4">
                        <div className="space-y-2">
                          <h3 className="text-lg font-semibold">
                            {editingNote?.title || "Ghi chú"}
                          </h3>
                          <div className="text-sm text-muted-foreground">
                            {editingNote?.createdAt &&
                              (() => {
                                try {
                                  const date =
                                    typeof editingNote.createdAt === "string"
                                      ? new Date(editingNote.createdAt)
                                      : editingNote.createdAt;
                                  const year = date.getFullYear();
                                  const month = String(
                                    date.getMonth() + 1
                                  ).padStart(2, "0");
                                  const day = String(date.getDate()).padStart(
                                    2,
                                    "0"
                                  );
                                  const hours = String(
                                    date.getHours()
                                  ).padStart(2, "0");
                                  const minutes = String(
                                    date.getMinutes()
                                  ).padStart(2, "0");
                                  return `${year}.${month}.${day} ${hours}:${minutes}`;
                                } catch {
                                  return "";
                                }
                              })()}
                          </div>
                        </div>
                        <div className="prose prose-sm max-w-none border rounded-lg p-4 bg-muted/30">
                          <div
                            dangerouslySetInnerHTML={{
                              __html: editingNote?.content || "",
                            }}
                          />
                        </div>
                        <div className="text-sm text-muted-foreground text-center pt-4">
                          Hỏi AI về nội dung ghi chú này...
                        </div>
                      </div>
                    </div>
                  </ScrollArea>
                ) : (
                  <Conversation className="flex-1 min-h-0">
                    <ConversationContent>
                      {noteChatError && (
                        <div className="text-destructive text-sm border border-destructive/20 bg-destructive/5 px-3 py-2 rounded-lg">
                          {noteChatError.message ||
                            "Failed to get response from AI"}
                        </div>
                      )}
                      {noteChatMessages.map((message) => {
                        const textContent = message.parts
                          .filter((part) => part.type === "text")
                          .map((part) =>
                            part.type === "text" ? part.text : ""
                          )
                          .join("\n\n");

                        const sources =
                          message.role === "assistant" && message.sources
                            ? message.sources
                            : [];
                        const parsedContent = textContent;

                        return (
                          <Message from={message.role} key={message.id}>
                            <MessageContent>
                              {message.isTyping ? (
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Shimmer duration={1.5}>
                                    AI đang suy nghĩ
                                  </Shimmer>
                                  <span className="animate-pulse">...</span>
                                </div>
                              ) : (
                                <MessageResponse className="whitespace-pre-wrap text-sm leading-relaxed">
                                  {parsedContent || ""}
                                </MessageResponse>
                              )}
                            </MessageContent>
                          </Message>
                        );
                      })}
                    </ConversationContent>
                    <ConversationScrollButton />
                  </Conversation>
                )}

                <div className="shrink-0 pt-4">
                  <PromptInput
                    onSubmit={(message, event) => {
                      setNoteChatPromptText("");
                      void handleNoteChatSubmit(message, event);
                    }}
                  >
                    <PromptInputBody>
                      <PromptInputTextarea
                        value={noteChatPromptText}
                        onChange={(e) => setNoteChatPromptText(e.target.value)}
                        placeholder="Hỏi về ghi chú này..."
                        disabled={noteChatLoading || !editingNote}
                        className="focus-visible:ring-0 focus-visible:ring-offset-0 focus-visible:outline-none"
                      />
                    </PromptInputBody>

                    <PromptInputFooter className="items-end">
                      <PromptInputSubmit
                        disabled={noteChatLoading || !editingNote}
                        status={
                          noteChatError
                            ? "error"
                            : noteChatLoading
                              ? "streaming"
                              : "ready"
                        }
                      >
                        {noteChatLoading ? (
                          <Bot className="size-4" />
                        ) : (
                          <CheckIcon className="size-4" />
                        )}
                      </PromptInputSubmit>
                    </PromptInputFooter>
                  </PromptInput>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
