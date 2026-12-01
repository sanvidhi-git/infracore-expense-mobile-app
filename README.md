# Infracore Site (Android app)

Android app for Infracore Pvt Ltd site employees and supervisors. It posts **daily site work updates** and **expense claims with receipt photos** straight into ERPNext (https://crystal.sanvidhierp.in). Users log in with their own ERPNext username and password.

It needs the Frappe backend app **infracore_mobile** ([infra-core-expense-frappe-app](https://github.com/sanvidhi-git/infra-core-expense-frappe-app)) installed on the ERPNext site.

## What it does

| Screen | Who | What |
| --- | --- | --- |
| Home | everyone | Today's updates, quick buttons, claims awaiting approval, unsent entries |
| Work update | everyone | Date, shift, project / work order, site or chainage, machine, activity (pilot, reaming, pullback…), quantity in metres, pipe size, soil, hour meter start/end, diesel, manpower, work done, hindrances, up to 6 photos, GPS |
| Work list | everyone; managers and Projects Users can switch to "All sites" | Own updates or everyone's |
| Expense claim | users linked to an Employee | Several lines (date, type, amount, details, up to 3 receipt photos each), optional project and machine |
| Approvals | the claim's Expense Approver | Edit sanctioned amounts, approve or reject (submits the claim in ERPNext) |
| Profile | everyone | Employee details, versions, log out |

**Works without network.** Every entry is saved on the phone first (photos are resized to 1600 px JPEG) and sent from an outbox. Sending retries automatically when the network comes back or the app is reopened. Each entry carries a unique id, so a retry never creates a duplicate in ERPNext. Entries that ERPNext rejects (for example a closed project) stay in the outbox with the reason, and can be retried or deleted.

## Tech stack

- Expo SDK 55 / React Native 0.83, TypeScript, Expo Router
- Login: Frappe session cookie from `/api/method/login`. The username and password are kept in Android's encrypted secure store only to renew an expired session silently. Logging out removes them.
- All server calls go to whitelisted methods in `infracore_mobile.api.*` (no direct doctype REST access needed, so site staff only need the **Employee** role).

## Getting the APK

GitHub Actions builds the APK on every push to `main` (workflow **Android APK**). Download it from the run's **Artifacts**. Pushing a tag such as `v1.0.0` also publishes the APK as a GitHub Release.

### Release signing (do this before rolling out widely)

Without signing secrets the APK is signed with a debug key, which is fine for a pilot. To sign with your own key, create one once:

```bash
keytool -genkeypair -v -keystore infracore-release.jks -alias infracore -keyalg RSA -keysize 2048 -validity 10000
base64 -w0 infracore-release.jks   # paste the output into the secret below
```

and add these repository secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`. Keep the keystore safe: Android only accepts updates signed with the same key. Phones that installed a debug-signed build must uninstall it once before installing the release-signed build.

### Releasing a new version

1. Bump `expo.version` and `expo.android.versionCode` in `app.json`.
2. Tag and push: `git tag v1.0.1 && git push origin v1.0.1`.
3. Optional: set **Minimum App Version** and **APK Download Link** in *Infracore Mobile Settings* in ERPNext, so older builds show an "update required" banner.

## Development

```bash
npm ci
npm run typecheck && npx eslint . && npm test
npx expo run:android      # needs Android Studio / SDK, or use a dev build
```

Default server is set in `app.json` → `expo.extra.defaultServerUrl`; users can change it on the login screen ("Server: …").

## ERPNext setup for each user

1. A **User** with the **Employee** role (role profile *Infracore Site Supervisor* or *Infracore Operator* works).
2. An active **Employee** in *Infracore Pvt Ltd* with **User ID** set to that user, and an **Expense Approver** (or a department with expense approvers).
3. The user's Company **User Permission** for Infracore Pvt Ltd.
4. Supervisors who approve claims need the **Expense Approver** role.
5. Open Infracore **Projects** (one per work order) and **Equipment Units** appear in the app automatically.
