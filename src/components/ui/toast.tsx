"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { Toast as RToast } from "radix-ui";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; title: string; description?: string; tone: ToastTone };
type ToastApi = { toast: (t: Omit<ToastItem, "id">) => void };

const ToastContext = createContext<ToastApi | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used inside <ToastProvider>");
  return ctx;
}

const icons = { success: CheckCircle2, error: AlertCircle, info: Info } as const;

export function ToastProvider({ children, closeLabel }: { children: React.ReactNode; closeLabel: string }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const toast = useCallback((t: Omit<ToastItem, "id">) => {
    setItems((prev) => [...prev, { ...t, id: Date.now() + Math.random() }]);
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      <RToast.Provider swipeDirection="down" duration={5000}>
        {children}
        {items.map((t) => {
          const Icon = icons[t.tone];
          return (
            <RToast.Root
              key={t.id}
              type={t.tone === "error" ? "foreground" : "background"}
              onOpenChange={(open) => !open && setItems((prev) => prev.filter((x) => x.id !== t.id))}
              className={cn(
                "flex items-start gap-3 rounded-lg border bg-surface p-4 shadow-raised",
                t.tone === "success" && "border-success/40",
                t.tone === "error" && "border-danger/50",
                t.tone === "info" && "border-border",
              )}
            >
              <Icon
                aria-hidden
                className={cn(
                  "mt-0.5 size-5 shrink-0",
                  t.tone === "success" && "text-success",
                  t.tone === "error" && "text-danger",
                  t.tone === "info" && "text-foreground",
                )}
              />
              <div className="flex-1">
                <RToast.Title className="text-small font-semibold text-foreground">{t.title}</RToast.Title>
                {t.description ? (
                  <RToast.Description className="mt-0.5 text-small text-body">{t.description}</RToast.Description>
                ) : null}
              </div>
              <RToast.Close aria-label={closeLabel} className="rounded-sm p-1 text-muted hover:text-foreground">
                <X className="size-4" aria-hidden />
              </RToast.Close>
            </RToast.Root>
          );
        })}
        <RToast.Viewport className="fixed inset-x-0 bottom-[calc(var(--tabbar-height)+var(--safe-bottom)+0.75rem)] z-[60] mx-auto flex w-full max-w-md flex-col gap-2 px-4 outline-none lg:right-6 lg:bottom-6 lg:left-auto lg:mx-0" />
      </RToast.Provider>
    </ToastContext.Provider>
  );
}
