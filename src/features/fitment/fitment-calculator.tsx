"use client";

import { useState } from "react";
import { CheckIcon, CloseIcon } from "@/components/ui/icons";
import {
  calculateBackspacingInches,
  calculateTireDiameterInches,
  tireDiameterDeltaPercent,
  boltPatternsMatch,
} from "@/lib/fitment/calculator";

/** One calculator: a titled card whose rows are the inputs (label left,
 * figure right, unit after it, like a spec sheet) and whose foot is the
 * answer, set large. */
function Card({
  title,
  caption,
  children,
  result,
}: {
  title: string;
  caption: string;
  children: React.ReactNode;
  result: React.ReactNode;
}) {
  return (
    <section>
      <div className="mb-2.5 px-1">
        <h2 className="text-[1.25rem] font-bold tracking-[-0.02em]">{title}</h2>
        <p className="mt-0.5 text-[0.8125rem] leading-snug text-muted">{caption}</p>
      </div>
      <div className="glass-raised elev-1 overflow-hidden rounded-[22px]">
        <div className="[&>*+*]:before:absolute [&>*+*]:before:left-4 [&>*+*]:before:right-0 [&>*+*]:before:top-0 [&>*+*]:before:h-px [&>*+*]:before:bg-border [&>*+*]:before:content-['']">
          {children}
        </div>
        <div className="border-t border-border bg-foreground/[0.03] px-4 py-4" aria-live="polite">
          {result}
        </div>
      </div>
    </section>
  );
}

/** An input row: label, then the number right-aligned with its unit. */
function FieldRow({
  label,
  id,
  unit,
  ...props
}: { label: string; id: string; unit?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label htmlFor={id} className="relative flex min-h-[50px] items-center gap-3 px-4 focus-within:bg-foreground/[0.03]">
      <span className="flex-shrink-0 text-[0.9375rem]">{label}</span>
      <input
        id={id}
        className="numeral min-w-0 flex-1 bg-transparent py-3 text-right text-[1.0625rem] text-foreground placeholder:font-normal placeholder:text-muted/50 focus:outline-none"
        {...props}
      />
      {unit && <span className="w-7 flex-shrink-0 text-[0.8125rem] text-muted">{unit}</span>}
    </label>
  );
}

/** The prompt shown in the result well until there's enough to compute. */
function Waiting({ children }: { children: React.ReactNode }) {
  return <p className="text-[0.875rem] text-muted">{children}</p>;
}

function Readout({
  label,
  value,
  size = "md",
}: {
  label: string;
  value: string;
  size?: "md" | "lg";
}) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-[0.875rem] text-muted">{label}</span>
      <span
        className={`numeral leading-tight ${size === "lg" ? "text-[2rem] tracking-[-0.03em]" : "text-[1.125rem]"}`}
      >
        {value}
      </span>
    </div>
  );
}

function BackspacingCalculator() {
  const [width, setWidth] = useState("");
  const [offset, setOffset] = useState("");

  const w = Number(width);
  const o = Number(offset);
  // Offset can be negative; a wheel can't be 0 or less wide. Anything else
  // is insufficient data, not a number to compute with.
  const valid = width.trim() !== "" && offset.trim() !== "" && Number.isFinite(w) && w > 0 && Number.isFinite(o);
  const result = valid ? calculateBackspacingInches(w, o) : null;

  return (
    <Card
      title="Backspacing"
      caption="How far the mounting face sits from the wheel's inner lip."
      result={
        result !== null ? (
          <Readout label="Backspacing" value={`${result.toFixed(2)}″`} size="lg" />
        ) : (
          <Waiting>Enter wheel width and offset to calculate.</Waiting>
        )
      }
    >
      <FieldRow
        label="Wheel width"
        id="bs-width"
        unit="in"
        inputMode="decimal"
        placeholder="9.5"
        value={width}
        onChange={(e) => setWidth(e.target.value)}
      />
      <FieldRow
        label="Offset"
        id="bs-offset"
        unit="mm"
        inputMode="decimal"
        placeholder="35"
        value={offset}
        onChange={(e) => setOffset(e.target.value)}
      />
    </Card>
  );
}

