import * as React from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { RECORD_TYPES } from "@/config/documentKinds";
import { cn } from "@/lib/utils";
import { Z_INDEX } from "@/lib/zIndex";
import type { RecordSummary, RecordType } from "@/types/documents";

interface RecordPickerProps {
  recordType: RecordType;
  records: RecordSummary[];
  value: number | null;
  onChange: (record: RecordSummary) => void;
  loading?: boolean;
  disabled?: boolean;
  isLight: boolean;
  /** Ids to leave out, e.g. records the file is already linked to. */
  excludeIds?: Set<number>;
  "aria-label": string;
}

// Rendering thousands of rows per keystroke makes typing lag; past this the user narrows instead.
const MAX_ROWS = 100;

const tokenize = (query: string) => query.trim().toLowerCase().split(/\s+/).filter(Boolean);

/** Searchable dropdown of one record type's records, showing each record's basic info. */
export const RecordPicker = ({
  recordType,
  records,
  value,
  onChange,
  loading = false,
  disabled = false,
  isLight,
  excludeIds,
  "aria-label": ariaLabel,
}: RecordPickerProps) => {
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const searchBoxRef = React.useRef<HTMLDivElement>(null);
  const listRef = React.useRef<HTMLUListElement>(null);
  const baseId = React.useId();
  const listboxId = `${baseId}-listbox`;
  const optionId = (index: number) => `${baseId}-option-${index}`;
  const noun = RECORD_TYPES[recordType].label.toLowerCase();
  const nounPlural = RECORD_TYPES[recordType].plural.toLowerCase();

  const searchable = React.useMemo(
    () =>
      records
        .filter((record) => !excludeIds?.has(record.id))
        .map((record) => ({
          record,
          haystack: [record.title, record.oneLine, ...record.facts.map((fact) => fact.value)].join(" ").toLowerCase(),
        })),
    [records, excludeIds],
  );
  const tokens = tokenize(query);
  const matches = searchable.filter(({ haystack }) => tokens.every((token) => haystack.includes(token)));
  const rows = matches.slice(0, MAX_ROWS).map(({ record }) => record);
  const selected = value == null ? undefined : records.find((record) => record.id === value);

  const select = (record: RecordSummary) => {
    onChange(record);
    setOpen(false);
  };

  React.useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    if (!list || !row) return;
    if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
    else if (row.offsetTop + row.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTop = row.offsetTop + row.offsetHeight - list.clientHeight;
    }
  }, [activeIndex, open]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(Math.min(index + 1, rows.length - 1), 0));
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (rows[activeIndex]) select(rows[activeIndex]);
    }
  };

  const muted = isLight ? "text-gray-500" : "text-white/55";
  const countLine = loading
    ? `Loading ${nounPlural}…`
    : matches.length > MAX_ROWS
      ? `Showing ${MAX_ROWS} of ${matches.length.toLocaleString()}: type to narrow`
      : `${matches.length.toLocaleString()} ${matches.length === 1 ? noun : nounPlural}`;

  return (
    <Popover
      open={open && !disabled}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setQuery("");
          setActiveIndex(0);
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={`${ariaLabel}: ${selected?.title ?? `choose a ${noun}`}`}
          // Shares the select trigger's slot so index.css gives it the same border and light-theme colours.
          data-slot="select-trigger"
          disabled={disabled}
          className="flex h-9 w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-purple-300/30 bg-white/5 px-3 text-sm text-white shadow-xs outline-none transition-[color,box-shadow] focus-visible:ring-[3px] focus-visible:ring-purple-400/40 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className={cn("min-w-0 flex-1 truncate text-left", !selected && "opacity-70")}>
            {selected?.title ?? `Choose a ${noun}`}
          </span>
          <ChevronDown className="size-4 shrink-0 opacity-70" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        aria-label={`Choose a ${noun}`}
        style={{ zIndex: Z_INDEX.modalDropdown }}
        collisionPadding={8}
        align="start"
        className={cn(
          "flex w-[max(var(--radix-popover-trigger-width),26rem)] max-w-[calc(100vw_-_1rem)] flex-col overflow-hidden p-0",
          isLight ? "text-gray-900" : "text-white",
        )}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          searchBoxRef.current?.querySelector("input")?.focus({ preventScroll: true });
        }}
      >
        <div ref={searchBoxRef} className="relative p-2">
          <Search
            className={cn(
              "pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2",
              isLight ? "text-gray-400" : "text-purple-300/60",
            )}
          />
          <Input
            role="combobox"
            aria-label={`Search ${nounPlural}`}
            aria-expanded
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={rows[activeIndex] ? optionId(activeIndex) : undefined}
            autoComplete="off"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleKeyDown}
            placeholder={recordType === "well" ? "Search name, API #, operator…" : `Search ${nounPlural}…`}
            className={cn(
              "h-9 pl-9",
              isLight
                ? "bg-white border-purple-200 text-gray-900 placeholder:text-gray-400"
                : "bg-white/5 border-purple-300/30 text-white placeholder:text-purple-300/40",
            )}
          />
        </div>
        <div className={cn("border-y px-3 py-2 text-xs", isLight ? "border-purple-200" : "border-purple-300/15", muted)}>
          <span aria-live="polite">{countLine}</span>
        </div>
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          aria-label={`Matching ${nounPlural}`}
          className={cn("max-h-72 overflow-y-auto", rows.length > 0 && "space-y-0.5 p-1.5")}
        >
          {rows.map((record, index) => {
            const isActive = index === activeIndex;
            return (
              <li
                key={record.id}
                id={optionId(index)}
                role="option"
                aria-selected={isActive}
                data-index={index}
                onMouseDown={(event) => event.preventDefault()}
                onMouseMove={() => {
                  if (!isActive) setActiveIndex(index);
                }}
                onClick={() => select(record)}
                className={cn(
                  "flex cursor-pointer items-start justify-between gap-3 rounded-lg px-3 py-2",
                  isActive && (isLight ? "bg-purple-100" : "bg-purple-600/30"),
                )}
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold">{record.title}</div>
                  {record.oneLine && <div className={cn("truncate text-xs", muted)}>{record.oneLine}</div>}
                </div>
                {record.id === value && <Check className="mt-0.5 size-4 shrink-0" aria-label="Selected" />}
              </li>
            );
          })}
        </ul>
        {!loading && rows.length === 0 && (
          <p className={cn("px-3 py-6 text-center text-sm", muted)}>
            {searchable.length === 0
              ? `No ${nounPlural} to link to`
              : `No ${nounPlural} match “${query.trim()}”`}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default RecordPicker;
