import { type ButtonHTMLAttributes, forwardRef } from "react";

type Variant = "primary" | "secondary" | "ghost";

const VARIANT_CLASSES: Record<Variant, string> = {
  // A hairline of light on the top edge is the only lift: no coloured
  // glow under it (the house style rules glows out).
  primary:
    "bg-accent text-accent-foreground shadow-[inset_0_1px_0_0_rgb(255_255_255_/_0.22)] hover:bg-accent/90 disabled:shadow-none",
  // A tonal fill, the way iOS draws its grey buttons: no outline, so a
  // secondary action sits quietly beside the primary instead of boxing
  // itself in.
  secondary:
    "bg-foreground/[0.09] text-foreground hover:bg-foreground/[0.13] active:bg-foreground/[0.16] disabled:opacity-50",
  ghost: "text-foreground hover:bg-foreground/[0.06] active:bg-foreground/[0.08]",
};

const BASE_CLASSES =
  "inline-flex select-none items-center justify-center rounded-full px-4 py-2.5 text-sm font-semibold tracking-[-0.01em] transition-[transform,background-color,opacity,filter,box-shadow] duration-150 ease-[var(--ease-ios)] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 aria-disabled:pointer-events-none aria-disabled:opacity-60";

/** The Button's look as a class string, for a Link that should read as a
 * button. A <button> nested in an <a> is two controls in one (screen
 * readers announce both, and keyboard focus stops twice), so style the
 * Link itself instead of wrapping a Button in it. */
export function buttonClassName(variant: Variant = "primary", className = ""): string {
  return `${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ variant = "primary", className = "", ...props }, ref) {
    return <button ref={ref} className={buttonClassName(variant, className)} {...props} />;
  },
);
