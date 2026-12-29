"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export function BackButton({ href, label = "Quay lại" }: { href: string; label?: string }) {
  return (
    <Link
      href={href}
      className="btn-ghost !py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
    >
      <ArrowLeft className="w-3.5 h-3.5" />
      {label}
    </Link>
  );
}
