import { useRef, useEffect, useState } from 'react';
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
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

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

      {open && (
        <div className="absolute left-0 mt-1.5 min-w-full w-max max-w-xs max-h-60 overflow-y-auto bg-card border border-border/50 rounded-xl shadow-xl z-50 py-1.5">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => { onChange(opt.value); setOpen(false); }}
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
        </div>
      )}
    </div>
  );
}
