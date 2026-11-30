import { useRef, useEffect, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  icon?: React.ReactNode;
}

interface CustomSelectProps {
  value: string;
  onChange: (val: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  fullWidth?: boolean;
}

export default function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Sélectionner',
  className = '',
  disabled = false,
  fullWidth = false,
}: CustomSelectProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top?: number; bottom?: number; left: number; minWidth: number }>({
    top: 0,
    left: 0,
    minWidth: 160,
  });
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    if (!ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUp = spaceBelow < 220 && rect.top > 220;
    const left = Math.min(rect.left, window.innerWidth - Math.max(rect.width, 180) - 8);
    setCoords({
      ...(openUp ? { bottom: window.innerHeight - rect.top + 6 } : { top: rect.bottom + 6 }),
      left: Math.max(8, left),
      minWidth: rect.width,
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        ref.current &&
        !ref.current.contains(target) &&
        (!menuRef.current || !menuRef.current.contains(target))
      ) {
        setOpen(false);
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

  const selected = options.find((o) => o.value === value);
  const label = selected ? selected.label : placeholder;
  const icon = selected?.icon;

  return (
    <div ref={ref} className={`relative ${fullWidth ? 'w-full' : 'flex-none'} ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((p) => !p)}
        className={`inline-flex items-center gap-2 text-sm font-medium rounded-xl px-4 py-2.5 border outline-none
          focus:ring-2 focus:ring-primary/50 focus:border-primary shadow-sm transition-all cursor-pointer
          ${fullWidth ? 'w-full justify-between' : ''}
          ${open ? 'border-primary/70 bg-primary/5' : 'border-border/50 bg-background'}
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          text-foreground`}
      >
        <span className="flex items-center gap-2 truncate">
          {icon && <span className="shrink-0">{icon}</span>}
          <span className="truncate">{label}</span>
        </span>
        <ChevronDown
          size={15}
          className={`ml-1 opacity-70 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              ...(coords.top !== undefined ? { top: coords.top } : { bottom: coords.bottom }),
              left: coords.left,
              minWidth: coords.minWidth,
              zIndex: 9999,
            }}
            className="w-max max-w-xs max-h-60 overflow-y-auto bg-card border border-border/50 rounded-xl shadow-xl py-1.5"
          >
            {options.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full text-left px-3.5 py-2 text-sm flex items-center gap-2.5 transition-colors
                  ${value === opt.value
                    ? 'bg-primary/10 text-primary font-semibold'
                    : 'text-foreground hover:bg-muted/60 font-medium'
                  }`}
              >
                {opt.icon && <span className="shrink-0 opacity-80">{opt.icon}</span>}
                <span className="flex-1">{opt.label}</span>
                {value === opt.value && <Check size={13} className="shrink-0 text-primary" />}
              </button>
            ))}
          </div>,
          document.body
        )}
    </div>
  );
}
