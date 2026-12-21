import type {
  DiscountValueType,
  EarlyBirdDiscount,
  TripDiscounts
} from './trip';
import type { AppliedDiscountItem, BookingPricingBreakdown } from './booking';

/**
 * Returns the calendar date (YYYY-MM-DD) in Pakistan Standard Time (UTC+5).
 */
export function getPakistanDateString(date: Date = new Date()): string {
  const pktMs = date.getTime() + 5 * 60 * 60 * 1000;
  return new Date(pktMs).toISOString().slice(0, 10);
}

/**
 * Checks whether an Early Bird discount is enabled and still valid as of `referenceDate` (PKT).
 */
export function isEarlyBirdActive(
  earlyBird?: EarlyBirdDiscount,
  referenceDate: Date = new Date()
): boolean {
  if (!earlyBird || earlyBird.enabled !== true) return false;
  if (!Number.isFinite(earlyBird.value) || earlyBird.value <= 0) return false;
  const cutoff = earlyBird.validUntil?.trim();
  if (!cutoff) return true;
  return getPakistanDateString(referenceDate) <= cutoff;
}

/**
 * Computes per-person savings in PKR, clamped to `[0, basePricePerPerson]`.
 */
export function computePerPersonSavings(
  basePricePerPerson: number,
  type: DiscountValueType,
  value: number
): number {
  if (basePricePerPerson <= 0 || !Number.isFinite(value) || value <= 0) {
    return 0;
  }
  if (type === 'percentage') {
    const pct = Math.min(100, value);
    return Math.min(basePricePerPerson, Math.round((basePricePerPerson * pct) / 100));
  }
  return Math.min(basePricePerPerson, Math.round(value));
}

/**
 * Server-authoritative and UI-shared pricing calculator for Early Bird and Group discounts.
 */
export function calculateTripPricing(
  pricePerPerson: number,
  participants: number,
  discounts?: TripDiscounts,
  referenceDate: Date = new Date()
): BookingPricingBreakdown {
  const base = Math.max(0, Math.round(Number(pricePerPerson) || 0));
  const count = Math.max(1, Math.floor(Number(participants) || 1));
  const subtotal = base * count;

  let earlyBirdItem: AppliedDiscountItem | null = null;
  if (discounts?.earlyBird && isEarlyBirdActive(discounts.earlyBird, referenceDate)) {
    const eb = discounts.earlyBird;
    const savingsPerPerson = computePerPersonSavings(base, eb.type, eb.value);
    if (savingsPerPerson > 0) {
      earlyBirdItem = {
        kind: 'early_bird',
        label: eb.label?.trim() || 'Early Bird Discount',
        type: eb.type,
        value: eb.value,
        savingsPerPerson,
        totalSavings: savingsPerPerson * count
      };
    }
  }

  let groupItem: AppliedDiscountItem | null = null;
  if (discounts?.group?.enabled === true && discounts.group.value > 0) {
    const gd = discounts.group;
    const minReq = Math.max(2, Math.floor(gd.minParticipants || 2));
    if (count >= minReq) {
      const savingsPerPerson = computePerPersonSavings(base, gd.type, gd.value);
      if (savingsPerPerson > 0) {
        groupItem = {
          kind: 'group',
          label: gd.label?.trim() || `Group Discount (${minReq}+)`,
          type: gd.type,
          value: gd.value,
          savingsPerPerson,
          totalSavings: savingsPerPerson * count
        };
      }
    }
  }

  const stackingMode = discounts?.stackingMode === 'stack' ? 'stack' : 'best';
  let appliedDiscounts: AppliedDiscountItem[] = [];
  let totalDiscount = 0;

  if (earlyBirdItem && groupItem) {
    if (stackingMode === 'stack') {
      appliedDiscounts = [earlyBirdItem, groupItem];
      totalDiscount = Math.min(subtotal, earlyBirdItem.totalSavings + groupItem.totalSavings);
    } else {
      const chosen =
        groupItem.totalSavings > earlyBirdItem.totalSavings ? groupItem : earlyBirdItem;
      appliedDiscounts = [chosen];
      totalDiscount = Math.min(subtotal, chosen.totalSavings);
    }
  } else if (earlyBirdItem) {
    appliedDiscounts = [earlyBirdItem];
    totalDiscount = Math.min(subtotal, earlyBirdItem.totalSavings);
  } else if (groupItem) {
    appliedDiscounts = [groupItem];
    totalDiscount = Math.min(subtotal, groupItem.totalSavings);
  }

  const finalTotal = Math.max(0, subtotal - totalDiscount);
  const finalPricePerPerson = Math.round(finalTotal / count);

  return {
    basePricePerPerson: base,
    participants: count,
    subtotal,
    appliedDiscounts,
    totalDiscount,
    finalPricePerPerson,
    finalTotal
  };
}

export function formatDiscountValue(type: DiscountValueType, value: number): string {
  if (type === 'percentage') {
    return `${Number(value) || 0}% off`;
  }
  return `PKR ${Math.round(Number(value) || 0).toLocaleString('en-US')} off`;
}

export function formatDateLabel(isoYmd?: string): string {
  if (!isoYmd) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoYmd.trim());
  if (!match) return isoYmd;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(dt.getTime())) return isoYmd;
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC'
  });
}
