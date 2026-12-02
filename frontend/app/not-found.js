"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ArrowLeft, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  const router = useRouter();
  return (
    <main className="flex min-h-screen flex-1 items-center justify-center px-4 py-12">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        <p className="text-gradient-brand text-6xl font-semibold tracking-tighter">404</p>
        <h1 className="mt-4 text-xl font-semibold">This page doesn&apos;t exist</h1>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          The link may be broken, or the page may have moved.
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Button nativeButton={false} render={<Link href="/dashboard" />}>
            <LayoutDashboard className="h-4 w-4" />
            Go to dashboard
          </Button>
          <Button variant="ghost" onClick={() => router.back()}>
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>
      </motion.div>
    </main>
  );
}
