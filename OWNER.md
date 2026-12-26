# Ignite AI owner console

## Local enrollment

1. Install packages with npm ci and npm ci --prefix backend. Use Node 24 or newer. The backend reads backend/.env. Supply a strong JWT_SECRET and a DEV_MONGO_URI that has write access to ignite_admin_dev. Outside production the database name is forced to ignite_admin_dev. If DEV_MONGO_URI is omitted the cluster comes from MONGO_URI. Use a dedicated development cluster or restricted DB credentials. Never use NODE_ENV=production for development.
2. Restart npm start and npm run dev. Register your own local account at http://localhost:5173/signup and choose a unique password. Keep credentials private. Confirm you can log in first. Never claim an unknown pre-existing account by email.
3. From the project root run node backend/setup-owner.js in a private terminal. Enter your registered local email. Save the displayed setup key securely, enroll in an authenticator (time based), and enter its six digits. The script appends OWNER_USER_ID and OWNER_TOTP_SECRET to the ignored backend/.env and refuses to replace an existing configuration. Protect this file and clear terminal history/scrollback. The account password stays hashed in MongoDB.
4. Restart the backend. Visit /admin or log in again. Verify password and a fresh code. The console locks after 15 minutes. /workspace opens your ordinary tools. Missing owner settings grant nobody access. Use Lock before leaving the device.
5. For platform traffic connect your own Google account under Workspace / Analytics and select the pinned Ignite AI property. PLATFORM_GA4_PROPERTY defaults to properties/571693980. Changing the owner workspace to another property makes platform reports unavailable. OAuth client, token key and API permissions are required. Website collection requires consent on the deployed origin. Verify GA4 Realtime after deployment.
6. Optional GROQ_INPUT_USD_PER_MILLION and GROQ_OUTPUT_USD_PER_MILLION configure estimates for the shared Groq helper. Leave blank values unset. Billing stays disabled. AI insights are opt-in and send aggregate counts only.

## Scope

UTC activity counts reflect recorded API actions, not all clicks or unique visitors. Five-minute activity is not online presence. Activity writes are best effort and expire after 400 days. Publish a privacy notice before release. Suspension blocks login and protected APIs while suspended. Old tokens may work again after reactivation. Owner actions need a valid short-lived proof. Configure ingress rate limiting for production and confirm trusted proxy settings. No production settings or databases are provisioned by this branch. Configure a separate production owner ID and authenticator secret in the hosting secret manager after verifying the account. Never reuse local credentials.

## Reproduce isolated tests in PowerShell

Run from the root. The temporary test packages are outside the application. MongoDB downloads a test binary on first run. The tests start an isolated local database. Google and AI services are stubbed. The UI test uses jsdom.

    npm.cmd install --prefix "$env:TEMP\ignite-admin-qa-27efc8b" mongodb-memory-server-core@12.1.0 esbuild@0.28.2 jsdom@31.3.0 --ignore-scripts
    $env:NODE_PATH="$env:TEMP\ignite-admin-qa-27efc8b\node_modules"
    npm.cmd run lint
    npm.cmd run build
    node --test backend/platform.test.js src/services/pageSpeed.test.js backend/admin.integration.js owner.ui.cjs

