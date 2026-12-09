import { useRef, useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';

interface CustomDatePickerProps {
  value: string;
  onChange: (val: string) => void;
  mode?: 'date' | 'datetime';
  placeholder?: string;
  min?: string;
  className?: string;
  disabled?: boolean;
  error?: boolean;
}

const MONTHS_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
];
const DAYS_FR = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'];

const pad = (n: number) => String(n).padStart(2, '0');

function parseValue(value: string) {
  if (!value) return null;
  const [datePart, timePart] = value.split('T');
  const [y, m, d] = (datePart || '').split('-').map(Number);
  if (!y || !m || !d) return null;
  let hh = 0;
  let mm = 0;
  if (timePart) {
    const [h, min] = timePart.split(':').map(Number);
    if (!Number.isNaN(h)) hh = h;
    if (!Number.isNaN(min)) mm = min;
  }
  return { year: y, month: m - 1, day: d, hour: hh, minute: mm };
}

export default function CustomDatePicker({
  value,
  onChange,
  mode = 'date',
  placeholder,
  min,
  className = '',
  disabled = false,
  error = false,
}: CustomDatePickerProps) {
  const parsed = useMemo(() => parseValue(value), [value]);
  const today = useMemo(() => new Date(), []);

  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsed?.month ?? today.getMonth());
  const [showYearGrid, setShowYearGrid] = useState(false);

  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number }>({
    top: 0,
    left: 0,
  });

  const ref = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const popupH = mode === 'datetime' ? 350 : 320;
    const popupW = mode === 'datetime' ? 370 : 290;
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < popupH && rect.top > popupH;
    const left = Math.min(rect.left, window.innerWidth - popupW - 10);
    setCoords({
      ...(openUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      left: Math.max(8, left),
    });
  }, [mode]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        ref.current &&
        !ref.current.contains(target) &&
        (!popupRef.current || !popupRef.current.contains(target))
      ) {
        setOpen(false);
        setShowYearGrid(false);
      }
    };
    const handleScrollOrResize = () => updatePosition();
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updatePosition]);

  const minDateStr = min ? min.split('T')[0] : '';

  const emit = (y: number, m: number, d: number, h: number, minVal: number) => {
    const dateStr = `${y}-${pad(m + 1)}-${pad(d)}`;
    if (mode === 'datetime') {
      onChange(`${dateStr}T${pad(h)}:${pad(minVal)}`);
    } else {
      onChange(dateStr);
    }
  };

  const handleSelectDay = (day: number) => {
    const h = parsed?.hour ?? 9;
    const minVal = parsed?.minute ?? 0;
    emit(viewYear, viewMonth, day, h, minVal);
    if (mode === 'date') {
      setOpen(false);
    }
  };

  const handleSelectTime = (h: number, minVal: number) => {
    const y = parsed?.year ?? viewYear;
    const m = parsed?.month ?? viewMonth;
    const d = parsed?.day ?? today.getDate();
    emit(y, m, d, h, minVal);
  };

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const startOffset = (firstDayOfMonth + 6) % 7; // Lundi = 0
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const yearsList = useMemo(() => {
    const arr: number[] = [];
    for (let y = today.getFullYear() + 5; y >= 1930; y--) arr.push(y);
    return arr;
  }, [today]);

  const displayText = parsed
    ? mode === 'datetime'
      ? `${pad(parsed.day)}/${pad(parsed.month + 1)}/${parsed.year} ${pad(parsed.hour)}:${pad(parsed.minute)}`
      : `${pad(parsed.day)}/${pad(parsed.month + 1)}/${parsed.year}`
    : placeholder || (mode === 'datetime' ? 'jj/mm/aaaa hh:mm' : 'jj/mm/aaaa');

  return (
    <div ref={ref} className={`relative w-full ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!open && parsed) {
            setViewYear(parsed.year);
            setViewMonth(parsed.month);
          }
          setOpen((p) => !p);
        }}
        className={`w-full inline-flex items-center justify-between gap-2 text-sm font-medium rounded-xl px-3.5 py-2.5 border outline-none
          focus:ring-2 focus:ring-primary/50 focus:border-primary shadow-sm transition-all cursor-pointer
          ${error ? 'border-red-500 ring-2 ring-red-500/20 bg-red-500/5' : open ? 'border-primary/70 bg-primary/5' : 'border-border/50 bg-background'}
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          ${parsed ? 'text-foreground' : 'text-muted-foreground'}`}
      >
        <span className="truncate">{displayText}</span>
        <CalendarIcon size={15} className="shrink-0 opacity-70" />
      </button>

      {open &&
        createPortal(
          <div
            ref={popupRef}
            style={{
              position: 'fixed',
              ...(coords.top !== undefined ? { top: coords.top } : { bottom: coords.bottom }),
              left: coords.left,
              zIndex: 9999,
            }}
            className="bg-card border border-border/60 rounded-2xl shadow-2xl p-3.5 flex gap-3 select-none"
          >
            {/* Partie Calendrier */}
            <div className="w-[260px]">
              {/* Header Mois / Année */}
              <div className="flex items-center justify-between mb-3">
                <button
                  type="button"
                  onClick={() => setShowYearGrid((s) => !s)}
                  className="text-sm font-bold text-foreground hover:text-primary px-2 py-1 rounded-lg hover:bg-muted/60 transition-colors flex items-center gap-1"
                >
                  <span>{MONTHS_FR[viewMonth]} {viewYear}</span>
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={prevMonth}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={nextMonth}
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              {showYearGrid ? (
                <div className="grid grid-cols-4 gap-1.5 max-h-[220px] overflow-y-auto pr-1">
                  {yearsList.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        setViewYear(yr);
                        setShowYearGrid(false);
                      }}
                      className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        yr === viewYear
                          ? 'bg-primary text-primary-foreground'
                          : 'text-foreground hover:bg-muted/70'
                      }`}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  {/* Jours semaine */}
                  <div className="grid grid-cols-7 gap-1 mb-1">
                    {DAYS_FR.map((d) => (
                      <div key={d} className="text-center text-[11px] font-bold text-muted-foreground py-1">
                        {d}
                      </div>
                    ))}
                  </div>

                  {/* Grille jours */}
                  <div className="grid grid-cols-7 gap-1">
                    {Array.from({ length: startOffset }).map((_, i) => (
                      <div key={`empty-${i}`} />
                    ))}
                    {Array.from({ length: daysInMonth }).map((_, idx) => {
                      const day = idx + 1;
                      const dateStr = `${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`;
                      const isDisabled = Boolean(minDateStr && dateStr < minDateStr);
                      const isSelected =
                        parsed?.year === viewYear &&
                        parsed?.month === viewMonth &&
                        parsed?.day === day;
                      const isToday =
                        today.getFullYear() === viewYear &&
                        today.getMonth() === viewMonth &&
                        today.getDate() === day;

                      return (
                        <button
                          key={day}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => handleSelectDay(day)}
                          className={`h-8 w-8 mx-auto rounded-lg text-xs font-semibold flex items-center justify-center transition-all ${
                            isDisabled
                              ? 'opacity-30 cursor-not-allowed text-muted-foreground'
                              : isSelected
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : isToday
                                  ? 'border border-primary text-primary hover:bg-primary/10'
                                  : 'text-foreground hover:bg-muted/70'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Footer */}
              <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-border/50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onChange('');
                    setOpen(false);
                  }}
                  className="text-muted-foreground hover:text-foreground font-medium flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-muted/50"
                >
                  <X size={12} /> Effacer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const h = parsed?.hour ?? today.getHours();
                    const m = parsed?.minute ?? today.getMinutes();
                    emit(today.getFullYear(), today.getMonth(), today.getDate(), h, m);
                    setViewYear(today.getFullYear());
                    setViewMonth(today.getMonth());
                    if (mode === 'date') setOpen(false);
                  }}
                  className="text-primary hover:bg-primary/10 font-semibold px-2.5 py-1 rounded-lg transition-colors"
                >
                  Aujourd'hui
                </button>
              </div>
            </div>

            {/* Partie Heure / Minutes (si datetime) */}
            {mode === 'datetime' && (
              <div className="border-l border-border/50 pl-3 flex flex-col">
                <div className="flex items-center gap-1 text-[11px] font-bold text-muted-foreground mb-2">
                  <Clock size={12} /> Heure
                </div>
                <div className="flex gap-1.5 h-[225px]">
                  <div className="overflow-y-auto pr-1 space-y-1">
                    {Array.from({ length: 24 }).map((_, h) => {
                      const active = (parsed?.hour ?? 9) === h;
                      return (
                        <button
                          key={h}
                          type="button"
                          onClick={() => handleSelectTime(h, parsed?.minute ?? 0)}
                          className={`block w-9 py-1 rounded-lg text-xs font-semibold text-center transition-colors ${
                            active
                              ? 'bg-primary text-primary-foreground'
                              : 'text-foreground hover:bg-muted/70'
                          }`}
                        >
                          {pad(h)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="overflow-y-auto pr-1 space-y-1">
                    {Array.from({ length: 12 }).map((_, idx) => {
                      const minVal = idx * 5;
                      const active = (parsed?.minute ?? 0) === minVal;
                      return (
                        <button
                          key={minVal}
                          type="button"
                          onClick={() => handleSelectTime(parsed?.hour ?? 9, minVal)}
                          className={`block w-9 py-1 rounded-lg text-xs font-semibold text-center transition-colors ${
                            active
                              ? 'bg-primary text-primary-foreground'
                              : 'text-foreground hover:bg-muted/70'
                          }`}
                        >
                          {pad(minVal)}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="mt-auto pt-2 text-xs font-bold text-primary hover:underline text-center"
                >
                  OK
                </button>
              </div>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}
