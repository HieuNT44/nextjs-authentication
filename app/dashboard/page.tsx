"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signOut, useAuth } from "@/lib/firebase/auth";
import { cn } from "@/lib/utils";
import {
  BookCheck,
  BookOpen,
  Clock,
  FileText,
  History,
  Home,
  LayoutDashboard,
  LogOut,
  ClipboardList,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface ReadingStats {
  totalDocuments: number;
  booksRead: number;
  booksUnread: number;
  totalReadingTime: number; // in minutes
  readingHistory: Array<{
    date: string;
    pages: number;
    time: number; // in minutes
  }>;
}

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042"];

type MenuItem = "dashboard" | "documents" | "history" | "quiz-history";

export default function DashboardPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [activeMenu, setActiveMenu] = useState<MenuItem>("dashboard");
  const [stats, setStats] = useState<ReadingStats>({
    totalDocuments: 0,
    booksRead: 0,
    booksUnread: 0,
    totalReadingTime: 0,
    readingHistory: [],
  });
  const [quizHistory, setQuizHistory] = useState<
    Array<{
      date: string;
      score: { correct: number; total: number };
      chapters: string[];
    }>
  >([]);

  useEffect(() => {
    if (user) {
      loadReadingStats();
      loadQuizHistory();
    }
  }, [user]);

  const loadQuizHistory = () => {
    if (!user || typeof window === "undefined") return;
    const quizHistoryData = localStorage.getItem(`quiz_history_${user.uid}`);
    if (quizHistoryData) {
      try {
        const parsed = JSON.parse(quizHistoryData);
        setQuizHistory(parsed);
      } catch (e) {
        console.error("Error parsing quiz history:", e);
      }
    }
  };

  const loadReadingStats = () => {
    if (!user || typeof window === "undefined") return;

    // Load total documents (for now, we'll use 1 as we only have one PDF)
    const totalDocs = 1;

    // Load reading progress
    const savedPage = localStorage.getItem(`reading_page_${user.uid}`);
    const lastPage = savedPage ? parseInt(savedPage, 10) : 0;
    const totalPages = 100; // Default total pages
    const booksRead = lastPage >= totalPages * 0.8 ? 1 : 0; // Consider read if >= 80%
    const booksUnread = totalDocs - booksRead;

    // Load reading time history
    const readingTimeData = localStorage.getItem(`reading_time_${user.uid}`);
    let totalTime = 0;
    let history: Array<{ date: string; pages: number; time: number }> = [];

    if (readingTimeData) {
      try {
        const parsed = JSON.parse(readingTimeData);
        totalTime = parsed.totalTime || 0;
        history = parsed.history || [];
      } catch (e) {
        console.error("Error parsing reading time data:", e);
      }
    }

    // Generate sample data for last 7 days if no history
    if (history.length === 0) {
      const today = new Date();
      history = Array.from({ length: 7 }, (_, i) => {
        const date = new Date(today);
        date.setDate(date.getDate() - (6 - i));
        return {
          date: date.toISOString().split("T")[0],
          pages: Math.floor(Math.random() * 10) + 5,
          time: Math.floor(Math.random() * 60) + 15,
        };
      });
      totalTime = history.reduce((sum, h) => sum + h.time, 0);
    }

    setStats({
      totalDocuments: totalDocs,
      booksRead,
      booksUnread,
      totalReadingTime: totalTime,
      readingHistory: history,
    });
  };

  const formatTime = (minutes: number): string => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0) {
      return `${hours} giờ ${mins} phút`;
    }
    return `${mins} phút`;
  };

  // Prepare data for charts
  const readingHistoryData = stats.readingHistory.map((h) => ({
    date: new Date(h.date).toLocaleDateString("vi-VN", {
      month: "short",
      day: "numeric",
    }),
    pages: h.pages,
    time: h.time,
  }));

  const readingStatusData = [
    { name: "Đã đọc", value: stats.booksRead, color: COLORS[1] },
    { name: "Chưa đọc", value: stats.booksUnread, color: COLORS[0] },
  ];

  if (loading) {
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

  const handleLogout = async () => {
    await signOut();
    router.push("/login");
    router.refresh();
  };

  const menuItems = [
    {
      id: "dashboard" as MenuItem,
      label: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      id: "documents" as MenuItem,
      label: "Danh sách tài liệu",
      icon: FileText,
    },
    {
      id: "history" as MenuItem,
      label: "Lịch sử học tập",
      icon: History,
    },
    {
      id: "quiz-history" as MenuItem,
      label: "Lịch sử Kiểm tra",
      icon: ClipboardList,
    },
  ];

  return (
    <div className="h-screen bg-background flex overflow-hidden">
      {/* Sidebar */}
      <div className="w-64 border-r bg-card flex flex-col h-full overflow-hidden">
        <div className="p-6 border-b flex-shrink-0">
          <h2 className="text-lg font-semibold">Libertu AI</h2>
        </div>
        <nav className="flex-1 p-4 space-y-2 overflow-hidden min-h-0">
          <Button
            variant="outline"
            onClick={() => router.push("/pdf-chat")}
            className="w-full justify-start gap-3 mb-2"
          >
            <BookOpen className="size-5" />
            <span>Đọc tiếp tài liệu</span>
          </Button>
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveMenu(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-colors",
                  activeMenu === item.id
                    ? "bg-primary text-primary-foreground"
                    : "hover:bg-muted text-muted-foreground hover:text-foreground"
                )}
              >
                <Icon className="size-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
        <div className="p-4 border-t space-y-2 flex-shrink-0">
          <Button
            variant="ghost"
            onClick={handleLogout}
            className="w-full justify-start gap-3 text-destructive hover:text-destructive"
          >
            <LogOut className="size-5" />
            <span>Đăng xuất</span>
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6">
          {activeMenu === "dashboard" && (
            <div className="mx-auto max-w-7xl space-y-6">
              {/* Header */}
              <div>
                <h1 className="text-3xl font-bold">Dashboard Đọc Sách</h1>
                <p className="text-muted-foreground">
                  Tổng quan quá trình đọc của bạn
                </p>
              </div>

              {/* Stats Cards */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Tổng số tài liệu
                    </CardTitle>
                    <FileText className="size-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {stats.totalDocuments}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Tài liệu trong hệ thống
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Sách đã đọc
                    </CardTitle>
                    <BookCheck className="size-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{stats.booksRead}</div>
                    <p className="text-xs text-muted-foreground">
                      Đã hoàn thành đọc
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Sách chưa đọc
                    </CardTitle>
                    <BookOpen className="size-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {stats.booksUnread}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Đang đọc hoặc chưa bắt đầu
                    </p>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium">
                      Thời gian đọc
                    </CardTitle>
                    <Clock className="size-4 text-muted-foreground" />
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      {formatTime(stats.totalReadingTime)}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Tổng thời gian đã đọc
                    </p>
                  </CardContent>
                </Card>
              </div>

              {/* Charts */}
              <div className="grid gap-4 md:grid-cols-2">
                {/* Reading Status Pie Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle>Trạng thái đọc sách</CardTitle>
                    <CardDescription>
                      Phân bổ sách đã đọc và chưa đọc
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <PieChart>
                        <Pie
                          data={readingStatusData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) =>
                            `${name}: ${percent ? (percent * 100).toFixed(0) : 0}%`
                          }
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {readingStatusData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                {/* Reading Time Line Chart */}
                <Card>
                  <CardHeader>
                    <CardTitle>Thời gian đọc theo ngày</CardTitle>
                    <CardDescription>
                      Thời gian đọc trong 7 ngày qua
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ResponsiveContainer width="100%" height={300}>
                      <LineChart data={readingHistoryData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="time"
                          stroke="#8884d8"
                          name="Thời gian (phút)"
                          strokeWidth={2}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </div>

              {/* Pages Read Bar Chart */}
              <Card>
                <CardHeader>
                  <CardTitle>Số trang đọc theo ngày</CardTitle>
                  <CardDescription>
                    Số trang đã đọc trong 7 ngày qua
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={readingHistoryData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="pages" fill="#8884d8" name="Số trang" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </div>
          )}

          {activeMenu === "documents" && (
            <div className="mx-auto max-w-7xl space-y-6">
              <div>
                <h1 className="text-3xl font-bold">Danh sách tài liệu</h1>
                <p className="text-muted-foreground">
                  Quản lý các tài liệu của bạn
                </p>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Tài liệu hiện có</CardTitle>
                  <CardDescription>
                    Danh sách các tài liệu trong hệ thống
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {/* Active document */}
                    <div className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex items-center gap-4">
                        <FileText className="size-8 text-muted-foreground" />
                        <div>
                          <h3 className="font-semibold">
                            Doc-sach-thong-minh-2024-v1.pdf
                          </h3>
                          <p className="text-sm text-muted-foreground">
                            Tài liệu đọc sách thông minh
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="text-sm font-medium">
                            {typeof window !== "undefined" && user
                              ? (() => {
                                  const savedPage = localStorage.getItem(
                                    `reading_page_${user.uid}`
                                  );
                                  const lastPage = savedPage
                                    ? parseInt(savedPage, 10)
                                    : 0;
                                  return lastPage > 0
                                    ? `Trang ${lastPage}`
                                    : "Chưa đọc";
                                })()
                              : "Chưa đọc"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Tiến độ: 25%
                          </p>
                        </div>
                        <Button
                          onClick={() => router.push("/pdf-chat")}
                          variant="outline"
                        >
                          Mở
                        </Button>
                      </div>
                    </div>

                    {/* Mock documents */}
                    {[
                      {
                        title: "Atomic Habits - James Clear",
                        description:
                          "Cuốn sách về thói quen và cách xây dựng chúng",
                        pages: 320,
                        progress: 0,
                      },
                      {
                        title: "Sapiens - Yuval Noah Harari",
                        description:
                          "Lịch sử loài người từ thời kỳ đồ đá đến hiện đại",
                        pages: 464,
                        progress: 0,
                      },
                      {
                        title: "The 7 Habits of Highly Effective People",
                        description: "7 thói quen của người thành đạt",
                        pages: 384,
                        progress: 0,
                      },
                    ].map((doc, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-4 border rounded-lg opacity-60"
                      >
                        <div className="flex items-center gap-4">
                          <FileText className="size-8 text-muted-foreground" />
                          <div>
                            <h3 className="font-semibold">{doc.title}</h3>
                            <p className="text-sm text-muted-foreground">
                              {doc.description}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="text-right">
                            <p className="text-sm font-medium">Chưa đọc</p>
                            <p className="text-xs text-muted-foreground">
                              Tiến độ: 0%
                            </p>
                          </div>
                          <Button variant="outline" disabled>
                            Mở
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeMenu === "history" && (
            <div className="mx-auto max-w-7xl space-y-6">
              <div>
                <h1 className="text-3xl font-bold">Lịch sử học tập</h1>
                <p className="text-muted-foreground">
                  Xem lại quá trình học tập của bạn
                </p>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Lịch sử đọc</CardTitle>
                  <CardDescription>
                    Chi tiết thời gian và số trang đã đọc
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {stats.readingHistory.length > 0 ? (
                      <div className="space-y-2">
                        {stats.readingHistory.map((entry, index) => {
                          const date = new Date(entry.date);
                          const formattedDate = date.toLocaleDateString(
                            "vi-VN",
                            {
                              year: "numeric",
                              month: "long",
                              day: "numeric",
                            }
                          );
                          return (
                            <div
                              key={index}
                              className="flex items-center justify-between p-4 border rounded-lg"
                            >
                              <div>
                                <p className="font-medium">{formattedDate}</p>
                                <p className="text-sm text-muted-foreground">
                                  {entry.pages} trang • {formatTime(entry.time)}
                                </p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-muted-foreground text-center py-8">
                        Chưa có lịch sử đọc
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeMenu === "quiz-history" && (
            <div className="mx-auto max-w-7xl space-y-6">
              <div>
                <h1 className="text-3xl font-bold">Lịch sử Kiểm tra</h1>
                <p className="text-muted-foreground">
                  Xem lại các bài kiểm tra đã làm
                </p>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Lịch sử kiểm tra</CardTitle>
                  <CardDescription>
                    Danh sách các bài kiểm tra bạn đã hoàn thành
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {quizHistory.length > 0 ? (
                      quizHistory.map((quiz, index) => {
                        const date = new Date(quiz.date);
                        const formattedDate = date.toLocaleDateString("vi-VN", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        });
                        const percentage = Math.round(
                          (quiz.score.correct / quiz.score.total) * 100
                        );
                        return (
                          <div
                            key={index}
                            className="flex items-center justify-between p-4 border rounded-lg"
                          >
                            <div className="flex-1">
                              <div className="font-medium mb-1">
                                {formattedDate}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {quiz.chapters.length > 0
                                  ? `Chương: ${quiz.chapters.join(", ")}`
                                  : "Tất cả các chương"}
                              </div>
                            </div>
                            <div className="text-right ml-4">
                              <div
                                className={`text-2xl font-bold ${
                                  percentage >= 70
                                    ? "text-green-600"
                                    : percentage >= 50
                                    ? "text-yellow-600"
                                    : "text-red-600"
                                }`}
                              >
                                {quiz.score.correct} / {quiz.score.total}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {percentage}%
                              </div>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <p className="text-muted-foreground text-center py-8">
                        Chưa có lịch sử kiểm tra
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
