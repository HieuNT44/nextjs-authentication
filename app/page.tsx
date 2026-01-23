"use client";

import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/firebase/auth";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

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

  // Redirect to dashboard if user is logged in
  router.push("/dashboard");
  return null;
}

