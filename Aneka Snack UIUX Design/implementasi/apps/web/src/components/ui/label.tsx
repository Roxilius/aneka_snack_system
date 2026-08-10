import * as React from "react";
import { cn } from "@/shared/lib/cn";

/** Label form (shadcn-style, tanpa Radix — cukup <label> bertoken). */
export const Label = React.forwardRef<HTMLLabelElement, React.LabelHTMLAttributes<HTMLLabelElement>>(
  ({ className, ...props }, ref) => (
    <label
      ref={ref}
      className={cn("text-[13px] font-semibold text-foreground", className)}
      {...props}
    />
  ),
);
Label.displayName = "Label";
