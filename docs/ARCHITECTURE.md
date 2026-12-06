# Architecture

The root release is vanilla HTML/CSS/JavaScript with procedural Canvas spatial visualizations, browser storage and progressive enhancements. It has no mandatory external runtime dependencies.

## Source boundaries

The manifest preserves original script/style order and attributes. Performance initializes before paint; application contains the historical feature layers in one closure; startup controls the initial loading screen. CSS is split at the original style-block boundaries, not arbitrarily refactored. Avoid turning the main script into ES modules without a migration plan.

## Feature areas

Personal and Business modes, Finance/Vault, Mindmap, Skills and Statistics; task/calendar/tracker widgets, archive, business CRM, local profiles and team/chat prototypes. Shared window layer and dock are controlled by application state. Business records are scoped by workspace; summaries may display separate company totals. This is UI-level isolation, not a security boundary.

## Integration boundary

The frontend calls `/api/agent` and `/api/finance` for optional connected AI. The archived V.11 server is not a drop-in production backend; it has historical workspace enums and separate collaboration UI. Future integration should replace local identity with authenticated sessions, enforce membership on every record request, and keep personal and business financial data separate.
