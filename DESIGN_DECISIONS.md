# Design Decisions — InternLoom Backend

## Tricky Part #1 — Student Email Change Re-Verification

When a student changes their email via `PATCH /api/auth/students/me/email`, a new OTP is generated
and the `emailVerified` flag is set to `false`. However, **the account is not locked out** — the student
retains their access token (which still works until it expires) and can continue using the platform.

**Why**: Immediately revoking access on email change would be a harsh UX penalty for a common action.
The student just needs to re-verify before performing any action that requires `requireVerified`
(e.g., applying for listings). The access token contains a snapshot of `emailVerified` at login time,
so the enforcement window is at most one access token lifetime (1 hour by default).

---

## Tricky Part #2 — Listing Skill Edits After Applicants Exist

The spec doesn't restrict skill edits on listings that already have applicants. We chose to **allow it**
because:
1. Companies may need to correct typos or refine requirements after posting.
2. Existing applications are not re-scored retroactively — their snapshot is the score at apply time.
3. The `matchScore` on applicants is computed dynamically via the matching engine, so company views
   always reflect the current listing's skills against each student's current profile.

This means the same student may show a different score today vs. yesterday if either their profile
or the listing's skills changed. This is a feature, not a bug.

---

## Tricky Part #3 — Matching Engine Optimization at Scale

Current implementation fetches all verified students for "high-match notifications" when a listing
becomes ACTIVE. This is `O(students)` and fine for hackathon scale.

**At scale** (>100k students), this should be replaced with:
1. A pre-computed skill index (e.g., Redis Set per skill name → student IDs).
2. A background job/queue (BullMQ, etc.) to run match scoring asynchronously.
3. Storing the top-N match scores in a denormalized table.

---

## Tricky Part #4 — Auto-Close vs. Manual Close

The schema has `autoClosedByCap: Boolean`. This flag distinguishes:
- **Auto-closed**: listing was closed because `currentApplicants >= maxApplicants`. Can be auto-reopened on withdrawal.
- **Manually closed**: company explicitly set status to CLOSED. Not auto-reopened.

This is important because auto-reopen should only fire when the close was *system-triggered*, not
when the company intentionally closed a listing.
