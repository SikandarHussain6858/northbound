import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, FileSpreadsheet, X } from 'lucide-react';
import { EXCEL_CORE_COLUMNS } from '../../types/booking';

export interface ExportCustomColumnOption {
  id: string;
  label: string;
}

interface ExportExcelModalProps {
  isOpen: boolean;
  onClose: () => void;
  scopeLabel: string;
  customColumns: ExportCustomColumnOption[];
  isExporting: boolean;
  onConfirmExport: (selectedColumnIds: string[]) => Promise<void> | void;
}

const CONTACT_ONLY_IDS = new Set<string>(['customer_name', 'phone', 'email', 'participants']);

export const ExportExcelModal: React.FC<ExportExcelModalProps> = ({
  isOpen,
  onClose,
  scopeLabel,
  customColumns,
  isExporting,
  onConfirmExport
}) => {
  const allAvailableIds = useMemo(
    () => [...EXCEL_CORE_COLUMNS.map((c) => c.id), ...customColumns.map((c) => c.id)],
    [customColumns]
  );

  const [selectedSet, setSelectedSet] = useState<Set<string>>(() => new Set(allAvailableIds));
  const knownIdsRef = useRef<Set<string>>(new Set(allAvailableIds));

  // Auto-select any newly discovered custom columns (e.g. when switching trip filter)
  // while preserving the admin's existing unchecked choices during the session.
  useEffect(() => {
    const known = knownIdsRef.current;
    const newlyAdded: string[] = [];
    for (const id of allAvailableIds) {
      if (!known.has(id)) {
        known.add(id);
        newlyAdded.push(id);
      }
    }
    if (newlyAdded.length > 0) {
      setSelectedSet((prev) => {
        const next = new Set(prev);
        for (const id of newlyAdded) next.add(id);
        return next;
      });
    }
  }, [allAvailableIds]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExporting, onClose]);

  const selectedOrderedIds = useMemo(
    () => allAvailableIds.filter((id) => selectedSet.has(id)),
    [allAvailableIds, selectedSet]
  );

  const selectedCoreCount = useMemo(
    () => EXCEL_CORE_COLUMNS.filter((c) => selectedSet.has(c.id)).length,
    [selectedSet]
  );

  const selectedCustomCount = useMemo(
    () => customColumns.filter((c) => selectedSet.has(c.id)).length,
    [customColumns, selectedSet]
  );

  if (!isOpen) return null;

  const toggleId = (id: string) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyPreset = (preset: 'all' | 'essential' | 'contacts' | 'clear') => {
    if (preset === 'all') {
      setSelectedSet(new Set(allAvailableIds));
      return;
    }
    if (preset === 'clear') {
      setSelectedSet(new Set());
      return;
    }
    if (preset === 'contacts') {
      setSelectedSet(new Set(allAvailableIds.filter((id) => CONTACT_ONLY_IDS.has(id))));
      return;
    }
    const essentialIds = [
      ...EXCEL_CORE_COLUMNS.filter((c) => c.essential).map((c) => c.id),
      ...customColumns.map((c) => c.id)
    ];
    setSelectedSet(new Set(essentialIds));
  };

  const toggleCoreGroup = (selectAll: boolean) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      for (const c of EXCEL_CORE_COLUMNS) {
        if (selectAll) next.add(c.id);
        else next.delete(c.id);
      }
      return next;
    });
  };

  const toggleCustomGroup = (selectAll: boolean) => {
    setSelectedSet((prev) => {
      const next = new Set(prev);
      for (const c of customColumns) {
        if (selectAll) next.add(c.id);
        else next.delete(c.id);
      }
      return next;
    });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn font-poppins"
      onClick={() => {
        if (!isExporting) onClose();
      }}
    >
      <div
        className="bg-white rounded-2xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4 bg-slate-50/70">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-volkhov font-bold text-lg text-slate-900">
                Choose Columns to Export
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{scopeLabel}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Presets */}
        <div className="px-6 py-3 border-b border-slate-100 bg-white flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mr-1">
            Presets:
          </span>
          <button
            type="button"
            onClick={() => applyPreset('all')}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            Select All
          </button>
          <button
            type="button"
            onClick={() => applyPreset('essential')}
            className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/70 text-xs font-semibold transition-colors"
          >
            Essential + Questions
          </button>
          <button
            type="button"
            onClick={() => applyPreset('contacts')}
            className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
          >
            Contacts Only
          </button>
          <button
            type="button"
            onClick={() => applyPreset('clear')}
            className="px-2.5 py-1 rounded-lg bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 text-xs font-semibold transition-colors"
          >
            Clear All
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Core Registration Columns */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Core Registration Columns
                </h4>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                  {selectedCoreCount} / {EXCEL_CORE_COLUMNS.length}
                </span>
              </div>
              <div className="flex items-center space-x-2 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => toggleCoreGroup(true)}
                  className="text-emerald-700 hover:underline"
                >
                  Select all
                </button>
                <span className="text-slate-300">·</span>
                <button
                  type="button"
                  onClick={() => toggleCoreGroup(false)}
                  className="text-slate-500 hover:text-slate-800 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EXCEL_CORE_COLUMNS.map((col) => {
                const checked = selectedSet.has(col.id);
                return (
                  <label
                    key={col.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs cursor-pointer transition-colors select-none ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-300 text-slate-900 font-semibold'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center space-x-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(col.id)}
                        className="sr-only"
                      />
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          checked
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className="truncate">{col.label}</span>
                    </span>
                    {col.essential && (
                      <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 shrink-0">
                        Core
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </section>

          {/* Trip Form Questions */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Trip Form Questions
                </h4>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-semibold">
                  {selectedCustomCount} / {customColumns.length}
                </span>
              </div>
              {customColumns.length > 0 && (
                <div className="flex items-center space-x-2 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => toggleCustomGroup(true)}
                    className="text-emerald-700 hover:underline"
                  >
                    Select all
                  </button>
                  <span className="text-slate-300">·</span>
                  <button
                    type="button"
                    onClick={() => toggleCustomGroup(false)}
                    className="text-slate-500 hover:text-slate-800 hover:underline"
                  >
                    Clear
                  </button>
                </div>
              )}
            </div>

            {customColumns.length === 0 ? (
              <div className="p-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 text-xs text-slate-500">
                No custom trip form questions found for the current selection.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {customColumns.map((col) => {
                  const checked = selectedSet.has(col.id);
                  return (
                    <label
                      key={col.id}
                      className={`flex items-start gap-2.5 px-3 py-2.5 rounded-xl border text-xs cursor-pointer transition-colors select-none ${
                        checked
                          ? 'bg-emerald-50/70 border-emerald-300 text-slate-900 font-semibold'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(col.id)}
                        className="sr-only"
                      />
                      <span
                        className={`w-4 h-4 mt-0.5 rounded flex items-center justify-center border shrink-0 transition-colors ${
                          checked
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className="leading-snug break-words">{col.label}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs font-medium">
            {selectedOrderedIds.length === 0 ? (
              <span className="text-rose-600 font-semibold">
                Select at least 1 column to download
              </span>
            ) : (
              <span className="text-slate-600">
                <strong className="text-slate-900">{selectedOrderedIds.length}</strong> of{' '}
                {allAvailableIds.length} columns selected
              </span>
            )}
          </div>

          <div className="flex items-center justify-end space-x-2.5">
            <button
              type="button"
              disabled={isExporting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={selectedOrderedIds.length === 0 || isExporting}
              onClick={() => void onConfirmExport(selectedOrderedIds)}
              className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold shadow-sm disabled:opacity-50 transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Exporting...' : 'Download Excel (.xlsx)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