function TireDiameterCalculator() {
  const [currentSize, setCurrentSize] = useState({ width: "245", ar: "40", rim: "18" });
  const [proposedSize, setProposedSize] = useState({ width: "", ar: "", rim: "" });

  function parse(size: typeof currentSize) {
    const widthMm = Number(size.width);
    const aspectRatio = Number(size.ar);
    const rimDiameterInches = Number(size.rim);
    // Every part of a tire size is a positive number: a 0 rim or width
    // used to divide by zero and print "NaN%".
    const positive = (raw: string, n: number) => raw.trim() !== "" && Number.isFinite(n) && n > 0;
    if (!positive(size.width, widthMm) || !positive(size.ar, aspectRatio) || !positive(size.rim, rimDiameterInches)) {
      return null;
    }
    return { widthMm, aspectRatio, rimDiameterInches };
  }

  const current = parse(currentSize);
  const proposed = parse(proposedSize);

  const cell =
    "numeral h-11 w-full min-w-0 rounded-[12px] bg-foreground/[0.05] px-3 text-right text-[1.0625rem] text-foreground placeholder:font-normal placeholder:text-muted/50 focus:bg-foreground/[0.08] focus:outline-none";
  const rows: { key: keyof typeof currentSize; label: string; unit: string; noun: string; placeholder: string }[] = [
    { key: "width", label: "Width", unit: "mm", noun: "tire width in millimetres", placeholder: "245" },
    { key: "ar", label: "Aspect", unit: "%", noun: "tire aspect ratio", placeholder: "40" },
    { key: "rim", label: "Rim", unit: "in", noun: "rim diameter in inches", placeholder: "18" },
  ];
  const delta = current && proposed ? tireDiameterDeltaPercent(current, proposed) : null;

  return (
    <Card
      title="Tire diameter"
      caption="Compare overall diameter before you change sizes."
      result={
        current && proposed && delta !== null ? (
          <div className="flex flex-col gap-1.5">
            <Readout label="Difference" value={`${delta > 0 ? "+" : ""}${delta.toFixed(2)}%`} size="lg" />
            <div className="my-1 h-px bg-border" />
            <Readout label="Current" value={`${calculateTireDiameterInches(current).toFixed(2)}″`} />
            <Readout label="Proposed" value={`${calculateTireDiameterInches(proposed).toFixed(2)}″`} />
          </div>
        ) : (
          <Waiting>Enter both tire sizes to compare.</Waiting>
        )
      }
    >
      <div className="grid grid-cols-[4.5rem_1fr_1fr] items-center gap-x-2.5 gap-y-2 px-4 py-3.5">
        <span />
        <span className="micro-label text-right text-muted">Current</span>
        <span className="micro-label text-right text-muted">Proposed</span>
        {rows.map((r) => (
          <div key={r.key} className="contents">
            <span className="text-[0.9375rem]">
              {r.label} <span className="text-[0.75rem] text-muted">{r.unit}</span>
            </span>
            <input
              inputMode="decimal"
              aria-label={`Current ${r.noun}`}
              placeholder={r.placeholder}
              className={cell}
              value={currentSize[r.key]}
              onChange={(e) => setCurrentSize({ ...currentSize, [r.key]: e.target.value })}
            />
            <input
              inputMode="decimal"
              aria-label={`Proposed ${r.noun}`}
              placeholder="—"
              className={cell}
              value={proposedSize[r.key]}
              onChange={(e) => setProposedSize({ ...proposedSize, [r.key]: e.target.value })}
            />
          </div>
        ))}
      </div>
    </Card>
  );
}

function BoltPatternCalculator() {
  const [a, setA] = useState("");
  const [b, setB] = useState("");

  const match = a.trim() && b.trim() ? boltPatternsMatch(a, b) : undefined;

  return (
    <Card
      title="Bolt pattern"
      caption="Lug count by bolt circle diameter, like 5x114.3."
      result={
        match === undefined ? (
          <Waiting>Enter both bolt patterns to check.</Waiting>
        ) : match === null ? (
          <Waiting>Insufficient data. Use the format 5x114.3.</Waiting>
        ) : match ? (
          <span className="flex items-center gap-2.5 text-[1.0625rem] font-semibold text-success">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-success text-white">
              <CheckIcon className="h-4 w-4" />
            </span>
            Bolt patterns match
          </span>
        ) : (
          <span className="flex items-center gap-2.5 text-[1.0625rem] font-semibold text-danger">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-danger text-white">
              <CloseIcon className="h-4 w-4" />
            </span>
            Bolt patterns don&apos;t match
          </span>
        )
      }
    >
      <FieldRow
        label="Vehicle"
        id="bp-a"
        placeholder="5x114.3"
        autoCapitalize="none"
        autoCorrect="off"
        value={a}
        onChange={(e) => setA(e.target.value)}
      />
      <FieldRow
        label="Wheel"
        id="bp-b"
        placeholder="5x114.3"
        autoCapitalize="none"
        autoCorrect="off"
        value={b}
        onChange={(e) => setB(e.target.value)}
      />
    </Card>
  );
}

export function FitmentCalculator() {
  return (
    <div className="flex flex-col gap-9">
      <BackspacingCalculator />
      <TireDiameterCalculator />
      <BoltPatternCalculator />
    </div>
  );
}
