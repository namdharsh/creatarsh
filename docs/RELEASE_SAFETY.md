# Release safety and credential response

## Immediate action for the database owner

The supplied ZIP included an ignored server/.env with populated MONGODB_USERNAME, MONGODB_PASSWORD and MONGODB_URI. Treat them as exposed even if the archive was shared privately. No secret value appears in this report. The file was skipped before extraction, and no supplied connection was used.

1. Use the provider console to replace the affected database principal with a least-privilege credential. Restrict network access. Update authorized secret stores and consumers, verify the new identity and revoke the previous password and URI immediately. If compromise is suspected, disable access first. Invalidate sessions where warranted.
2. Review provider access and export history, unusual writes, access lists, CI logs, backups and shared archives. Remove contaminated copies under the incident policy. Rotate any reused material, including signing and provider keys if investigation finds exposure. Do not paste values into tickets, logs, screenshots, chat or commits.
3. A local scan found no server/.env path in the 67 reachable commits. Checks covered 684 reachable file blobs, the ZIP and the release, using credential/provider patterns and direct comparison to the supplied credential strings without printing them. Five historic server/.env.example blobs contained credential-shaped URI templates with placeholder user/password fields. The new templates leave private values blank. Pattern scans cannot prove global absence. Remote refs, unreachable objects, other archives, CI logs and provider state were not verified.
4. If a live secret is found in history, revoke it first. Obtain written approval, preserve a restricted evidence copy, coordinate a freeze and inventory all affected refs, forks, PRs, releases and caches. Rehearse a targeted git-filter-repo cleanup on an isolated mirror, rescan and compare trees, then obtain approval for coordinated protected-ref updates. Re-clone and request cache removal where needed. No history rewrite, push, revocation or deployment was performed here.

## Main delivery

Use reviewed Git commits only. No new ZIP is requested. Scans of the original upload and its history refer to the uploaded baseline, not the full remote history.

## Security hold

npm audit --omit=dev reports two critical package entries, mongodb 6.20.0 and its parent mongoose 8.24.15. The advisories are GHSA-qmhq-mh7j-xr7c, GHSA-77w5-j825-v4qm and GHSA-c5cf-gf4q-92vj. Audit proposes Mongoose 9.13.6, a major upgrade. Do not use a forced fix. Review the supported driver matrix and migration guide with the founder, then repeat DB, auth, index, query and transaction tests in isolation. Do not use real customer data or expose this application to production pending remediation. No exploit testing was performed.
