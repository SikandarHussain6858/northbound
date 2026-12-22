import ExcelJS from 'exceljs';
import {
  EXCEL_CORE_COLUMNS,
  type Booking,
  type ExcelCoreColumnId,
  type Participant
} from '../../src/types/booking.js';
import type { Trip } from '../../src/types/trip.js';

export class ExcelColumnSelectionError extends Error {}

export function parseSelectedColumnsQuery(
  query: Record<string, unknown>
): string[] | undefined {
  if (typeof query.col === 'string') {
    const trimmed = query.col.trim();
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(query.col)) {
    return query.col
      .filter((c): c is string => typeof c === 'string')
      .map((c) => c.trim())
      .filter(Boolean);
  }
  if (typeof query.columns === 'string') {
    return query.columns
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return undefined;
}

interface CustomColumnMeta {
  key: string;
  label: string;
  normLabel: string;
  fieldIds: Set<string>;
}

interface RowContext {
  booking: Booking;
  participant?: Participant;
  isGuestRow?: boolean;
  answerByKey: Map<string, string>;
  policySummary: string;
  notesSummary: string;
}

interface WorkbookColumnDef {
  id: string;
  header: string;
  isText?: boolean;
  meta?: CustomColumnMeta;
  getValue: (ctx: RowContext) => string | number;
}

function formatSubmissionDate(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

function formatCustomAnswerValue(ans: NonNullable<Booking['customAnswers']>[number]): string {
  if (Array.isArray(ans.value)) return ans.value.join(', ');
  if (typeof ans.value === 'boolean') return ans.value ? 'Yes' : 'No';
  if (ans.fileName) return ans.fileName;
  if (ans.value === undefined || ans.value === null) return '';
  return String(ans.value);
}

/**
 * Builds a styled .xlsx Excel workbook containing core registration fields
 * followed by one dynamic column per custom registration form question.
 * When `selectedColumns` is provided, only those columns are included.
 */
export async function buildRegistrationsWorkbookBuffer(
  bookings: Booking[],
  tripsById: Map<string, Trip>,
  sheetTitle = 'Registrations',
  selectedColumns?: string[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Northbound by HBR';
  workbook.created = new Date();

  const safeSheetTitle = (sheetTitle || 'Registrations')
    .replace(/[\\/?*[\]:]/g, ' ')
    .trim()
    .slice(0, 31) || 'Registrations';

  const sheet = workbook.addWorksheet(safeSheetTitle, {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  // Discover custom columns: preserve trip customFields order first, then any historical answers
  const customColumns: CustomColumnMeta[] = [];
  const customByKey = new Map<string, CustomColumnMeta>();
  const singleTrip = tripsById.size === 1 ? Array.from(tripsById.values())[0] : null;

  const ensureCustomCol = (key: string, label: string, fieldId?: string) => {
    const existing = customByKey.get(key);
    if (existing) {
      if (fieldId) existing.fieldIds.add(fieldId);
      return;
    }
    const meta: CustomColumnMeta = {
      key,
      label,
      normLabel: label.trim().toLowerCase(),
      fieldIds: new Set(fieldId ? [fieldId] : [])
    };
    customByKey.set(key, meta);
    customColumns.push(meta);
  };

  if (singleTrip?.customFields) {
    for (const field of singleTrip.customFields) {
      ensureCustomCol(`id:${field.id}`, field.label, field.id);
    }
  } else {
    for (const b of bookings) {
      const trip = tripsById.get(b.tripId);
      if (trip?.customFields) {
        for (const field of trip.customFields) {
          const norm = `label:${field.label.trim().toLowerCase()}`;
          ensureCustomCol(norm, field.label, field.id);
        }
      }
    }
  }

  for (const b of bookings) {
    for (const ans of b.customAnswers ?? []) {
      const label = ans.label || ans.fieldId;
      const key = singleTrip
        ? `id:${ans.fieldId}`
        : `label:${label.trim().toLowerCase()}`;
      ensureCustomCol(key, label, ans.fieldId);
    }
    for (const p of b.participants ?? []) {
      for (const ans of p.customAnswers ?? []) {
        const label = ans.label || ans.fieldId;
        const key = singleTrip
          ? `id:${ans.fieldId}`
          : `label:${label.trim().toLowerCase()}`;
        ensureCustomCol(key, label, ans.fieldId);
      }
    }
  }

  const coreValueGetters: Record<ExcelCoreColumnId, (ctx: RowContext) => string | number> = {
    booking_ref: ({ booking: b }) => String(b.bookingReference),
    status: ({ booking: b }) => String(b.bookingStatus),
    submitted_at: ({ booking: b }) => formatSubmissionDate(b.bookingDate),
    trip: ({ booking: b }) => String(b.tripTitle),
    customer_name: ({ booking: b, participant, isGuestRow }) =>
      isGuestRow && participant ? String(participant.name) : String(b.customerName),
    phone: ({ booking: b, participant, isGuestRow }) =>
      isGuestRow && participant ? String(participant.phoneNumber || '') : String(b.phoneNumber),
    email: ({ booking: b, participant, isGuestRow }) =>
      isGuestRow && participant ? String(participant.email || '') : String(b.email),
    participants: ({ booking: b, isGuestRow }) =>
      isGuestRow ? '' : Number(b.numberOfParticipants || 1),
    total_amount: ({ booking: b, isGuestRow }) =>
      isGuestRow ? '' : Number(b.totalBookingAmount || 0),
    discount_applied: ({ booking: b, isGuestRow }) => {
      if (isGuestRow) return '';
      const bd = b.pricingBreakdown;
      if (!bd || bd.totalDiscount <= 0 || bd.appliedDiscounts.length === 0) return '';
      const labels = bd.appliedDiscounts.map((d) => d.label).join(' + ');
      return `${labels} (-PKR ${bd.totalDiscount.toLocaleString('en-US')})`;
    },
    payment_status: ({ booking: b }) =>
      b.payment?.status === 'Paid' ? 'Verified' : 'Pending Verification',
    payment_ref: ({ booking: b }) => (b.paymentReference ? String(b.paymentReference) : ''),
    receipt_uploaded: ({ booking: b }) => (b.paymentReceiptUrl ? 'Yes' : 'No'),
    special_requests: ({ booking: b }) => (b.specialRequests ? String(b.specialRequests) : ''),
    policies_accepted: ({ policySummary }) => policySummary,
    internal_notes: ({ notesSummary }) => notesSummary,
    form_version: ({ booking: b }) => `v${b.formVersionNumber ?? 1}`
  };

  const coreDefs: WorkbookColumnDef[] = EXCEL_CORE_COLUMNS.map((col) => ({
    id: col.id,
    header: col.label,
    isText: col.isText,
    getValue: coreValueGetters[col.id]
  }));

  const coreById = new Map<string, WorkbookColumnDef>(coreDefs.map((c) => [c.id, c]));

  const customDefs: WorkbookColumnDef[] = customColumns.map((meta) => ({
    id: `custom:${meta.key}`,
    header: meta.label,
    meta,
    getValue: ({ answerByKey }) => answerByKey.get(meta.key) ?? ''
  }));

  let activeColumns: WorkbookColumnDef[];
  if (selectedColumns === undefined) {
    activeColumns = [...coreDefs, ...customDefs];
  } else {
    activeColumns = [];
    const addedIds = new Set<string>();
    const addCol = (col: WorkbookColumnDef | undefined) => {
      if (col && !addedIds.has(col.id)) {
        addedIds.add(col.id);
        activeColumns.push(col);
      }
    };

    for (const token of selectedColumns) {
      const coreMatch = coreById.get(token);
      if (coreMatch) {
        addCol(coreMatch);
        continue;
      }
      if (token.startsWith('custom:id:')) {
        const fid = token.slice('custom:id:'.length);
        const match = customDefs.find(
          (c) => c.meta?.key === `id:${fid}` || c.meta?.fieldIds.has(fid)
        );
        addCol(match);
        continue;
      }
      if (token.startsWith('custom:label:')) {
        const lbl = token.slice('custom:label:'.length).trim().toLowerCase();
        const match = customDefs.find((c) => c.meta?.normLabel === lbl);
        addCol(match);
      }
    }

    if (activeColumns.length === 0) {
      throw new ExcelColumnSelectionError('Please select at least one valid column to export.');
    }
  }

  const allHeaders = activeColumns.map((c) => c.header);
  const headerRow = sheet.addRow(allHeaders);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF0F162A' }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FF334155' } }
    };
  });

  // Track max width per column for clean auto-sizing
  const colWidths = allHeaders.map((h) => Math.max(12, Math.min(42, h.length + 4)));

  let totalEmittedRows = 0;

  for (const b of bookings) {
    const policyAcks = b.policyAcknowledgements ?? [];
    const policySummary =
      policyAcks.length > 0
        ? `${policyAcks.filter((p) => p.accepted).length}/${policyAcks.length} accepted`
        : '';

    const notesSummary = (b.internalNotes ?? [])
      .map((n) => `${n.author}: ${n.content}`)
      .join(' | ');

    const buildAnswerMap = (answers?: NonNullable<Booking['customAnswers']>) => {
      const map = new Map<string, string>();
      for (const ans of answers ?? []) {
        const key = singleTrip
          ? `id:${ans.fieldId}`
          : `label:${(ans.label || ans.fieldId).trim().toLowerCase()}`;
        map.set(key, formatCustomAnswerValue(ans));
      }
      return map;
    };

    const hasDetailedGuests =
      (b.participants?.length ?? 0) > 1 &&
      b.participants
        .slice(1)
        .some((p) =>
          Boolean(p.phoneNumber || p.email || (p.customAnswers && p.customAnswers.length > 0))
        );

    const emitRow = (ctx: RowContext) => {
      const rowValues: Array<string | number> = activeColumns.map((col) => col.getValue(ctx));
      const row = sheet.addRow(rowValues);
      totalEmittedRows++;
      row.eachCell((cell, colNumber) => {
        if (activeColumns[colNumber - 1]?.isText) {
          cell.numFmt = '@';
        }
        cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
        const valStr = String(cell.value ?? '');
        const idx = colNumber - 1;
        if (idx >= 0 && idx < colWidths.length) {
          colWidths[idx] = Math.max(colWidths[idx], Math.min(42, valStr.length + 3));
        }
      });
    };

    if (hasDetailedGuests) {
      b.participants.forEach((participant, pIdx) => {
        const answers =
          pIdx === 0 && (!participant.customAnswers || participant.customAnswers.length === 0)
            ? b.customAnswers
            : participant.customAnswers;
        emitRow({
          booking: b,
          participant,
          isGuestRow: pIdx > 0,
          answerByKey: buildAnswerMap(answers),
          policySummary,
          notesSummary
        });
      });
    } else {
      emitRow({
        booking: b,
        answerByKey: buildAnswerMap(b.customAnswers),
        policySummary,
        notesSummary
      });
    }
  }

  colWidths.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  if (allHeaders.length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, totalEmittedRows + 1), column: allHeaders.length }
    };
  }

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}
