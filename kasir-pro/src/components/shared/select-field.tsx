"use client";

import * as React from "react";
import * as Popover from "@radix-ui/react-popover";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * KADAI-W2-SELECT-CONSOLIDATE (R-024 / DESIGN_SYSTEM_AUDIT@DS-005).
 *
 * SATU modul kanonik untuk semua kontrol pilih di aplikasi. Semua logika
 * pemilihan — popper/listbox, filter pencarian, dan navigasi keyboard — HANYA
 * berada di berkas ini. Dua komponen lama memakai ulang modul ini sebagai
 * lapisan tipis:
 *   • `@/components/ui/select`               → re-export blok (A) di bawah.
 *   • `@/components/shared/searchable-select` → pembungkus tipis `SelectField`
 *                                              dengan `searchable`.
 *
 * Berkas ini memuat:
 *   (A) Primitif tingkat rendah di atas Radix Select (komposisional, dipakai
 *       ulang oleh `ui/select`). Radix menyediakan popper/listbox bawaan; tidak
 *       ada logika listbox yang ditulis ulang di sini.
 *   (B) `SelectField` — kontrol pilih tingkat tinggi dengan listbox & filter
 *       pencarian & navigasi keyboard milik aplikasi (satu implementasi).
 */

/* ═══════════════════════════════════════════════════════════════════════════
 * (A) Primitif tingkat rendah (Radix Select) — API PUBLIK `@/components/ui/select`
 *     Nama & prop ekspor tidak boleh berubah: 14 berkas pemakai bergantung.
 * ═══════════════════════════════════════════════════════════════════════════ */

const Select = SelectPrimitive.Root;
const SelectGroup = SelectPrimitive.Group;
const SelectValue = SelectPrimitive.Value;

const SelectTrigger = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      "flex h-11 md:h-10 w-full items-center justify-between neo-input bg-bg-card px-3 py-2 text-base md:text-sm font-medium placeholder:text-text-muted disabled:cursor-not-allowed disabled:opacity-50 [&>span]:line-clamp-1",
      className
    )}
    {...props}
  >
    {children}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 opacity-50" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

const SelectContent = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Content>
>(({ className, children, position = "popper", ...props }, ref) => (
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        "relative z-50 max-h-96 min-w-[8rem] overflow-hidden neo-card p-0 animate-scale-in",
        position === "popper" &&
          "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1 data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
        className
      )}
      position={position}
      {...props}
    >
      <SelectPrimitive.ScrollUpButton className="flex cursor-default items-center justify-center py-1">
        <ChevronUp className="h-4 w-4" />
      </SelectPrimitive.ScrollUpButton>
      <SelectPrimitive.Viewport
        className={cn(
          "p-1",
          position === "popper" &&
            "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]"
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
      <SelectPrimitive.ScrollDownButton className="flex cursor-default items-center justify-center py-1">
        <ChevronDown className="h-4 w-4" />
      </SelectPrimitive.ScrollDownButton>
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = SelectPrimitive.Content.displayName;

const SelectLabel = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Label>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn("py-1.5 pl-8 pr-2 text-xs font-extrabold uppercase tracking-wider text-text-muted", className)}
    {...props}
  />
));
SelectLabel.displayName = SelectPrimitive.Label.displayName;

const SelectItem = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Item>
>(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex w-full cursor-pointer select-none items-center rounded-md py-2 pl-8 pr-2 text-sm font-medium outline-none focus:bg-bg-main data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    )}
    {...props}
  >
    <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4 text-accent-primary" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

const SelectSeparator = React.forwardRef<
  React.ComponentRef<typeof SelectPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof SelectPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-border-default", className)}
    {...props}
  />
));
SelectSeparator.displayName = SelectPrimitive.Separator.displayName;

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
};

/* ═══════════════════════════════════════════════════════════════════════════
 * (B) `SelectField` — satu implementasi kontrol pilih tingkat tinggi.
 * ═══════════════════════════════════════════════════════════════════════════ */

