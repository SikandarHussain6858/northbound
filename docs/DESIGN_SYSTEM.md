# Design System

## 1. Design Direction
- **Style:** Editorial Alpine Luxury (Public Site) + Clean Operational Utility (Admin Panel)
- **Mood:** Confident, crisp, mountain-inspired navy and glacier white on the public website; high-clarity slate surfaces with semantic status pills in Admin.
- **Design Principles:**
  - Let the animated Karakoram mountain hero and expedition photography carry visual drama; keep forms and tables quiet and legible.
  - Use semantic color strictly for status (Pending = Amber, Confirmed/Paid = Emerald, Cancelled/Error = Rose).
  - Respect `prefers-reduced-motion` across all public animations.

---

## 2. Brand
- **Brand Name:** Northbound by HBR
- **Logo:** `src/components/BrandLogo.tsx` — uses `/assets/northbound-logo.png` (`variant="dark"`) on light surfaces and `/assets/northbound-logo-white.png` (`variant="light"`) on dark navy surfaces (`#0F162A`), paired with the `by HBR` tagline.
- **Brand Voice:** Warm, knowledgeable, direct expedition guide — plain active verbs ("Reserve Seat", "Confirm Reservation", "Export Manifest"), PKR currency formatting (`PKR 89,000`).

---

## 3. Color Palette
- **Primary (Northbound Navy):** `#0F162A`
- **Primary Hover (Slate Dark):** `#1E293B`
- **Background (Public):** `#FFFFFF`
- **Background (Admin):** `#F8FAFC` (`bg-slate-50`)
- **Surface (Cards / Modals):** `#FFFFFF`
- **Text (Primary):** `#0F162A` / `#0F172A` (`text-slate-900`)
- **Muted Text:** `#475569` (`text-slate-600`) / `#64748B` (`text-slate-500`)
- **Border:** `#E2E8F0` (`border-slate-200`) / `#F1F5F9` (`border-slate-100`)
- **Success (Confirmed / Paid):** `#047857` (`emerald-700`) on `#ECFDF5` (`emerald-50`)
- **Warning (Pending / Due):** `#B45309` (`amber-700`) on `#FFFBEB` (`amber-50`)
- **Error (Cancelled / Danger):** `#BE123C` (`rose-700`) on `#FFF1F2` (`rose-50`)

---

## 4. Typography
- **Heading / Display Font:** `Volkhov` (`font-volkhov`, bold `700`) — used for hero headlines, section titles, KPI numbers, and PKR prices.
- **Body / UI Font:** `Poppins` (`font-poppins`, `400 / 500 / 600 / 700`) — used for navigation, forms, tables, and body copy.
- **Secondary CTA Font:** `Open Sans` (`font-opensans`, `600`) — used on subscribe buttons.
- **Monospace:** System mono (`font-mono`) — used for booking references (`NB-2026-8812`), dates, and CNICs.
- **Scale:**
  - Hero H1: `44px` mobile → `88px` desktop (`leading-[1.02]`, `tracking-[-0.03em]`)
  - Section H2: `30px`–`50px` (`font-volkhov font-bold`)
  - Admin View H2: `24px` (`text-2xl font-volkhov font-bold`)
  - Body: `14px`–`16px` (`leading-relaxed`)
  - Table / Form Small: `12px` (`text-xs`)

---

## 5. Spacing
- **Base Unit:** `4px` (Tailwind default scale)
- **Container Max Width:** `1240px` (Public), `1280px` / `max-w-7xl` (Admin)
- **Section Padding:** `py-16 lg:py-24 px-6 sm:px-8` (Public); `p-4 sm:p-6 lg:p-8` (Admin)

---

## 6. Border Radius
- **Small (Inputs / Badges / Action Buttons):** `8px`–`12px` (`rounded-lg`, `rounded-xl`)
- **Medium (Admin Cards / Tables):** `16px` (`rounded-2xl`)
- **Large (Modals / Public Trip Cards):** `24px` (`rounded-3xl`, `rounded-[24px]`)
- **Pill (Status Badges / Hero CTAs):** `9999px` (`rounded-full`)

