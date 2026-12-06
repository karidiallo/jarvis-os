# Local data and migration

The primary state is stored in `localStorage` under `jarvis-v04` (historical name retained). Other keys store performance, clock format, shape, profile, dock and skill-view preferences. Do not rename keys without migration. No live browser data or databases are included in this repository. The frontend contains sample seed records.

Export data using the app's backup interface before updates. Moving to a different file URL or web origin may expose a new storage area. Restore only trusted backup files. LocalStorage is not encrypted or secure multi-user storage.

Future backend entities: users, personal workspaces, companies, memberships, invitations, tasks, leads, events, sessions, transactions, messages, profiles, and per-user UI preferences. Preserve stable workspace IDs independently of display names.
