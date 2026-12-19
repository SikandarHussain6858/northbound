import React from 'react';
import type { TripItineraryDay } from '../types/trip';

export interface ParsedItineraryLine {
  kind: 'time' | 'bullet' | 'text';
  timeLabel?: string;
  text: string;
}

const SCHEDULE_TIME_PREFIX_RE =
  /\b\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)(?:\s+onwards)?(?:\s*[-–—to]+\s*\d{1,2}:\d{2}\s*(?:AM|PM|am|pm))?\b(?=\s*[-–—:])/g;

const LEADING_TIME_LINE_RE =
  /^(\d{1,2}:\d{2}\s*(?:AM|PM|am|pm)(?:\s+onwards)?(?:\s*[-–—to]+\s*\d{1,2}:\d{2}\s*(?:AM|PM|am|pm))?)\s*[-–—:]\s*(.+)$/;

function splitFlattenedLine(rawLine: string): Array<{ text: string; forcedBullet?: boolean }> {
  const trimmed = rawLine.trim();
  if (!trimmed) return [];

  // 1. Split on inline timestamps (after index 0), keeping time ranges intact
  const timeMatches = Array.from(trimmed.matchAll(SCHEDULE_TIME_PREFIX_RE));
  const timeSegments: string[] = [];
  let cursor = 0;
  for (const match of timeMatches) {
    const idx = match.index ?? 0;
    if (idx > cursor) {
      const before = trimmed.slice(cursor, idx).trim();
      if (before) timeSegments.push(before);
      cursor = idx;
    }
  }
  const tail = trimmed.slice(cursor).trim();
  if (tail) timeSegments.push(tail);

  // 2. Expand inline colon-bullet lists (`...activities: - A - B`) and trailing `*Note*`
  const expanded: Array<{ text: string; forcedBullet?: boolean }> = [];
  for (const seg of timeSegments) {
    const colonBulletMatch = /^(.*?:)\s+[-•]\s+(.+)$/.exec(seg);
    if (colonBulletMatch) {
      const header = colonBulletMatch[1].trim();
      const rest = colonBulletMatch[2].trim();
      if (header) expanded.push({ text: header });
      const bullets = rest
        .split(/\s+[-•]\s+/)
        .map((b) => b.trim())
        .filter(Boolean);
      for (const b of bullets) {
        expanded.push({ text: b, forcedBullet: true });
      }
      continue;
    }

    const trailingNoteMatch = /^(.+?[.!?])\s+(\*[^*]+\*.*)$/.exec(seg);
    if (trailingNoteMatch) {
      expanded.push({ text: trailingNoteMatch[1].trim() });
      expanded.push({ text: trailingNoteMatch[2].trim() });
      continue;
    }

    expanded.push({ text: seg });
  }

  return expanded;
}

export function parseItineraryDescription(raw: string): ParsedItineraryLine[] {
  if (!raw || typeof raw !== 'string') return [];
  const rawLines = raw.replace(/\r\n/g, '\n').split('\n');
  const parsed: ParsedItineraryLine[] = [];

  for (const rawLine of rawLines) {
    const segments = splitFlattenedLine(rawLine);
    for (const seg of segments) {
      if (seg.forcedBullet) {
        parsed.push({ kind: 'bullet', text: seg.text });
        continue;
      }

      const timeMatch = LEADING_TIME_LINE_RE.exec(seg.text);
      if (timeMatch) {
        parsed.push({
          kind: 'time',
          timeLabel: timeMatch[1].replace(/\s+/g, ' ').trim(),
          text: timeMatch[2].trim()
        });
        continue;
      }

      const bulletMatch = /^[-•*]\s+(.+)$/.exec(seg.text);
      if (bulletMatch) {
        parsed.push({ kind: 'bullet', text: bulletMatch[1].trim() });
        continue;
      }

      parsed.push({ kind: 'text', text: seg.text });
    }
  }

  return parsed;
}

function renderFormattedText(text: string): React.ReactNode {
  const tokenRe = /(https?:\/\/[^\s)]+|\*[^*\n]+\*)/g;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let key = 0;

  for (const match of text.matchAll(tokenRe)) {
    const idx = match.index ?? 0;
    const token = match[0];
    if (idx > lastIdx) {
      parts.push(text.slice(lastIdx, idx));
    }

    if (token.startsWith('http://') || token.startsWith('https://')) {
      parts.push(
        <a
          key={key++}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-600 hover:underline break-all font-medium"
        >
          {token}
        </a>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      parts.push(
        <span key={key++} className="italic font-medium text-slate-800">
          {token.slice(1, -1)}
        </span>
      );
    } else {
      parts.push(token);
    }

    lastIdx = idx + token.length;
  }

  if (lastIdx < text.length) {
    parts.push(text.slice(lastIdx));
  }

  return parts.length > 0 ? parts : text;
}

export const ItineraryDayCard: React.FC<{ day: TripItineraryDay }> = ({ day }) => {
  const lines = parseItineraryDescription(day.description);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="px-2.5 py-0.5 rounded-md bg-[#0F162A] text-white text-[11px] font-bold shrink-0">
          Day {day.day}
        </span>
        {day.title && (
          <span className="text-xs sm:text-sm font-bold text-[#0F162A]">{day.title}</span>
        )}
      </div>

      {lines.length > 0 && (
        <div className="space-y-2 text-xs sm:text-[13px] leading-relaxed">
          {lines.map((line, idx) => {
            if (line.kind === 'time') {
              return (
                <div key={idx} className="flex flex-col sm:flex-row sm:items-start gap-1.5 sm:gap-3">
                  <span className="font-semibold text-[#0F162A] bg-white border border-slate-200/90 px-2.5 py-0.5 rounded-md shrink-0 self-start text-[11px] sm:text-xs">
                    {line.timeLabel}
                  </span>
                  <span className="text-slate-700">{renderFormattedText(line.text)}</span>
                </div>
              );
            }

            if (line.kind === 'bullet') {
              return (
                <div key={idx} className="pl-3 sm:pl-5 flex items-start gap-2 text-slate-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0" />
                  <span>{renderFormattedText(line.text)}</span>
                </div>
              );
            }

            return (
              <p key={idx} className="text-slate-700">
                {renderFormattedText(line.text)}
              </p>
            );
          })}
        </div>
      )}
    </div>
  );
};
