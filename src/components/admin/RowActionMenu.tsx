import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { MoreHorizontal } from 'lucide-react';

export interface RowActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  dividerBefore?: boolean;
}

interface RowActionMenuProps {
  items: RowActionItem[];
  label?: string;
}

interface MenuPosition {
  top: number;
  left: number;
  maxHeight: number;
  origin: 'top' | 'bottom';
}

const GAP = 6;
const VIEWPORT_PAD = 12;

export const RowActionMenu: React.FC<RowActionMenuProps> = ({ items, label = 'More actions' }) => {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const computePosition = useCallback(() => {
    const triggerEl = triggerRef.current;
    const menuEl = dropdownRef.current;
    if (!triggerEl || !menuEl) return;

    const triggerRect = triggerEl.getBoundingClientRect();
    const menuRect = menuEl.getBoundingClientRect();
    const menuWidth = menuRect.width || 224;
    const menuHeight = menuRect.height || 260;

    const left = Math.max(
      VIEWPORT_PAD,
      Math.min(triggerRect.right - menuWidth, window.innerWidth - menuWidth - VIEWPORT_PAD)
    );

    const spaceBelow = window.innerHeight - triggerRect.bottom - VIEWPORT_PAD - GAP;
    const spaceAbove = triggerRect.top - VIEWPORT_PAD - GAP;

    if (spaceBelow >= menuHeight || spaceBelow >= spaceAbove) {
      setPosition({
        top: triggerRect.bottom + GAP,
        left,
        maxHeight: Math.max(120, spaceBelow),
        origin: 'top'
      });
    } else {
      const clampedHeight = Math.min(menuHeight, spaceAbove);
      setPosition({
        top: Math.max(VIEWPORT_PAD, triggerRect.top - GAP - clampedHeight),
        left,
        maxHeight: Math.max(120, spaceAbove),
        origin: 'bottom'
      });
    }
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setPosition(null);
      return;
    }
    computePosition();
  }, [open, items.length, computePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        dropdownRef.current &&
        !dropdownRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    const handleScroll = (e: Event) => {
      if (dropdownRef.current && dropdownRef.current.contains(e.target as Node)) {
        return;
      }
      setOpen(false);
    };

    const handleResize = () => {
      computePosition();
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    window.addEventListener('scroll', handleScroll, true);
    window.addEventListener('resize', handleResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [open, computePosition]);

  if (items.length === 0) return null;

  return (
    <div
      className="relative inline-block text-left"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        title={label}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        className={`p-1.5 rounded-lg border transition-colors ${
          open
            ? 'border-slate-300 bg-slate-100 text-slate-900 shadow-xs'
            : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50 hover:border-slate-300'
        }`}
      >
        <MoreHorizontal className="w-4 h-4" />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            role="menu"
            onClick={(e) => e.stopPropagation()}
            style={{
              top: position?.top ?? -9999,
              left: position?.left ?? -9999,
              maxHeight: position?.maxHeight,
              visibility: position ? 'visible' : 'hidden'
            }}
            className="fixed z-[70] w-56 rounded-2xl bg-white shadow-[0_12px_36px_-8px_rgba(15,22,42,0.18),0_4px_12px_-4px_rgba(15,22,42,0.08)] ring-1 ring-slate-900/10 p-1.5 font-poppins overflow-y-auto"
          >
            {items.map((item, idx) => {
              const baseClass = `w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium text-left transition-colors ${
                item.danger
                  ? 'text-rose-600 hover:bg-rose-50 hover:text-rose-700'
                  : 'text-slate-700 hover:bg-slate-100/90 hover:text-slate-950'
              } ${item.disabled ? 'opacity-50 pointer-events-none' : ''}`;

              return (
                <React.Fragment key={idx}>
                  {item.dividerBefore && idx > 0 && (
                    <div className="my-1 border-t border-slate-100" role="separator" />
                  )}
                  {item.href ? (
                    <a
                      role="menuitem"
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => setOpen(false)}
                      className={baseClass}
                    >
                      {item.icon && (
                        <span className="w-4 h-4 flex items-center justify-center shrink-0">
                          {item.icon}
                        </span>
                      )}
                      <span>{item.label}</span>
                    </a>
                  ) : (
                    <button
                      role="menuitem"
                      type="button"
                      disabled={item.disabled}
                      onClick={() => {
                        setOpen(false);
                        item.onClick?.();
                      }}
                      className={baseClass}
                    >
                      {item.icon && (
                        <span className="w-4 h-4 flex items-center justify-center shrink-0">
                          {item.icon}
                        </span>
                      )}
                      <span>{item.label}</span>
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </div>
  );
};
