import { Slot } from "@radix-ui/react-slot";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import { cva, type VariantProps } from "class-variance-authority";
import { Check, X, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type RefObject, type TextareaHTMLAttributes } from "react";
import { evaluateAmount, hasOperator } from "@/lib/domain/calc";
import { currencySymbol } from "@/lib/domain/money";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";

export const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-semibold tracking-[-0.005em] transition-[background-color,box-shadow,color,translate] duration-150 ease-out active:translate-y-px focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:h-4 [&_svg]:w-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground shadow-[0_1px_0_rgb(255_255_255/0.18)_inset,0_6px_16px_-6px_color-mix(in_srgb,var(--accent)_60%,transparent)] hover:bg-primary-strong",
        soft: "bg-primary-soft text-primary hover:bg-primary-soft/70",
        outline: "border border-border bg-surface text-foreground shadow-card hover:border-border-strong hover:bg-surface-muted",
        ghost: "text-muted-foreground hover:bg-surface-muted hover:text-foreground",
        destructive: "bg-negative text-surface hover:bg-negative/90",
      },
      size: {
        default: "h-10 px-4",
        sm: "h-10 px-3",
        icon: "h-10 w-10",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

/** A small spinning ring in the current text color. */
export function Spinner({ className }: { className?: string }) {
  return <span aria-hidden="true" className={cn("inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent", className)} />;
}

/**
 * Runs an async action and says whether it is still running, for forms and controls that aren't a Button
 * (a Button does this by itself when its onClick returns a promise).
 */
export function usePending(): [boolean, <T>(action: () => Promise<T>) => Promise<T | undefined>] {
  const [pending, setPending] = useState(false);
  const run = useCallback(async <T,>(action: () => Promise<T>) => {
    setPending(true);
    try {
      return await action();
    } finally {
      setPending(false);
    }
  }, []);
  return [pending, run];
}

type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Shows the working state: a spinner in place of the label, disabled, aria-busy. */
    pending?: boolean;
    /** An action that returns a promise shows the working state until it settles, and can't be pressed twice. */
    onClick?: (event: React.MouseEvent<HTMLButtonElement>) => void | Promise<unknown>;
  };

export function Button({ className, variant, size, asChild = false, pending = false, onClick, disabled, children, ...props }: ButtonProps) {
  const [running, setRunning] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  if (asChild) {
    return <Slot className={cn(buttonVariants({ variant, size }), className)} onClick={onClick} {...props}>{children}</Slot>;
  }
  const busy = pending || running;
  return (
    <button
      className={cn(buttonVariants({ variant, size }), "relative", busy && "disabled:opacity-100", className)}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      onClick={(event) => {
        const result = onClick?.(event);
        if (result && typeof (result as Promise<unknown>).then === "function") {
          setRunning(true);
          void (result as Promise<unknown>).finally(() => { if (mounted.current) setRunning(false); });
        }
      }}
      {...props}
    >
      {/* The label keeps its width while the spinner shows, so the button doesn't jump. */}
      <span className={cn("contents", busy && "invisible")}>{children}</span>
      {busy ? (
        <span className="absolute inset-0 grid place-items-center">
          <Spinner />
          <span className="sr-only">Working…</span>
        </span>
      ) : null}
    </button>
  );
}

/* 16px text on phones keeps iOS Safari from zooming into a focused field; 14px from the sm breakpoint. */
const controlClass =
  "h-11 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-base text-foreground shadow-[0_1px_2px_rgb(0_0_0/0.03)] transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground hover:border-border-strong focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(controlClass, className)} {...props} />;
}