---

## 7. Shadows
- **Subtle Surface:** `shadow-xs` / `shadow-sm` with `border border-slate-200/80`
- **Floating Cards / Buttons:** `shadow-[0px_20px_40px_rgba(15,22,42,0.04)]` → `hover:shadow-2xl`
- **Modals:** `shadow-2xl` over `bg-black/60 backdrop-blur-sm`

---

## 8. Buttons
- **Primary Button:** `bg-[#0F162A] hover:bg-[#1E293B] text-white font-semibold rounded-xl` (or `rounded-full` in Hero).
- **Confirm / Positive Button:** `bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-xl`.
- **Secondary Button:** `bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-xl`.
- **Danger Button:** `bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100` (soft) or `bg-rose-600 hover:bg-rose-700 text-white` (destructive confirmation).
- **Disabled / Loading:** `disabled:opacity-60 disabled:cursor-not-allowed` with inline spinner (`animate-spin`) during async API calls.

---

## 9. Inputs
- **Default:** `rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs sm:text-sm bg-white`.
- **Focus:** `focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40` (Public) or `focus:ring-slate-900/30` (Admin).
- **Error:** Rose banner (`bg-rose-50 border-rose-200 text-rose-700`) with `AlertCircle` icon above the form.
- **Disabled:** `disabled:bg-slate-100 disabled:text-slate-500`.

---

## 10. Cards
- **Admin Metric / Filter Cards:** `bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 shadow-xs`.
- **Public Trip Cards:** `bg-white rounded-[24px] overflow-hidden border border-slate-100`, 250–280px cover image with gradient overlay, spots-left pill, and price footer.

---

## 11. Navigation
- **Public Header (`Navbar.tsx`):** Fixed top bar; transparent with white ink over the Hero mountain scene, transitioning to `bg-white/90 backdrop-blur-md` with dark navy ink after scrolling `> 40px`.
- **Admin Sidebar (`AdminSidebar.tsx`):** Fixed `256px` (`w-64`) dark navy (`#0F162A`) drawer on desktop, slide-over mobile drawer on `< lg`. Only displays modules active in the current phase.
- **Admin Header (`AdminHeader.tsx`):** Sticky white bar with mobile menu trigger, breadcrumb, page title, live status badge, date, and quick logout.

---

## 12. States
- **Loading:** Pulsing skeleton placeholders (`animate-pulse`) on grids/tables and inline spinners on submit buttons.
- **Empty:** Centered icon + clear heading + actionable hint (e.g., reset filters or wait for bookings).
- **Error:** Dismissible rose alert with Retry button for network/API errors.
- **Success:** Dark navy toast banner with emerald `CheckCircle2` icon (Admin) or full confirmation summary card with `NB-YYYY-XXXX` reference (Public Modal).

---

## 13. Icons
- **Icon Library:** `lucide-react`
- **Default Size:** `w-3.5 h-3.5` (inline/table actions), `w-4 h-4` (buttons/nav), `w-5 h-5` (headers/modals).
- **Icon Style:** Clean outline stroke icons.

---

## 14. Responsive Design
- **Mobile (`< 640px`):** Single-column grids, horizontally scrollable data tables (`overflow-x-auto`), mobile drawer navigation.
- **Tablet (`640px`–`1023px`):** 2-column grids for trip cards and metric cards.
- **Desktop (`>= 1024px`):** Persistent Admin sidebar (`lg:pl-64`), 2–3 column public grids, full-height interactive Hero.

---

## 15. Accessibility
- Use semantic HTML (`<header>`, `<main>`, `<nav>`, `<section>`, `<table>`, `<button>`).
- Maintain WCAG AA contrast on dark navy and light slate surfaces.
- Preserve visible focus rings (`focus-visible:outline`, `focus:ring-2`) and `aria-label` attributes on icon-only buttons.
- Pair status colors with explicit text labels (`Pending`, `Confirmed`, `Cancelled`, `Sold Out`).
- Respect `@media (prefers-reduced-motion: reduce)` in `src/index.css`.
