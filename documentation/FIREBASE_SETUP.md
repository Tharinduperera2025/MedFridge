# Firebase Setup

The repository includes Firebase configuration for the MedFridge project. This guide gives the basic setup direction. Check the Firebase Console and the current project files before deploying changes.

## Firebase services in the repository

The current configuration refers to:

- Firebase Realtime Database for project data.
- Firebase Hosting with `dist` as the public deployment folder.
- The Firebase JavaScript package in the frontend dependencies.

## Project configuration files

- `.firebaserc` stores the Firebase project alias.
- `firebase.json` contains Hosting and Realtime Database configuration.
- `firebase/README.md` describes the current database paths.
- `firebase/database.rules.json` is referenced by the Firebase configuration. Check whether this file exists in your current branch before deployment.

## Local setup

1. Install Node.js and npm.
2. Clone the repository and open its root folder in a terminal.
3. Install the project dependencies:

   ```bash
   npm install
   ```

4. Install or run the Firebase CLI if it is not already available:

   ```bash
   npx firebase-tools --version
   ```

5. Sign in to the Firebase account that has access to the project:

   ```bash
   npx firebase-tools login
   ```

6. Check the selected Firebase project:

   ```bash
   npx firebase-tools projects:list
   ```

7. Start the frontend development server:

   ```bash
   npm run dev
   ```

## Build the frontend

Run:

```bash
npm run build
```

Vite creates the production build in `dist`, which matches the Hosting public directory in `firebase.json`.

## Deploying

Only deploy after checking the Firebase project, database rules, and build output. To deploy Hosting:

```bash
npx firebase-tools deploy --only hosting
```

To deploy the Realtime Database rules, first confirm the configured rules file exists and has been reviewed. Then run:

```bash
npx firebase-tools deploy --only database
```

## Database structure

The existing `firebase/README.md` documents paths for users, devices, sensor history, door events, power events, storage profiles, analysis, reports, and alerts. Read it before changing the database structure.

## Security

- Never commit passwords, private keys, service account files, or private tokens.
- Do not make the Realtime Database publicly writable for convenience.
- Review database rules before deployment.
- Use Firebase Authentication and suitable database rules for any private user data.
- Keep local secrets outside Git and follow the project's environment configuration.

The exact authentication flow and production security rules must be confirmed from the current implementation before the system is used with real medicine storage data.