export interface SelectFieldOption {
  /** Nilai unik opsi (string — sama dengan `value` elemen <select> native). */
  value: string;
  /** Label utama yang tampil di daftar. */
  label: string;
  /** Deskripsi opsional di bawah label. */
  description?: string;
  /** Teks tambahan yang ikut dicocokkan filter pencarian. */
  searchText?: string;
  /** Teks alternatif untuk tombol pemicu (mis. ringkas). */
  triggerLabel?: string;
  /** Opsi nonaktif: tetap tampil, tidak bisa dipilih. */
  disabled?: boolean;
  /** Header grup opsional (padanan <optgroup> native). */
  group?: string;
}

export interface SelectFieldProps {
  value: string;
  options: SelectFieldOption[];
  onValueChange: (value: string) => void;
  placeholder?: string;
  /** Aktifkan kotak pencarian di dalam daftar (default: nonaktif). */
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  /** Menandai kontrol wajib (aria-required) + mempertahankan `name` di form. */
  required?: boolean;
  /** Bila diisi, sebuah <input type="hidden"> menyertakan nilai saat submit. */
  name?: string;
  /** id untuk tombol pemicu agar <Label htmlFor> tetap terhubung. */
  id?: string;
  className?: string;
  triggerClassName?: string;
  align?: "start" | "center" | "end";
  "aria-label"?: string;
}

/** Kelas dasar tombol pemicu (identik dengan SearchableSelect lama). */
const TRIGGER_BASE_CLASS =
  "flex h-10 w-full items-center justify-between gap-2 neo-input bg-bg-card px-3 py-2 text-sm font-medium text-left disabled:cursor-not-allowed disabled:opacity-50";

const CONTENT_CLASS =
  "z-50 w-[var(--radix-popover-trigger-width)] rounded-xl border border-border bg-card p-0 shadow-xl outline-none animate-scale-in overflow-hidden";

/**
 * Filter pencarian — SATU-SATUNYA logika pencarian opsi di seluruh aplikasi.
 * Dicocokkan terhadap label, deskripsi, dan searchText (case-insensitive).
 */
export function filterSelectOptions(
  options: SelectFieldOption[],
  query: string
): SelectFieldOption[] {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) {
    return options;
  }

  return options.filter((option) => {
    const haystack = [option.label, option.description, option.searchText]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(normalizedQuery);
  });
}

