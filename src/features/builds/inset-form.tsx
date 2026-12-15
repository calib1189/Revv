import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from "react";

/** The fields of a form that opens inside a raised card (a mod or a
 * service record being added or edited in its list): the same label-left,
 * field-right rows as FormGroup, set in a recessed well instead of a
 * second raised card, so the open form doesn't read as a card stacked
 * inside a card. */
export function InsetGroup({
  title,
  footer,
  children,
}: {
  title?: string;
  footer?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      {title && <h3 className="micro-label mb-2 px-1 text-muted">{title}</h3>}
      <div className="overflow-hidden rounded-[16px] bg-foreground/[0.045] [&>*+*]:before:absolute [&>*+*]:before:left-3.5 [&>*+*]:before:right-0 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:bg-border [&>*+*]:before:content-['']">
        {children}
      </div>
      {footer && <p className="mt-1.5 px-1 text-[0.75rem] leading-snug text-muted">{footer}</p>}
    </section>
  );
}

const rowClass = "relative flex min-h-[48px] items-center gap-3 px-3.5 focus-within:bg-foreground/[0.03]";
const labelClass = "w-[5.75rem] flex-shrink-0 text-[0.9375rem]";
const fieldClass =
  "min-w-0 flex-1 bg-transparent py-3 text-[0.9375rem] text-foreground placeholder:text-muted/55 focus:outline-none";

export function InsetField({
  label,
  id,
  className = "",
  ...props
}: { label: string; id: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label htmlFor={id} className={rowClass}>
      <span className={labelClass}>{label}</span>
      <input id={id} className={`${fieldClass} ${className}`} {...props} />
    </label>
  );
}

/** A dollar amount: the "$" sits in the field, so the label stays a word
 * ("Price") and the figure lines up in tabular numerals. */
export function InsetMoneyField({
  label,
  id,
  ...props
}: { label: string; id: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "inputMode">) {
  return (
    <label htmlFor={id} className={rowClass}>
      <span className={labelClass}>{label}</span>
      <span className="flex min-w-0 flex-1 items-center">
        <span aria-hidden className="numeral mr-0.5 text-[0.9375rem] font-medium text-muted">
          $
        </span>
        <input id={id} inputMode="decimal" className={`numeral font-medium ${fieldClass}`} {...props} />
      </span>
    </label>
  );
}

/** A row whose control isn't a text input (a segmented control). */
export function InsetRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={`${rowClass} py-2`}>
      <span className={labelClass}>{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function InsetTextarea({ id, ...props }: { id: string } & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <div className="relative px-3.5">
      <textarea
        id={id}
        className="w-full resize-none bg-transparent py-3 text-[0.9375rem] leading-relaxed text-foreground placeholder:text-muted/55 focus:outline-none"
        {...props}
      />
    </div>
  );
}
