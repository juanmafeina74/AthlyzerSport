import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

export interface SearchableSelectOption {
  value: string | number;
  label: string;
  hint?: string;
}

interface SearchableSelectProps {
  options: SearchableSelectOption[];
  value: string | number | '';
  onChange: (value: string | number | '') => void;
  placeholder?: string;
  disabled?: boolean;
  aria_label?: string;
  className?: string;
  maxHeight?: string;
}

function normalizar(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

export default function SearchableSelect({
  options,
  value,
  onChange,
  placeholder = 'Buscar...',
  disabled = false,
  aria_label,
  className = '',
  maxHeight = 'max-h-64'
}: SearchableSelectProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedOption = options.find(opt => opt.value === value);
  const filtered = options.filter(opt => 
    normalizar(opt.label).includes(normalizar(query)) ||
    normalizar(opt.hint || '').includes(normalizar(query))
  );

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!isOpen) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setHighlightedIndex(prev => (prev + 1) % (filtered.length || 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setHighlightedIndex(prev => (prev - 1 + (filtered.length || 1)) % (filtered.length || 1));
        break;
      case 'Enter':
        event.preventDefault();
        if (filtered[highlightedIndex]) {
          onChange(filtered[highlightedIndex].value);
          setIsOpen(false);
        }
        break;
      case 'Escape':
        event.preventDefault();
        setIsOpen(false);
        break;
      default:
        break;
    }
  }

  useEffect(() => {
    if (!listRef.current) return;
    const highlighted = listRef.current.children[highlightedIndex] as HTMLElement;
    if (highlighted) {
      highlighted.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIndex]);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={isOpen ? query : (selectedOption?.label || '')}
          onChange={event => setQuery(event.target.value)}
          onFocus={() => !disabled && setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder={isOpen ? placeholder : ''}
          disabled={disabled}
          aria-label={aria_label}
          aria-expanded={isOpen}
          aria-autocomplete="list"
          className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-2 pr-10 text-sm focus:outline-none focus:ring-2 focus:ring-brand-primary disabled:bg-gray-100 disabled:text-gray-500 ${
            disabled ? 'cursor-not-allowed' : 'cursor-text'
          }`}
        />
        <button
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setIsOpen(!isOpen)}
          className="absolute right-3 top-1/2 -translate-y-1/2 transform text-gray-400 hover:text-gray-600 disabled:cursor-not-allowed"
          aria-hidden="true"
        >
          {isOpen && value ? (
            <X size={16} onClick={() => onChange('')} />
          ) : (
            <ChevronDown size={16} />
          )}
        </button>
      </div>

      {isOpen && (
        <ul
          ref={listRef}
          className={`absolute top-full z-50 mt-1 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg ${maxHeight}`}
          role="listbox"
        >
          {filtered.length === 0 ? (
            <li className="p-3 text-center text-sm text-gray-500">No hay opciones</li>
          ) : (
            filtered.map((option, index) => (
              <li
                key={option.value}
                role="option"
                aria-selected={value === option.value}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
                className={`cursor-pointer px-3 py-2 text-sm ${
                  index === highlightedIndex ? 'bg-brand-light' : ''
                } ${
                  value === option.value
                    ? 'bg-brand-primary text-white font-semibold'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className="font-medium">{option.label}</div>
                {option.hint && (
                  <div className={`text-xs ${value === option.value ? 'text-brand-light' : 'text-gray-500'}`}>
                    {option.hint}
                  </div>
                )}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
