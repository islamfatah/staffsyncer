"use client";
import { useFormStatus } from "react-dom";
import { LoadingDots } from "@/components/LoadingDots";

export function SubmitButton({ children, className = "btn btn-primary" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className={className}>
      {pending ? <LoadingDots /> : children}
    </button>
  );
}