/** Sets a controlled input's value the way typing would, so React's onChange runs. */
function typeInto(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

const OPERATOR_KEYS = [
  { key: "+", label: "Plus" },
  { key: "−", insert: "-", label: "Minus" },
  { key: "×", insert: "*", label: "Times" },
  { key: "÷", insert: "/", label: "Divided by" },
] as const;

/**
 * A money amount. Simple math works too ("120+45.50"): while the field has focus a row of + − × ÷ = keys sits
 * under it (phone number pads have no such keys), the result shows as you type, and = or leaving the field
 * puts the result in.
 */
export function MoneyInput({
  id,
  currency,
  className,
  size = "md",
  "aria-describedby": describedBy,
  onFocus,
  onBlur,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & { id: string; currency: string; size?: "md" | "lg" }) {
  const currencyId = `${id}-currency`;
  const resultId = `${id}-result`;
  const ref = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const text = typeof props.value === "string" ? props.value : "";
  const math = hasOperator(text);
  const result = math ? evaluateAmount(text) : null;
  const resolve = () => {
    if (ref.current && result !== null && result > 0) typeInto(ref.current, result.toFixed(2).replace(/\.00$/, ""));
  };
  const press = (insert: string) => {
    const input = ref.current;
    if (!input) return;
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? start;
    typeInto(input, input.value.slice(0, start) + insert + input.value.slice(end));
    const caret = start + insert.length;
    requestAnimationFrame(() => input.setSelectionRange(caret, caret));
  };
  return (
    <div className="grid min-w-0 gap-1.5">
      <div
        className={cn(
          "flex w-full min-w-0 items-center rounded-xl border border-border bg-surface transition-[border-color,box-shadow] duration-150 hover:border-border-strong focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15",
          size === "lg" ? "h-14" : "h-11",
          className,
        )}
      >
        <span aria-hidden="true" className={cn("pl-3 pr-1.5 text-muted-foreground", size === "lg" ? "text-xl" : "text-sm")}>{currencySymbol(currency)}</span>
        <input
          ref={ref}
          id={id}
          inputMode="decimal"
          autoComplete="off"
          aria-describedby={[currencyId, math ? resultId : null, describedBy].filter(Boolean).join(" ")}
          className={cn(
            "amount h-full w-full min-w-0 rounded-r-xl bg-transparent pr-3 focus-visible:outline-none",
            size === "lg" ? "text-2xl font-semibold" : "text-base sm:text-sm",
          )}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); resolve(); onBlur?.(event); }}
          onKeyDown={(event) => {
            if (event.key === "=" || (event.key === "Enter" && math)) {
              event.preventDefault();
              resolve();
            }
          }}
          {...props}
        />
        <span id={currencyId} className="sr-only">Amount in {currency}</span>
      </div>
      {math ? (
        <p id={resultId} aria-live="polite" className={cn("amount text-xs", result === null ? "text-warning" : "text-muted-foreground")}>
          {result === null ? "Finish the sum to see the amount." : `= ${currencySymbol(currency)}${result.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        </p>
      ) : null}
      <AnimatePresence initial={false}>
      {focused ? (
        <motion.div
          key="math-keys"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.16 }}
          // A little room inside the clip for the keys' focus rings.
          className="-m-0.5 flex gap-1.5 overflow-hidden p-0.5"
          role="group"
          aria-label="Math keys"
        >
          {OPERATOR_KEYS.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-label={item.label}
              // Keeps the field focused (and the phone keyboard open) while a key is tapped.
              onPointerDown={(event) => event.preventDefault()}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => press("insert" in item ? item.insert : item.key)}
              className="h-9 flex-1 rounded-lg border border-border bg-surface-muted text-base font-semibold hover:bg-surface-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.key}
            </button>
          ))}
          <button
            type="button"
            aria-label="Equals"
            disabled={result === null}
            onPointerDown={(event) => event.preventDefault()}
            onMouseDown={(event) => event.preventDefault()}
            onClick={resolve}
            className="h-9 flex-1 rounded-lg bg-primary text-base font-semibold text-primary-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            =
          </button>
        </motion.div>
      ) : null}
      </AnimatePresence>
    </div>
  );
}

/** A row of choices as tappable chips, quicker on a phone than a select list. One can be chosen; tapping it again keeps it. */
export function ChipGroup({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: string;
  options: { value: string; label: string; disabled?: boolean }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const groupId = useId();
  return (
    <fieldset className={cn("grid min-w-0 gap-1.5", className)}>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-1.5">
        {options.map((option) => {
          const chosen = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={chosen}
              disabled={option.disabled}
              onClick={() => onChange(option.value)}
              className={cn(
                "relative min-h-9 rounded-full border px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40",
                chosen ? "border-primary text-primary-foreground" : "border-border bg-surface hover:border-border-strong hover:bg-surface-muted",
              )}
            >
              {/* The highlight slides from the old choice to the new one. */}
              {chosen ? <motion.span layoutId={`${groupId}-chosen`} aria-hidden="true" className="absolute inset-0 rounded-full bg-primary" transition={{ type: "spring", stiffness: 500, damping: 38 }} /> : null}
              <span className="relative">{option.label}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

export function TextArea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        "min-h-20 w-full min-w-0 rounded-xl border border-border bg-surface px-3 py-2.5 text-base transition-[border-color,box-shadow] duration-150 hover:border-border-strong focus-visible:border-primary focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/15 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("text-[13px] font-semibold text-foreground", className)} {...props} />;
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: ReactNode; hint?: string }) {
  return (
    <div className="grid min-w-0 gap-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint ? <p id={`${htmlFor}-hint`} className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(controlClass, "control-select cursor-pointer", className)} {...props} />;
}

/**
 * Escape first closes an open select list (customizable selects show it as a popover); only the next Escape closes
 * the dialog or sheet around it.
 */
/**
 * Lets a dialog or sheet play its exit animation before the parent closes it. Parents often unmount the
 * component as soon as `onOpenChange(false)` runs, which would cut the animation; so the close is shown first
 * (Radix keeps the content mounted while its `data-state=closed` animation runs) and reported after `exitMs`.
 */
function useExitThenClose(open: boolean, onOpenChange: (open: boolean) => void, exitMs: number) {
  const [closing, setClosing] = useState(false);
  return {
    open: open && !closing,
    onOpenChange: (next: boolean) => {
      if (next) {
        onOpenChange(true);
        return;
      }
      if (closing) return;
      setClosing(true);
      window.setTimeout(() => {
        onOpenChange(false);
        setClosing(false);
      }, exitMs);
    },
  };
}

function keepOpenForSelect(event: KeyboardEvent) {
  const active = document.activeElement;
  if (!(active instanceof HTMLSelectElement)) return;
  try {
    if (active.matches(":open")) event.preventDefault();
  } catch {
    // Browsers without :open use a native list that handles Escape itself.
  }
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const descriptionId = useId();
  const exit = useExitThenClose(open, onOpenChange, 150);
  return (
    <DialogPrimitive.Root open={exit.open} onOpenChange={exit.onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="animate-fade-in fixed inset-0 z-50 bg-overlay" />
        <DialogPrimitive.Content
          aria-describedby={descriptionId}
          onEscapeKeyDown={keepOpenForSelect}
          className="animate-pop-in fixed inset-0 z-50 m-auto h-fit max-h-[88vh] w-[min(38rem,calc(100vw-1.25rem))] overflow-y-auto overscroll-contain rounded-[22px] border border-border bg-surface-raised shadow-pop"
        >
          <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-border bg-surface-raised px-5 pt-5 pb-4 md:px-6">
            <div className="grid min-w-0 gap-1">
              <DialogPrimitive.Title className="text-lg leading-tight font-bold md:text-xl">{title}</DialogPrimitive.Title>
              <DialogPrimitive.Description id={descriptionId} className={description ? "text-sm text-muted-foreground" : "sr-only"}>
                {description ?? title}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              aria-label="Close"
              className="-mt-1 -mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-surface-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </DialogPrimitive.Close>
          </div>
          <div className="grid min-w-0 gap-4 px-5 pt-4 pb-5 md:px-6 md:pb-6">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  returnFocusRef,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  returnFocusRef?: RefObject<HTMLElement | null>;
  children: ReactNode;
}) {
  const exit = useExitThenClose(open, onOpenChange, 210);
  return (
    <DialogPrimitive.Root open={exit.open} onOpenChange={exit.onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="animate-fade-in fixed inset-0 z-50 bg-overlay" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onEscapeKeyDown={keepOpenForSelect}
          onCloseAutoFocus={(event) => {
            if (!returnFocusRef?.current) return;
            event.preventDefault();
            returnFocusRef.current.focus();
          }}
          className="animate-sheet-in fixed inset-x-0 bottom-0 z-50 max-h-[85vh] overflow-y-auto overscroll-contain rounded-t-[24px] border-t border-border bg-surface-raised px-4 pt-2 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-pop"
        >
          <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-border" />
          <DialogPrimitive.Title className="truncate px-2 text-base font-bold">{title}</DialogPrimitive.Title>
          {description ? <DialogPrimitive.Description className="px-2 text-xs text-muted-foreground">{description}</DialogPrimitive.Description> : null}
          <div className="mt-2 grid gap-1">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function SheetRow({ icon: Icon, children, className, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: LucideIcon }) {
  return (
    <button
      type="button"
      className={cn(
        "flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-sm font-semibold transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <span className="min-w-0 flex-1">{children}</span>
    </button>
  );
}

export function Menu({
  trigger,
  children,
  label,
  side = "bottom",
  align = "end",
}: {
  trigger: ReactNode;
  children: ReactNode;
  label?: string;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "end";
}) {
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          side={side}
          sideOffset={8}
          collisionPadding={8}
          avoidCollisions
          className="animate-menu-in z-[60] max-h-[min(24rem,calc(100vh-6rem))] w-64 overflow-y-auto rounded-2xl border border-border bg-surface-raised p-1.5 shadow-pop"
        >
          {label ? <DropdownMenu.Label className="truncate px-3 pt-2 pb-1.5 text-xs text-muted-foreground">{label}</DropdownMenu.Label> : null}
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function MenuItem({ children, icon: Icon, ...props }: DropdownMenu.DropdownMenuItemProps & { icon?: LucideIcon }) {
  return (
    <DropdownMenu.Item
      className="flex min-h-10 cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium outline-none transition-colors data-[disabled]:opacity-50 data-[highlighted]:bg-surface-muted data-[highlighted]:text-foreground"
      {...props}
    >
      {Icon ? <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-muted-foreground" /> : null}
      {children}
    </DropdownMenu.Item>
  );
}

export function MenuSeparator() {
  return <DropdownMenu.Separator className="my-1 h-px bg-border" />;
}

export function Checkbox({
  checked,
  onCheckedChange,
  id,
  label,
  disabled = false,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id: string;
  label: ReactNode;
  disabled?: boolean;
}) {
  return (
    <div className="flex min-h-10 items-center gap-3">
      <CheckboxPrimitive.Root
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground bg-surface data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
      >
        <CheckboxPrimitive.Indicator>
          <Check aria-hidden="true" className="h-3.5 w-3.5" />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      <Label htmlFor={id} className="font-normal">{label}</Label>
    </div>
  );
}

export function Switch({
  checked,
  onCheckedChange,
  label,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: string;
}) {
  const id = useId();
  return (
    <div className="flex min-h-10 items-center justify-between gap-3">
      <Label htmlFor={id} className="font-normal">{label}</Label>
      <SwitchPrimitive.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        className="relative h-6 w-11 shrink-0 rounded-full border border-border bg-surface-muted transition-colors duration-200 data-[state=checked]:border-primary data-[state=checked]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <SwitchPrimitive.Thumb className="block h-4.5 w-4.5 translate-x-0.5 rounded-full bg-muted-foreground transition-[translate,background-color] duration-200 ease-out data-[state=checked]:translate-x-5.5 data-[state=checked]:bg-primary-foreground" />
      </SwitchPrimitive.Root>
    </div>
  );
}

export function Card({ className, children, ...props }: React.ComponentProps<"section">) {
  return (
    <section className={cn("min-w-0 rounded-[20px] border border-border bg-surface p-4 shadow-card md:p-5", className)} {...props}>
      {children}
    </section>
  );
}

export function SectionTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 className={cn("text-[15px] font-bold tracking-[-0.01em]", className)} {...props} />;
}

const badgeTones = {
  positive: "bg-positive-soft text-positive",
  negative: "bg-negative-soft text-negative",
  warning: "bg-warning-soft text-warning",
  neutral: "bg-surface-muted text-muted-foreground",
  accent: "bg-primary-soft text-primary",
} as const;

export function Badge({ tone = "neutral", className, children }: { tone?: keyof typeof badgeTones; className?: string; children: ReactNode }) {
  return (
    <span data-badge={tone} className={cn("inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold", badgeTones[tone], className)}>
      {children}
    </span>
  );
}

export function ProgressBar({ percent, color, className }: { percent: number; color: string; className?: string }) {
  const width = Math.min(100, Math.max(0, percent));
  return (
    <div aria-hidden="true" className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-muted", className)}>
      <div className="progress-fill h-full rounded-full" style={{ width: `${width}%`, background: color }} />
    </div>
  );
}

export function IconCircle({ icon: Icon, color, size = 36, className }: { icon: LucideIcon; color: string; size?: 36 | 40; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center justify-center rounded-xl", size === 40 ? "h-10 w-10" : "h-9 w-9", className)}
      style={{ background: `color-mix(in srgb, ${color} 13%, transparent)`, boxShadow: `inset 0 0 0 1px color-mix(in srgb, ${color} 18%, transparent)`, color }}
    >
      <Icon className={size === 40 ? "h-5 w-5" : "h-[18px] w-[18px]"} />
    </span>
  );
}

export function Dot({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: color }} />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("skeleton-shimmer rounded-xl", className)} />;
}

export function EmptyState({ icon, text, action }: { icon: LucideIcon; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-border-strong/70 bg-surface-muted/40 px-4 py-9 text-center">
      <IconCircle icon={icon} color="var(--accent)" size={40} />
      <p className="max-w-xs text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  );
}
