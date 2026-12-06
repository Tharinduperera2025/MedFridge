# MedFridge – Firebase Setup (Completed So Far)

This folder contains the Firebase configuration work completed so far by User 3.

## Completed in Firebase Console

- Firebase project created: `MedFridge`
- Realtime Database created
- Email/Password Authentication enabled
- Web app registered: `MedFridge-Web`
- SDK setup method selected: npm
- Realtime Database access is currently locked

## Included file

- `database.rules.json` – current deny-all rules. Reads and writes remain blocked until the team agrees on the required access permissions and the rules are updated.

## Important

These rules are intentionally restrictive:

- `.read: false`
- `.write: false`

Do not replace them with public read/write rules or allow every authenticated user unrestricted access.

## Not completed yet

- Firebase Web SDK configuration added to the VS Code application
- Firebase initialization code
- Firebase CLI initialization (`firebase.json` and `.firebaserc`)
- Final database structure and access rules
- ESP32-C3 / web application data integration

The Firebase Web SDK configuration values have not yet been added here. Once the web app is connected, add the required frontend configuration through the agreed project files. Never commit service-account private keys, Admin SDK credentials, passwords, or other private secrets.
