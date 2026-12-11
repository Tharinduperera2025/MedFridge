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

