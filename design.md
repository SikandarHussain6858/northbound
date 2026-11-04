# City Hostel – Book your stay!

## Overview

**Product:** City Hostel – Book your stay!
**URL:** https://cityhostel.axiomthemes.com/?storefront=envato-elements
**Surface type:** marketing
**Audience:** Developers and technical decision-makers
**Brand character:** Conversion-focused marketing presence with a rich, diverse color palette and 3 typefaces.

> **Note:** Surface detection confidence is low. Verify the inferred audience and brand context before relying on this file.

### Design Principles

- Consistency over novelty — reuse existing patterns before inventing new ones.
- Token-driven — every visual decision references a token, not a magic number.
- Accessible by default — compliance is a baseline, not a feature.

## Colors

| Token | Value | Role |
|-------|-------|------|
| color-9 | `#F7F7F7` | Background |
| color-6 | `#CECDCB` | Surface |
| color-8 | `#EFECE8` | Surface |
| color-1 | `#444349` | Text Primary |
| color-2 | `#928F88` | Text Secondary |
| color-4 | `#A6A6A6` | Text Secondary |
| color-3 | `#FD7444` | Accent |
| color-7 | `#FFDB74` | Accent |
| color-5 | `#8ABB6A` | Text Light |
| color-10 | `#FFFFFF` | Text Light |

## Typography

**Font stack:** Sansita One, Oswald, Droid Serif

| Level | Size | Usage |
|-------|------|-------|
| text-xs | 12px | Captions, metadata |
| text-sm | 14px | Labels, secondary text |
| text-base | 16px | Body text (default) |
| text-lg | 18px | Subheadings, emphasis |
| text-xl | 20px | Section headings |
| text-2xl | 26px | Section headings |
| text-3xl | 35px | Section headings |
| text-4xl | 70px | Section headings |
| text-9 | 80px | General use |

**Weight scale:** 400 · 700
**Line heights:** 95.9952px · 18px · 25.9px · 16.5px · 24.01px · 57.2px · 52.5px · 41.1251px · 43.75px · 23.8px · 184.1px · 21px · 18.9px · 28.896px · 20.4px · 42px

## Spacing

**Base unit:** 4px

`space-1: 0px` · `space-2: 1px` · `space-3: 3px` · `space-4: 4px` · `space-5: 6px` · `space-6: 7px` · `space-7: 8px` · `space-8: 10px` · `space-9: 11px` · `space-10: 12px` · `space-11: 13px` · `space-12: 14px` · `space-13: 15px` · `space-14: 17px` · `space-15: 18px` · `space-16: 19px` · `space-17: 20px` · `space-18: 26px` · `space-19: 28px` · `space-20: 29px` · `space-21: 30px` · `space-22: 43px` · `space-23: 55px` · `space-24: 62px` · `space-25: 71px` · `space-26: 78px` · `space-27: 81px` · `space-28: 160px` · `space-29: 161px` · `space-30: 175px`

## Shapes

**Border radius:** `radius-full: 50%` · `radius-md: 100%`

## Elevation

- **shadow-sm:** `rgba(0, 0, 0, 0.2) 0px 2px 10px 0px`

## Motion

- **duration-fast:** `all`
- **duration-fast:** `none`
- **duration-base:** `0.2s ease-out`
- **duration-base:** `color 0.3s`
- **duration-base:** `0.3s`
- **duration-slow:** `opacity 0.5s`
- **duration-slow:** `transform 0.6s`

## Components

- **Buttons:** 7 detected
- **Links:** 179 detected
- **Inputs:** 9 detected
- **Navigation:** 1 elements
- **Lists:** 12 detected
- **Forms:** 3 detected
- **Images:** 40 detected

## Do's and Don'ts

### Do

- Reference tokens by name, not raw values — agents and developers should use `color.text.primary`, not `#171717`.
- Define all interactive states: default, hover, focus-visible, active, disabled.
- Use the spacing scale for all padding, margin, and gap values.
- Write content in sentence case. Reserve ALL CAPS for acronyms only.
- Test every component at the smallest and largest breakpoint before shipping.

### Don't

- Do not introduce colors outside the extracted palette.
- Do not use arbitrary spacing values — stick to the scale.
- Do not mix border-radius values. Pin to the detected set (50%, 100%).
- Do not use full-uppercase text for body or paragraph content.
- Do not nest interactive elements (e.g. buttons inside links).
- Do not ship components without defining hover, focus-visible, and disabled states.

## Writing Tone

Concise, confident, implementation-focused. Avoid filler preambles.

## Authoring Workflow

When creating or updating a component guideline for this system, follow this sequence:

1. **State the intent** — one sentence on what the component does and why it exists.
2. **Map tokens** — list every color, spacing, typography, and radius token the component uses. No raw values.
3. **Define anatomy** — break the component into named parts (container, label, icon, etc.) with their token assignments.
4. **Specify states** — document every state: default, hover, focus-visible, active, disabled, loading, error, empty.
5. **Describe interactions** — keyboard, pointer, and touch behavior, including edge cases (long content, overflow, truncation).
6. **Add accessibility criteria** — write testable pass/fail checks (e.g. "focus ring must be visible at 3:1 contrast").
7. **List anti-patterns** — concrete examples of misuse with a brief explanation of why each is wrong.
8. **Close with a QA checklist** — a mechanical list of verifiable items (see Definition of Done below).

## Required Output Structure

Every component guideline produced from this system must contain these sections, in order:

1. Overview — purpose, when to use, when not to use.
2. Tokens and foundations — all referenced tokens from the tables above.
3. Anatomy and variants — named parts, variant matrix, responsive behavior.
4. States and interactions — full state table, keyboard/pointer/touch behavior.
5. Accessibility — ARIA attributes, contrast requirements, focus management, screen reader behavior.
6. Content guidelines — copy length, tone, capitalisation, placeholder text rules.
7. Anti-patterns — explicit examples of what not to build, with reasoning.

## Component Requirements

Every component built against this system must:

- Reference only tokens defined in the tables above — no hardcoded hex, px, or font values.
- Define all interactive states: default, hover, focus-visible, active, disabled, loading, error.
- Specify responsive behavior at the smallest and largest supported breakpoint.
- Handle edge cases: empty state, overflow / truncation, maximum content length.
- Include keyboard navigation (Tab, Enter, Escape, Arrow keys where applicable).
- Document ARIA roles, labels, and live-region behavior where relevant.
- Include known page component density: - **Buttons:** 7 detected
- **Links:** 179 detected
- **Inputs:** 9 detected
- **Navigation:** 1 elements
- **Lists:** 12 detected
- **Forms:** 3 detected
- **Images:** 40 detected

## Definition of Done

A component is not complete until every item below is checked:

- Renders correctly in its default state (smoke test).
- All states documented and visually verified (hover, focus, disabled, loading, error, empty).
- All visual values use design tokens — zero hardcoded values.
- Keyboard navigation works without a pointer.
- No critical accessibility violations (contrast, ARIA, focus order).
- Tested at smallest and largest breakpoint.
- Anti-patterns section lists at least one concrete misuse example.
- Documentation covers purpose, usage, props/API, and limitations.
