import ExcelJS from 'exceljs';
import type { Booking } from '../../src/types/booking.js';
import type { Trip } from '../../src/types/trip.js';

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
 */
export async function buildRegistrationsWorkbookBuffer(
  bookings: Booking[],
  tripsById: Map<string, Trip>,
  sheetTitle = 'Registrations'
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
  const customColumns: Array<{ key: string; label: string }> = [];
  const seenKeys = new Set<string>();
  const singleTrip = tripsById.size === 1 ? Array.from(tripsById.values())[0] : null;

  if (singleTrip?.customFields) {
    for (const field of singleTrip.customFields) {
      const key = `id:${field.id}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        customColumns.push({ key, label: field.label });
      }
    }
  } else {
    for (const b of bookings) {
      const trip = tripsById.get(b.tripId);
      if (trip?.customFields) {
        for (const field of trip.customFields) {
          const norm = `label:${field.label.trim().toLowerCase()}`;
          if (!seenKeys.has(norm)) {
            seenKeys.add(norm);
            customColumns.push({ key: norm, label: field.label });
          }
        }
      }
    }
  }

  for (const b of bookings) {
    for (const ans of b.customAnswers ?? []) {
      const key = singleTrip
        ? `id:${ans.fieldId}`
        : `label:${(ans.label || ans.fieldId).trim().toLowerCase()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        customColumns.push({ key, label: ans.label || ans.fieldId });
      }
    }
  }

  const fixedHeaders = [
    'Booking Ref',
    'Status',
    'Submitted At',
    'Trip',
    'Customer Name',
    'Phone / WhatsApp',
    'Email',
    'Participants',
    'Total Amount (PKR)',
    'Payment Status',
    'Payment Ref',
    'Receipt Uploaded',
    'Special Requests',
    'Policies Accepted',
    'Internal Notes',
    'Form Version'
  ];

  const allHeaders = [...fixedHeaders, ...customColumns.map((c) => c.label)];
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

  // Text-formatted column indices (1-based): Booking Ref (1), Phone (6), Payment Ref (11)
  const textColIndices = new Set<number>([1, 6, 11]);

  for (const b of bookings) {
    const answerByKey = new Map<string, string>();
    for (const ans of b.customAnswers ?? []) {
      const key = singleTrip
        ? `id:${ans.fieldId}`
        : `label:${(ans.label || ans.fieldId).trim().toLowerCase()}`;
      answerByKey.set(key, formatCustomAnswerValue(ans));
    }

    const policyAcks = b.policyAcknowledgements ?? [];
    const policySummary =
      policyAcks.length > 0
        ? `${policyAcks.filter((p) => p.accepted).length}/${policyAcks.length} accepted`
        : '';

    const notesSummary = (b.internalNotes ?? [])
      .map((n) => `${n.author}: ${n.content}`)
      .join(' | ');

    const rowValues: Array<string | number> = [
      String(b.bookingReference),
      String(b.bookingStatus),
      formatSubmissionDate(b.bookingDate),
      String(b.tripTitle),
      String(b.customerName),
      String(b.phoneNumber),
      String(b.email),
      Number(b.numberOfParticipants || 1),
      Number(b.totalBookingAmount || 0),
      b.payment?.status === 'Paid' ? 'Verified' : 'Pending Verification',
      b.paymentReference ? String(b.paymentReference) : '',
      b.paymentReceiptUrl ? 'Yes' : 'No',
      b.specialRequests ? String(b.specialRequests) : '',
      policySummary,
      notesSummary,
      `v${b.formVersionNumber ?? 1}`,
      ...customColumns.map((c) => answerByKey.get(c.key) ?? '')
    ];

    const row = sheet.addRow(rowValues);
    row.eachCell((cell, colNumber) => {
      if (textColIndices.has(colNumber)) {
        cell.numFmt = '@';
      }
      cell.alignment = { vertical: 'top', horizontal: 'left', wrapText: true };
      const valStr = String(cell.value ?? '');
      const idx = colNumber - 1;
      if (idx >= 0 && idx < colWidths.length) {
        colWidths[idx] = Math.max(colWidths[idx], Math.min(42, valStr.length + 3));
      }
    });
  }

  colWidths.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  if (allHeaders.length > 0) {
    sheet.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: Math.max(1, bookings.length + 1), column: allHeaders.length }
    };
  }

  const out = await workbook.xlsx.writeBuffer();
  return Buffer.from(out);
}
