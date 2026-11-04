# Phase 01: Landing Page — Technical Research

**Phase:** 01 (Landing Page)  
**Status:** Complete  
**Date:** 2026-11-05  
**Domain:** Frontend / UI Engineering (Marketplace Landing Page)

---

## 1. Executive Summary & Stack Recommendation

Phase 1 establishes the client-side foundations and interactive landing page for **Hostel Walah**. The goal is a lightning-fast, conversion-optimized, responsive web application that matches the approved design system in [`01-UI-SPEC.md`](file:///D:/projects/ui%20design/.planning/phases/01-landing-page/01-UI-SPEC.md).

### Recommended Architecture:
- **Framework:** Next.js 14+ (App Router) or Vite + React 18 + TypeScript.
- **Styling:** Tailwind CSS with design tokens mapped from `01-UI-SPEC.md`:
  - Dominant Background: `#F8F9FA`
  - Slate Dark & Text: `#1E293B`, `#475569`, `#94A3B8`
  - Primary Accent: `#FD7444` (Coral Orange strictly reserved for conversion actions)
  - Success / Verified: `#10B981` (Emerald)
  - Warning / Ratings: `#F59E0B` (Amber)
- **Icons:** `lucide-react` (feather-light, accessible, standard across shadcn).
- **Utility Libraries:** `clsx`, `tailwind-merge` for class combination, `date-fns` for date formatting.

---

## 2. Component Decomposition & Wireframe Architecture

```
LandingPage
├── Header (Sticky, frosted glass, responsive drawer, "List Your Hostel" trigger)
├── HeroSection
│   ├── Headline & Tagline ("Find Your Ideal Hostel Stay")
│   └── HeroSearchWidget
│       ├── LocationInput (City autocomplete with mock dataset)
│       ├── DateRangePicker (Check-in & Check-out popover)
│       ├── GuestsCounter (Beds & room type counter popover)
│       └── SearchButton ("Search Hostels" - #FD7444)
├── CategoryFilterBar (Chips: All, Student Hostels, Backpacker Hubs, Female-Only, etc.)
├── FeaturedHostelsSection
│   ├── SectionHeader ("Featured Stays across India")
│   └── HostelsGrid (Responsive 1/2/3 column layout)
│       └── HostelCard (Image, Verified Badge, Rating, Location, Amenities, Price, "Book Bed")
├── ValuePillarsSection ("Why Hostel Walah?" 4 trust pillars)
├── TestimonialsSection (Verified student & backpacker reviews)
├── HostCtaBanner ("Own a hostel? List on Hostel Walah and fill beds faster")
└── Footer (City directory, legal, social links, support)
```

---

## 3. Mock Data Contract

To decouple Phase 1 UI engineering from backend database setup, mock datasets with TypeScript interfaces will be defined in `src/data/mockHostels.ts`:

```typescript
export interface Hostel {
  id: string;
  name: string;
  slug: string;
  city: string;
  area: string;
  distanceToCampus: string;
  rating: number;
  reviewCount: number;
  startingPrice: number; // in INR (e.g. 6500)
  priceUnit: 'month' | 'night';
  images: string[];
  badges: ('verified' | 'top_rated' | 'female_only' | 'student_popular')[];
  category: 'student' | 'backpacker' | 'female_only' | 'private' | 'coworking';
  amenities: ('wifi' | 'ac' | 'laundry' | 'mess' | 'power_backup' | 'gym' | 'cctv')[];
  featured: boolean;
}
```

---

## 4. Interaction States & Edge Cases

| Component | Normal State | Empty / Loading / Error State |
|-----------|--------------|------------------------------|
| **Search Widget** | Autocomplete shows matching cities | Shows "No destinations found" if query has no match |
| **Category Filter** | Highlights active filter pill | Resets to "All" if user clears filters |
| **Hostel Grid** | 6-9 featured hostel cards rendered | Empty state: "No hostels match your search" with "Reset Filters" action |
| **Card Bookmark** | Outlined heart icon | Filled heart with toast: "Saved to your favorites" |
| **Search Action** | Updates displayed listings | Smooth scroll down to results section or query param update |

---

## 5. Security & Risk Analysis

- **XSS in Search Input:** Ensure all search query reflections in text/URL are sanitized and escaped by React.
- **Image Fallbacks:** Third-party Unsplash/hosted images must specify error fallback placeholders (`onError`) to avoid broken visual cards.
- **Touch Target Accessibility:** All buttons and filter pills must maintain >= 44px minimum tap area on mobile viewports.

---

## 6. Validation Architecture

To satisfy Nyquist validation standards:
1. **Build & Typecheck:** `npm run build` / `npx tsc --noEmit` must pass with 0 errors.
2. **Lint & Formatting:** ESLint passes with no unused variables or unescaped entities.
3. **Interactive Smoke Tests:**
   - Search location filter updates displayed card list.
   - Category filter pills filter by category (`student`, `female_only`, etc.).
   - Responsive breakpoints (375px mobile, 768px tablet, 1280px desktop) render without horizontal overflow.
   - Keyboard Tab navigation reaches all search fields, buttons, and card links with visible focus rings.
