"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      // Giao diện tối là chính thức duy nhất (P1-8).
      theme="dark"
      className="toaster group"
      position="bottom-right"
      toastOptions={{
        classNames: {
          toast:
            "group toast rounded-xl border bg-popover text-popover-foreground shadow-lg",
          description: "text-muted-foreground",
          actionButton: "bg-primary text-primary-foreground rounded-full",
          cancelButton: "bg-muted text-muted-foreground rounded-full",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
