"use client";

import { AlertDialog, Dialog as RDialog } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

const overlay = "fixed inset-0 z-50 bg-[rgb(0_24_51/0.45)] backdrop-blur-[2px]";
const panel = cn(
  "fixed z-50 flex w-full flex-col gap-4 bg-surface p-6 shadow-raised outline-none",
  "inset-x-0 bottom-0 rounded-t-xl pb-[calc(1.5rem+var(--safe-bottom))]",
  "sm:inset-x-auto sm:bottom-auto sm:top-1/2 sm:left-1/2 sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl sm:pb-6",
);

export const Dialog = RDialog.Root;
export const DialogTrigger = RDialog.Trigger;
export const DialogClose = RDialog.Close;

export function DialogContent({
  title,
  description,
  closeLabel,
  children,
  className,
}: {
  title: string;
  description?: string;
  closeLabel: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <RDialog.Portal>
      <RDialog.Overlay className={overlay} />
      <RDialog.Content className={cn(panel, className)} {...(description ? {} : { "aria-describedby": undefined })}>
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <RDialog.Title className="text-h2 font-semibold text-foreground">{title}</RDialog.Title>
            {description ? (
              <RDialog.Description className="mt-1.5 text-small text-body">{description}</RDialog.Description>
            ) : null}
          </div>
          <RDialog.Close asChild>
            <Button variant="ghost" size="icon" aria-label={closeLabel} className="-mt-2 -mr-2">
              <X aria-hidden />
            </Button>
          </RDialog.Close>
        </div>
        {children}
      </RDialog.Content>
    </RDialog.Portal>
  );
}

type ConfirmDialogProps = {
  trigger: React.ReactNode;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void | Promise<void>;
  /** destructive = red outline confirm (delete, leave class, sign out). */
  tone?: "destructive" | "accent";
  icon?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

/** Confirmation for destructive or significant actions (Master-Prompt §5, §31). */
export function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  tone = "destructive",
  icon,
  open,
  onOpenChange,
}: ConfirmDialogProps) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content className={cn(panel, "items-center text-center")}>
          {icon ? (
            <span
              aria-hidden
              className={cn(
                "grid size-14 place-items-center rounded-full [&_svg]:size-7",
                tone === "destructive" ? "bg-danger-surface text-danger" : "bg-surface-selected text-foreground",
              )}
            >
              {icon}
            </span>
          ) : null}
          <AlertDialog.Title className="text-h2 font-semibold text-foreground">{title}</AlertDialog.Title>
          <AlertDialog.Description className="text-small text-body">{description}</AlertDialog.Description>
          <div className="mt-2 flex w-full flex-col gap-2.5">
            <AlertDialog.Action asChild>
              <Button
                variant={tone === "destructive" ? "destructive" : "accent"}
                size="lg"
                block
                onClick={() => void onConfirm()}
              >
                {confirmLabel}
              </Button>
            </AlertDialog.Action>
            <AlertDialog.Cancel asChild>
              <Button variant="secondary" size="lg" block>
                {cancelLabel}
              </Button>
            </AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
