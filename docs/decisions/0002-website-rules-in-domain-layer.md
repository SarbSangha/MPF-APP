# 0002 — Website-only business rules live in `src/api/domain/`

- Status: accepted
- Date: 2026-10-10

## Context

The website applies several rules in its own code rather than the API: hiding Ashiana projects,
merging city aliases, reading `projectPrice` as a crores string, mapping status IDs. The app needs the
same behaviour, and the backend may take over these rules later.

## Decision

Every such rule lives in one folder, `src/api/domain/`, with unit tests. Endpoints apply them right
after validation, so features never see raw API quirks. Each rule's file comment names the backend
item (docs/api-inventory.md, "Missing for the app") that would let us delete it.

The app displays data exactly as the API returns it. Suspicious values (e.g. ₹60 Cr for a 930 sq ft
flat) are reported to the client; they are not "corrected" in code.

## Consequences

- One place to update when the website changes a rule, and one place to delete when the backend
  takes it over.
- The hidden-builder filter is applied even to endpoints that already filter server-side, as a guard.
