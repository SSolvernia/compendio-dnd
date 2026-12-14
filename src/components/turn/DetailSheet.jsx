"use client";

import RuleIcon from "./RuleIcon";
import { createPortal } from "react-dom";
import { useClosing } from "@/lib/ui/useClosing";

// Explanation of one thing you can do on your turn: a bottom sheet on phones, a
// centred dialog from `sm` up. Shared by the basic rules and the class/species entries.
// previous / next: { key, label, name, icon } of the neighbours in the same list, or null.
export default function DetailSheet({ title, eyebrow, icon, previous, next, onGo, onClose, resetKey, children }) {
  const { closing, requestClose, onAnimationEnd } = useClosing(onClose);
  const closingAttr = closing ? "" : undefined;

  // Portal to <body>: page wrappers are stacking contexts (relative z-10) that would
  // otherwise keep the dialog under the sticky site header.
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === "Escape") requestClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
    >
      <div
        aria-hidden="true"
        onClick={requestClose}
        data-closing={closingAttr}
        className="overlay-backdrop absolute inset-0 bg-black/70 backdrop-blur-sm"
      />
      <div
        data-closing={closingAttr}
        onAnimationEnd={onAnimationEnd}
        className="overlay-panel relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-gold/30 bg-panel shadow-[0_-10px_60px_rgba(0,0,0,0.7)] sm:rounded-2xl"
      >
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-line sm:hidden" aria-hidden="true" />

        <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-gold/40 bg-gold/10 text-gold-soft">
            <RuleIcon slug={icon} className="h-7 w-7" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-lg font-semibold leading-tight text-parch">{title}</h3>
            <p className="mt-0.5 font-display text-[0.62rem] font-semibold uppercase tracking-[0.16em] text-gold-dim">
              {eyebrow}
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={requestClose}
            aria-label="Cerrar"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line text-parch-dim outline-none transition hover:border-gold/50 hover:text-gold-soft focus-visible:border-gold focus-visible:ring-2 focus-visible:ring-gold/40"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Keyed so the scroll position resets, and the text fades in, when stepping. */}
        <div key={resetKey} className="step-in overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {children}
        </div>

        {previous || next ? (
          <div className="flex shrink-0 gap-2 border-t border-line px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-5">
            <StepButton step={previous} onGo={onGo} direction="previous" />
            <StepButton step={next} onGo={onGo} direction="next" />
          </div>
        ) : null}
      </div>
    </div>,
    document.body
  );
}

// Lead sentence of a sheet.
export function SheetLead({ children }) {
  return <p className="text-[1.05rem] leading-snug text-parch">{children}</p>;
}

// Titled points of a sheet. `badge` is an optional short value next to the title.
export function SheetPoints({ items }) {
  if (!items.length) return null;
  return (
    <dl className="mt-4 space-y-3">
      {items.map((d) => (
        <div key={d.titulo} className="border-l-2 border-gold/30 pl-3">
          <dt className="flex items-baseline gap-2 font-display text-[0.8rem] font-semibold tracking-wide text-gold-soft">
            {d.titulo}
            {d.badge ? (
              <span className="rounded-md border border-gold/40 bg-gold/10 px-1.5 py-0.5 text-[0.7rem] leading-none">
                {d.badge}
              </span>
            ) : null}
          </dt>
          <dd className={`mt-0.5 text-[0.95rem] leading-snug ${d.warn ? "text-red-300" : "text-parch-dim"}`}>
            {d.texto}
          </dd>
        </div>
      ))}
    </dl>
  );
}

// Steps to a neighbour without closing the sheet.
function StepButton({ step, onGo, direction }) {
  const isNext = direction === "next";
  if (!step) return <span className="flex-1" />;
  return (
    <button
      type="button"
      onClick={() => onGo(step.key)}
      aria-label={`${isNext ? "Siguiente" : "Anterior"}: ${step.name}`}
      className={`flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-lg px-2 text-sm text-parch-dim outline-none transition hover:bg-ink-2 hover:text-gold-soft focus-visible:ring-2 focus-visible:ring-gold/40 ${
        isNext ? "flex-row-reverse text-right" : "text-left"
      }`}
    >
      <span aria-hidden="true" className="text-gold-dim">
        {isNext ? "›" : "‹"}
      </span>
      <RuleIcon slug={step.icon} className="h-5 w-5 shrink-0 text-gold-dim" />
      <span className="min-w-0 flex-1 truncate">{step.label}</span>
    </button>
  );
}