export function SelectField({
  value,
  options,
  onValueChange,
  placeholder = "Pilih item",
  searchable = false,
  searchPlaceholder = "Cari...",
  emptyMessage = "Tidak ada pilihan yang cocok.",
  disabled = false,
  required = false,
  name,
  id,
  className,
  triggerClassName,
  align = "start",
  "aria-label": ariaLabel,
}: SelectFieldProps) {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(-1);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const generatedId = React.useId();
  const listboxId = `${id ?? "select-field"}-listbox-${generatedId}`;

  const selectedOption = React.useMemo(
    () => options.find((option) => option.value === value),
    [options, value]
  );

  const filteredOptions = React.useMemo(
    () => filterSelectOptions(options, searchable ? query : ""),
    [options, query, searchable]
  );

  const commit = React.useCallback(
    (option: SelectFieldOption | undefined) => {
      if (!option || option.disabled) {
        return;
      }
      onValueChange(option.value);
      setOpen(false);
      setQuery("");
      setActiveIndex(-1);
    },
    [onValueChange]
  );

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setQuery("");
      setActiveIndex(-1);
    }
  };

  React.useEffect(() => {
    if (!open) {
      return;
    }

    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
      const selectedIndex = filteredOptions.findIndex(
        (option) => option.value === value && !option.disabled
      );
      const firstEnabled = filteredOptions.findIndex((option) => !option.disabled);
      setActiveIndex(selectedIndex >= 0 ? selectedIndex : firstEnabled);
    }, 0);

    return () => window.clearTimeout(timer);
    // Sengaja hanya bergantung pada `open`: nilai awal aktif dihitung sekali
    // saat panel dibuka (memilih ulang akan mengganggu navigasi keyboard).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const step = (direction: 1 | -1) => {
    setActiveIndex((prev) => {
      if (filteredOptions.length === 0) {
        return -1;
      }
      let next = prev;
      for (let i = 0; i < filteredOptions.length; i += 1) {
        next = (next + direction + filteredOptions.length) % filteredOptions.length;
        if (!filteredOptions[next].disabled) {
          return next;
        }
      }
      return prev;
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (open) {
          step(1);
        } else {
          setOpen(true);
        }
        break;
      case "ArrowUp":
        event.preventDefault();
        if (open) {
          step(-1);
        } else {
          setOpen(true);
        }
        break;
      case "Home":
        if (open) {
          event.preventDefault();
          setActiveIndex(filteredOptions.findIndex((option) => !option.disabled));
        }
        break;
      case "End":
        if (open) {
          event.preventDefault();
          const lastEnabled = filteredOptions
            .map((option, index) => (option.disabled ? -1 : index))
            .filter((index) => index >= 0)
            .pop();
          setActiveIndex(lastEnabled ?? -1);
        }
        break;
      case "Enter":
        if (open) {
          event.preventDefault();
          commit(filteredOptions[activeIndex]);
        }
        break;
      case "Escape":
        if (open) {
          event.preventDefault();
          handleOpenChange(false);
        }
        break;
      default:
        break;
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={handleOpenChange}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <Popover.Trigger asChild>
        <button
          type="button"
          id={id}
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-required={required || undefined}
          aria-label={ariaLabel}
          disabled={disabled}
          onKeyDown={handleKeyDown}
          className={cn(TRIGGER_BASE_CLASS, triggerClassName, className)}
        >
          <span className={cn("truncate", !selectedOption && "text-text-muted")}>
            {selectedOption?.triggerLabel ?? selectedOption?.label ?? placeholder}
          </span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align={align} sideOffset={6} className={CONTENT_CLASS}>
          {searchable ? (
            <div className="border-b border-border-default p-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <Input
                  ref={searchInputRef}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActiveIndex(-1);
                  }}
                  onKeyDown={handleKeyDown}
                  placeholder={searchPlaceholder}
                  className="h-9 border-0 bg-bg-main pl-9 shadow-none"
                />
              </div>
            </div>
          ) : null}

          <div id={listboxId} role="listbox" className="max-h-72 overflow-y-auto p-1">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-6 text-center text-sm font-medium text-text-muted">
                {emptyMessage}
              </div>
            ) : (
              filteredOptions.map((option, index) => {
                const isSelected = option.value === value;
                const isActive = index === activeIndex;
                const isGroupStart =
                  Boolean(option.group) &&
                  (index === 0 || filteredOptions[index - 1].group !== option.group);

                return (
                  <React.Fragment key={option.value}>
                    {isGroupStart ? (
                      <div
                        role="presentation"
                        className="px-3 pb-1 pt-2 text-[10px] font-extrabold uppercase tracking-wider text-text-muted"
                      >
                        {option.group}
                      </div>
                    ) : null}
                    <button
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={option.disabled}
                      data-active={isActive ? "" : undefined}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => commit(option)}
                      className={cn(
                        "flex w-full items-start justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-bg-main disabled:cursor-not-allowed disabled:opacity-50",
                        (isSelected || isActive) && "bg-bg-main"
                      )}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{option.label}</p>
                        {option.description ? (
                          <p className="truncate text-xs font-medium text-text-muted">
                            {option.description}
                          </p>
                        ) : null}
                      </div>
                      <Check
                        className={cn(
                          "mt-0.5 h-4 w-4 shrink-0 text-accent-primary",
                          !isSelected && "opacity-0"
                        )}
                      />
                    </button>
                  </React.Fragment>
                );
              })
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
