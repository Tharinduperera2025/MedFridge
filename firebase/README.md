# Firebase database structure

Reference for `database-structure.json`. Project: `medfridge-ad6f7` (Realtime Database).

## Sections
| Path | What it holds |
|------|---------------|
| `schemaVersion` | Version number of this layout |
| `users/<UID>` | One entry per login account: `role` (admin or device), `displayName`, `active`, `createdAt` |
| `devices/fridge01` | Name, timezone, status, last seen, current values (door, mains power), sensor settings |
| `sensorHistory/fridge01/<date>/<time>` | Temperature and humidity readings, one record per reading |
| `doorEvents/fridge01/<date>/<time>` | Door `open` or `closed` events |
| `powerEvents/fridge01/<date>/<time>` | Mains power `true` (on) or `false` (lost) events |
| `storageProfiles` | Storage limits: temperature and humidity ranges, warning margins, risk levels |
| `analysis/fridge01` | Current status, `excursions`, and `hourly` and `daily` summaries |
| `reports/fridge01` | Generated reports |
| `alerts/fridge01` | Alert message texts and alert history |

## Rules for the data
- Keys can't be empty or contain `. $ # [ ] /`. Use the UID as the key under `users`, not the email.
- Times are UTC milliseconds. Date keys are the fridge's local date.
- Door values are lower case: `open`, `closed`, `unknown`.
- Records marked `"sample": true` are examples so the branch shows in Firebase. Delete them once real data arrives.
- Firebase doesn't keep empty objects, so a branch appears only after data is written.

## Before importing
Replace `PASTE_ADMIN_UID_HERE` and `PASTE_GHOST_UID_HERE` in `users` with the real UIDs from Authentication > Users. Keep the Git copy with the placeholders.

## Passwords
Passwords are never stored here. Firebase Authentication keeps them.
