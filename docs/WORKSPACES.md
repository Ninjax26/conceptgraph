# Personal workspaces

The prepared sample at `/sample` is public. It uses bundled PDFs and saved answers. It does not need a Supabase session, a database upload or a model request.

## Enable Google sign-in

1. Use a dedicated Supabase project. In [Google Cloud](https://console.cloud.google.com/auth/clients), create a Web application OAuth client. Add the frontend origin to the JavaScript origins. Use the exact callback URL shown by [Supabase's Google provider](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) as the authorized redirect URI. It normally ends in `/auth/v1/callback`. If Google is in testing mode, add the intended test accounts.
2. Enable Google in Supabase Authentication with that client ID and secret. Keep the secret in Supabase. Disable anonymous, email and other sign-in providers for this project. Use [asymmetric signing keys](https://supabase.com/docs/guides/auth/signing-keys) with ES256 or RS256.
3. In Supabase Authentication URL Configuration set the site URL to the frontend origin. Allow the exact return URL `https://conceptgraph-frontend.onrender.com/dashboard` and, for development, `http://localhost:5173/dashboard`. Avoid wildcard production redirects.
4. Configure the API and any separately started worker with the same settings. Set `SUPABASE_URL=https://<project-ref>.supabase.co` and `SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`. The API exposes both public values to the browser. Never put a secret, service-role key, Google client secret or database password here. No frontend key or Supabase database migration is required.
5. In production keep `REQUIRE_UPLOAD_AUTH=true`, `STRICT_STARTUP_VALIDATION=true`, `SHARED_PROVIDER_LIMITS_ENABLED=true`, private object storage and an explicit `ALLOWED_ORIGINS` list. Remove `DEMO_ACCESS_TOKEN` in the same configuration change. With Supabase enabled, the API ignores legacy credentials and rejects code exchanges. With neither auth method configured, the non-strict local development configuration can allow anonymous shared access. Never expose that configuration.
6. Install the updated dependencies using `pip install -r requirements.txt` in the project's virtual environment and `npm ci`. Run the existing API and frontend. Verify Google sign-in at `/dashboard` with two accounts before opening registration. Confirm that signing out returns to the home page and the sample works in a signed-out browser.

7. Open the Supabase SQL editor and run [`supabase/delete_own_account.sql`](../supabase/delete_own_account.sql) once. Without it, Delete account still removes the library but leaves the name and email in Supabase, and tells the person so.

## Account deletion

`DELETE /api/v1/auth/account` marks every PDF for removal in one transaction, then removes each from Qdrant, Neo4j, object storage and PostgreSQL. After the first commit nothing is searchable or viewable. If cleanup is interrupted, the worker's sweep resumes it at startup and every `DEMO_CLEANUP_INTERVAL_SECONDS` (six hours). It is refused while a PDF is processing.

The browser then calls `delete_own_account()` in Supabase, which can delete only the caller. Accounts under 24 hours old keep their sign-in record, because a new identity would get new daily limits. Kept afterwards: hashed workspace usage counts for up to 30 days, and internal document IDs and hashes that block late writes. Provider logs and backups follow their own policies.

## Ownership and limits

The API validates the signed issuer, audience, expiration, role, Google provider and subject. The issuer and subject determine the personal workspace. Keep the project URL stable. Changing projects creates a different identity. Sessions use the browser tab's session storage. Closing the tab can require another sign-in. Local sign-out clears that session. Already issued access tokens can remain valid until expiration.

The startup schema adds `workspace_courses` and `workspace_usage`. Existing courses stay unassigned and hidden from personal accounts. Legacy cleanup pauses in personal mode. Course IDs are unique across workspaces. Private graph lookup uses only those IDs. Vector retrieval, graph context and cached evidence use the authorized READY document IDs and processing versions. PDFs live under workspace-specific object keys and are fetched through authenticated previews. The system still sends content to configured AI services. This is access isolation, not end-to-end encryption.

| Setting | Default | What counts |
| --- | ---: | --- |
| PERSONAL_QUESTIONS_PER_DAY | 10 | Each admitted query including comparisons, cache hits and downstream failures |
| PERSONAL_FREE_REFUSALS_PER_DAY | 5 | Refusals given back because no answer was generated. Later refusals that day count |
| PERSONAL_UPLOADS_PER_DAY | 2 | New PDFs. Duplicate returns and draft edits are free |
| PERSONAL_RETRIES_PER_DAY | 5 | Retry, Continue graph, Read again and published corrections |
| PERSONAL_DOCUMENTS | 5 | Stored PDF records until deletion completes |
| PERSONAL_STORAGE_MB | 50 | Original PDF bytes in MiB |
| PERSONAL_PAGES | 500 | Pages across stored PDFs. Keeps a few accounts from filling the shared index |
| PERSONAL_COURSES | 3 | Courses with stored documents |

One active PDF job is allowed per account. Daily counters reset at midnight UTC. Deleting a PDF frees storage without refunding daily usage. Existing global storage, queue and provider caps still apply. Per-minute request limits follow the account. Anonymous and rejected requests are counted per client address. The account totals are available at `GET /api/v1/auth/usage` with a verified bearer token.

## Saved questions

Each answer with sources is stored in `saved_answers` for the person who asked, up to 100 per account. Asking the same question about the same course replaces it. Comparisons and refusals are not stored. Saving is on by default; the choice is kept in `workspace_preferences`. Rows go with a cited PDF, the course or the account. A failed save is logged and never costs the answer.

## Ratings and reports

`PUT /api/v1/feedback/{answer_id}` stores a vote in `answer_feedback`. Text is stored only with a report the person chose to send. Deleting a cited PDF, the course or the account removes it, and a sweep removes report text after 90 days. Votes stay until the account is deleted.

To read them, open your account page, copy **Account ID** and set it as `OWNER_ACCOUNT_ID` on the API service. A Feedback page then appears in your sidebar. Everyone else gets a 404. Your own votes are counted apart from other people's. The reader is never told who wrote a report.

## Verification and rollback

Run `python -m unittest discover -s tests`, `npm run test:frontend` and `npm run build`. For database coverage start disposable PostgreSQL on port 58672 with a private Unix socket directory and no network listener. Set `CG_TEST_SOCKET` to that directory. The tests use randomly named schemas in the local postgres database and remove them when finished. They check signed test identities, duplicate filenames, cross-account access, retrieval scope, admission races, retention and deletion with simulated storage and providers.

Before rollout back up PostgreSQL and pause legacy writes. Keep the old files private. To disable personal sign-in, stop writes and use this workspace-aware release with the legacy gate enabled and both Supabase values removed. Existing private records remain filtered in legacy mode. Never run a pre-isolation release on a database containing personal records. Only drop the two new tables when empty and no personal files remain, or restore the pre-release snapshot to an isolated installation. Preserve post-release data for recovery.
