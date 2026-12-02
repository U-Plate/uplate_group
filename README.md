# uplate_group

The student-facing site for UPlate user groups, served at
`https://group.u-plate.com` from the Firebase Hosting site `uplate-group`
(project `boilerfuel-hello-world`).

| Path | What it does |
| --- | --- |
| `/<groupId>` | Shows the group, offers an optional weekly-email opt-in, signs in with Apple or Google, joins, then shows app store links |
| `/feedback#<token>` | Welcome and weekly feedback form from the group emails |
| `/preferences#<token>` | Weekly email preferences. Opening it only reads; changes need a button press |

Tokens stay in the URL fragment so they never reach a server log. Add
`?env=beta` to any link to use the beta API (`beta.boilerbites.com`).

Groups are created in `uplate_dashboard`. The API, database, and emails live in
`uplate_backend` (`handlers/groups.ts`, `cronTriggers/sendGroupEmails.ts`).

## Develop

```bash
npm install
VITE_API_BASE_URL=http://localhost:8787 npm run dev   # local backend
npm test
npm run lint
npm run build
```

Sign-in in dev uses Firebase's own auth domain, so `localhost` must be an
authorized domain in Firebase Auth.

## Deploy

`npm run deploy` builds `dist/` and deploys the `group` Hosting target only.

Before the first deploy:

1. Create the Hosting site `uplate-group` and connect `group.u-plate.com`.
2. Add `group.u-plate.com` as a Firebase Auth authorized domain.
3. Add `https://group.u-plate.com/__/auth/handler` as a redirect URI on the
   Google OAuth client.
4. Add `https://group.u-plate.com/` as an Apple Return URL under the Services
   ID `com.nrj.uplate.signin`.
