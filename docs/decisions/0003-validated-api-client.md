# 0003 — Zod-validated fetch client instead of a generated SDK

- Status: accepted (revisit when the backend publishes an OpenAPI spec — backend #16)
- Date: 2026-10-10

## Context

The backend has no OpenAPI spec, and its responses are loose (fields may be null, missing or "").
A crash or a blank screen from an unexpected shape is worse than a clear error.

## Decision

- A small `fetch`-based client (`src/api/http.ts`) instead of axios: timeouts, GET retries with
  exponential backoff + jitter, bearer token from secure storage, error normalisation into `ApiError`.
- Every response is validated with a Zod 4 schema. Nullable lists become `[]`, so screens don't need
  null checks.
- Schemas are tested against trimmed copies of real production responses (`src/api/__fixtures__`).
- Query strings are built by hand because React Native's `URL` polyfill doesn't fully implement
  `searchParams`.
- Retries happen in the HTTP client only; TanStack Query does not retry `ApiError`s again.

## Consequences

- A backend shape change shows up as a `validation` error with the Zod issues, not a crash.
- When an OpenAPI spec exists, schemas can be generated from it and these hand-written ones retired.
