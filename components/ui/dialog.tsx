"use client";

import { Dialog as Primitive } from "radix-ui";
import { X } from "lucide-react";
import type { ReactNode } from "react";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogTitle = Primitive.Title;
export const DialogDescription = Primitive.Description;

// Radix dialog pattern used by shadcn/ui.
export function DialogContent({ children }: { children: ReactNode }) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="dialog-overlay" />
      <Primitive.Content className="dialog-content">
        {children}
        <Primitive.Close className="icon-button dialog-close" aria-label="Close"><X size={19} /></Primitive.Close>
      </Primitive.Content>
    </Primitive.Portal>
  );
}
