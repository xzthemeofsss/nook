# Authentication and onboarding

Authentication and onboarding let a new user create an account, provision their first workspace and starter project through the guided onboarding wizard, retain their session across page reloads, and sign back in after session expiration.

## Sub-features

- `auth-sign-up` registers a new email/password user on `/auth/sign-up` (making the first user on an empty instance the instance admin).
- `onboarding-wizard` creates a workspace, selects solo/team usage, provisions `"My first project"` with starter tasks, and opens the board.
- `session-reload` preserves the authenticated board route and active workspace after a full browser reload.
- `auth-sign-in` redirects an unauthenticated visit to a protected board back to `/auth/sign-in` and returns to the board after password login.

## How to get to it (user POV)

- Open `/auth/sign-up` directly (or visit `/auth/sign-in` on an empty instance, which automatically redirects to `/auth/sign-up` when `GET /api/instance/status` returns `hasUsers: false`).
- Complete `/onboarding` after sign-up when the signed-in user has no workspaces yet.
- Open `/auth/sign-in` or navigate to a protected `/dashboard/workspace/:workspaceId/...` URL without a valid session cookie.

## Driving it with verify-nook

Preconditions:

- Isolated Nook instance is running and `bash .agents/skills/verify/scripts/verify-nook.sh doctor --run-dir "$RUN_DIR"` exits `0`.
- Registration and workspace creation are enabled (`DISABLE_REGISTRATION=false`, `DISABLE_WORKSPACE_CREATION=false`, `DISABLE_EMAIL_OTP_SIGN_IN=true`).

- **Run mapped driver.** Execute `bash .agents/skills/verify/scripts/verify-nook.sh drive --run-dir "$RUN_DIR" --feature auth-and-onboarding`. The driver creates a unique `verify-<hex>@example.com` user and runs all steps below in headless Chromium.
- **Create account.** On `/auth/sign-up`, fill labels `"Name"`, `"Email"`, and `input[name="password"]`, then click button `"Create account"`. Browser navigates to `/onboarding`.
- **Complete onboarding.** Fill `"Workspace name"`, click `"Continue"`, verify heading `"Who's it for?"`, click `"Continue"`, verify `"Project name"` defaults to `"My first project"`, click `"Continue"`, verify heading `"<workspaceName> is ready"`, and click `"Open <workspaceName>"`. Browser opens `/dashboard/workspace/:workspaceId/project/:projectId/board` showing starter task `"Drag this card to the next column"`.
- **Verify reload persistence.** Reload the page (`page.reload()`). URL remains on the board and `<workspaceName>` remains visible.
- **Verify sign-in redirect & login.** Navigate to `about:blank`, clear browser cookies, revisit the saved board URL, verify redirect to `/auth/sign-in`, fill `"Email"` and `input[name="password"]`, and click `"Sign in"`. Browser returns to the original board URL with `<workspaceName>` visible.
- **Inspect proof.** Open `/tmp/nook-verify-evidence/<run_id>/auth-and-onboarding/report.json`, `01-sign-up-form.png` through `05-board-after-sign-in.png`, and matching `.aria.txt` snapshots.

## Gotchas

- On an empty instance (`hasUsers: false`), visiting `/auth/sign-in` redirects immediately to `/auth/sign-up` and the heading reads `"Set up your Kaneo instance"` instead of `"Create your account"`.
- Unload the signed-in board (`about:blank`) before clearing cookies; otherwise background refetches from the active board can race with the next navigation.
- When `hasSmtp` is true and `DISABLE_EMAIL_OTP_SIGN_IN` is not `"true"`, `/auth/sign-in` and `/auth/sign-up` render email OTP code forms instead of password forms.
- In `web-standin` mode, session cookies are issued by `api-standin.mjs` rather than Better Auth crypto/PostgreSQL; password hashing and real Better Auth cookie signing remain unverified until run in `full-host` or `full-docker`.
