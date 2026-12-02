"use client";
import {
  Children,
  Fragment,
  forwardRef,
  isValidElement,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, CircleAlert } from "lucide-react";
import { cn } from "@/lib/cn";

interface FieldProps {
  label: string;
  required?: boolean;
  help?: string;
  error?: string;
  /** Larger controls for the public portal (h-11, 16px text). */
  large?: boolean;
  className?: string;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => ReactNode;
}

/** Label + control + help/error text. */
export function Field({ label, required, help, error, className, children }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-err` : help ? `${id}-help` : undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-small font-medium text-n-700">
        {label}
        {required && <span className="text-danger-700"> *</span>}
      </label>
      {children({ id, describedBy, invalid: Boolean(error) })}
      {error ? (
        <p id={`${id}-err`} className="mt-1 flex items-center gap-1 text-caption text-danger-700">
          <CircleAlert size={14} aria-hidden /> {error}
        </p>
      ) : help ? (
        <p id={`${id}-help`} className="mt-1 text-caption text-n-500">
          {help}
        </p>
      ) : null}
    </div>
  );
}

const control = (invalid?: boolean, large?: boolean, multiline?: boolean) =>
  cn(
    "w-full rounded-xl border bg-n-50 px-3.5 text-n-900 placeholder:text-n-400 transition-[background-color,border-color,box-shadow] duration-150",
    "hover:bg-n-100/75 focus:outline-none focus:bg-white focus:border-primary/40 focus:ring-2 focus:ring-primary/20",
    "disabled:opacity-60 disabled:cursor-not-allowed",
    multiline ? "py-2.5" : large ? "h-11" : "h-9.5",
    large ? "text-base" : "text-body",
    invalid ? "border-danger-600/60 bg-danger-50/40" : "border-transparent shadow-[inset_0_1px_2px_rgb(12_30_51/0.04)]",
  );

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
  large?: boolean;
  /** Unit suffix shown inside the field (m³, cm). Numbers align right. */
  suffix?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ invalid, large, suffix, className, ...rest }, ref) {
  const input = (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(control(invalid, large), suffix && "pr-11 text-right", className)}
      {...rest}
    />
  );
  if (!suffix) return input;
  return (
    <div className="relative">
      {input}
      <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-small text-n-500">{suffix}</span>
    </div>
  );
});

interface ParsedOption {
  value: string;
  label: string;
  disabled?: boolean;
  group?: string;
}

function nodeText(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return nodeText(node.props.children);
  return "";
}

function extractOptions(children: ReactNode, group?: string): ParsedOption[] {
  const out: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{ value?: string; label?: string; disabled?: boolean; children?: ReactNode }>;
    if (el.type === Fragment) {
      out.push(...extractOptions(el.props.children, group));
    } else if (el.type === "optgroup") {
      out.push(...extractOptions(el.props.children, el.props.label));
    } else if (el.type === "option") {
      const label = nodeText(el.props.children);
      const value = el.props.value !== undefined ? String(el.props.value) : label;
      out.push({ value, label, disabled: Boolean(el.props.disabled), group });
    }
  });
  return out;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  invalid?: boolean;
  large?: boolean;
}

interface MenuPos {
  top: number;
  left: number;
  width: number;
  upward: boolean;
}

/**
 * Themed shadow-pop dropdown matching the bright coastal design system.
 * Portals its listbox to document.body so it never clips inside overflow tables or side panels.
 */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  {
    invalid,
    large,
    className,
    children,
    value,
    defaultValue,
    onChange,
    disabled,
    id,
    name,
    "aria-label": ariaLabel,
    "aria-describedby": ariaDescribedBy,
    "aria-required": ariaRequired,
  },
  _ref,
) {
  void _ref;
  const options = useMemo(() => extractOptions(children), [children]);
  const [internal, setInternal] = useState<string>(() => (defaultValue !== undefined ? String(defaultValue) : options[0]?.value ?? ""));
  const currentValue = value !== undefined ? String(value) : internal;
  const selected = options.find((o) => o.value === currentValue) ?? options[0];

  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPos | null>(null);
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (!open) return;
    const updatePos = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const upward = spaceBelow < 240 && rect.top > spaceBelow;
      const width = Math.max(rect.width, 180);
      const left = Math.min(rect.left, Math.max(8, window.innerWidth - width - 8));
      setPos({
        top: upward ? rect.top - 6 : rect.bottom + 6,
        left,
        width,
        upward,
      });
    };
    updatePos();
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (!triggerRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", updatePos);
    window.addEventListener("scroll", updatePos, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updatePos);
      window.removeEventListener("scroll", updatePos, true);
    };
  }, [open]);

  const commit = (next: string) => {
    if (value === undefined) setInternal(next);
    if (onChange) {
      const synthetic = {
        target: { value: next, name: name ?? "" },
        currentTarget: { value: next, name: name ?? "" },
      } as ChangeEvent<HTMLSelectElement>;
      onChange(synthetic);
    }
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onTriggerKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      const enabled = options.filter((o) => !o.disabled);
      const idx = enabled.findIndex((o) => o.value === currentValue);
      const next = enabled[(idx + (e.key === "ArrowDown" ? 1 : -1) + enabled.length) % enabled.length];
      if (next) commit(next.value);
    }
  };

  return (
    <div className="relative">
      {name && <input type="hidden" name={name} value={currentValue} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-controls={listboxId}
        aria-expanded={open}
        aria-label={ariaLabel}
        aria-describedby={ariaDescribedBy}
        aria-required={ariaRequired}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={onTriggerKey}
        className={cn(
          control(invalid, large),
          "flex items-center justify-between gap-2 text-left",
          open && "border-primary/40 bg-white ring-2 ring-primary/20",
          className,
        )}
      >
        <span className={cn("truncate", !selected?.value && "text-n-500")}>{selected?.label ?? "Pilih"}</span>
        <ChevronDown size={15} aria-hidden className={cn("shrink-0 text-n-500 transition-transform duration-150", open && "rotate-180 text-primary")} />
      </button>

      {open &&
        pos &&
        createPortal(
          <ul
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={{
              position: "fixed",
              left: pos.left,
              width: pos.width,
              top: pos.upward ? undefined : pos.top,
              bottom: pos.upward ? window.innerHeight - pos.top : undefined,
            }}
            className="animate-pop-in z-[60] max-h-60 overflow-y-auto overscroll-contain rounded-2xl bg-white p-1.5 shadow-pop"
          >
            {options.map((o, idx) => {
              const active = o.value === currentValue;
              const prevGroup = idx > 0 ? options[idx - 1].group : undefined;
              const showGroup = o.group && o.group !== prevGroup;
              return (
                <Fragment key={`${o.value}-${idx}`}>
                  {showGroup && (
                    <li role="presentation" className="px-3 pt-2 pb-1 text-[11px] font-semibold tracking-wide text-n-400 uppercase">
                      {o.group}
                    </li>
                  )}
                  <li role="option" aria-selected={active}>
                    <button
                      type="button"
                      disabled={o.disabled}
                      onClick={() => !o.disabled && commit(o.value)}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-small transition-colors",
                        active ? "bg-teal-50 font-semibold text-primary" : "text-n-900 hover:bg-n-50",
                        o.disabled && "cursor-not-allowed opacity-45",
                      )}
                    >
                      <span className="truncate">{o.label}</span>
                      {active && <Check size={14} className="shrink-0 text-primary" aria-hidden />}
                    </button>
                  </li>
                </Fragment>
              );
            })}
          </ul>,
          document.body,
        )}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  invalid?: boolean;
  large?: boolean;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea({ invalid, large, className, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(control(invalid, large, true), className)}
      {...rest}
    />
  );
});
