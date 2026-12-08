# Product

<!-- impeccable:product-schema 1 -->

## Platform

android

## Users

Anyone, of any age or situation (PRD 1.4): from someone who saves a few photos now and then to someone who documents every day. They open the app on their phone, often right after a moment happened, sometimes in the evening to look back.

## Product Purpose

Ara-Potona ("être à l'heure dans sa vie") is a personal life journal: keep the moments that matter, notice small daily joys, find memories again, and organise the days ahead. Success: saving a memory takes seconds, and coming back to old ones feels good.

## Positioning

A private, offline companion rather than a productivity tool or a social feed. Memories, places, tasks and daily retrospectives live in one place, on the device, owned by the user.

## Operating Context

Android phone, Ionic React + Capacitor, SQLite on device. Used one-handed, in quick capture moments and slower evening review. Internet is never required for core features.

## Capabilities and Constraints

- Local-first, offline-first, privacy-first: no automatic upload of memories (BR-001, BR-015, BR-016).
- A memory needs only a category and a date/time; everything else is optional and never blocks saving (BR-004).
- System categories cannot be deleted; custom ones can, with their memories reassigned (BR-002, BR-003).
- Photos stay in private app storage with thumbnails; EXIF is never the source of truth for date or place.
- Permissions are asked only at the moment a feature needs them.
- French is the first language; the architecture allows more later.
- Roadmap in six phases (ROADMAP.md). Voice notes (record, pause, play) ship with memories; AI transcription comes in the last phase, and its place is already reserved in the data model and the UI.

## Brand Commitments

- Name: Ara-Potona. Tagline: « Être à l'heure dans sa vie. »
- Indicative palette from the PRD: Soleil, Corail, Rose, Nature, Ciel, Lavande. The PRD calls it an initial direction, not a fixed charter. Confirmed (2026-12-07): these colours belong to memory categories, while the interface chrome stays calm.
- Categories are shown with line icons plus their colour, not emoji (confirmed 2026-12-07).
- Voice: warm, tutoiement, never guilt-inducing (« Non culpabilisant »).

## Evidence on Hand

PRD.md and ROADMAP.md. No real user content, testimonials or brand assets yet.

## Product Principles

1. Capture is fast: prefilled date and time, optional fields never block.
2. The user's content carries the colour and emotion; the interface steps back.
3. No guilt: empty states invite, never scold.
4. Data belongs to the user and stays on the device.

## Accessibility & Inclusion

All ages: readable type sizes, 44px touch targets, sufficient contrast in light and dark themes, reduced motion respected.
