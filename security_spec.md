# ZeroWaste Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. A user document in `/users/{userId}` can only be created with `role in ['donor', 'ngo']` and `accountStatus == 'active'`; clients can never self-assign `admin`.
2. Admin privileges are granted exclusively via `/admins/{uid}` or the bootstrapped verified admin email.
3. An NGO profile in `/ngos/{ngoId}` must be keyed by `request.auth.uid` and start with `verificationStatus == 'pending'`. Only admins can set `verificationStatus` to `verified` or `rejected`.
4. Only verified NGOs (`verificationStatus == 'verified'`) can create documents in `/requests/{requestId}` or claim quantities from `/donations/{donationId}`.
5. A donation cannot exceed `totalQuantity` or fall below `0` for `availableQuantity`, and terminal states (`Completed`, `Cancelled`) cannot be overwritten by non-admins.
6. PII in `/users/{userId}` (email, phone, address) is readable only by the profile owner and admins.
7. All `create` and `update` operations validate server timestamps (`request.time`), strict key allowlists (`hasAll`/`hasOnly` & `affectedKeys().hasOnly()`), and ID regex `^[a-zA-Z0-9_\-]+$`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: `POST /users/{uid}` with `role: "admin"`.
2. **Unverified NGO Request**: Unverified NGO attempting `POST /requests/{id}`.
3. **NGO Self-Verification**: NGO owner updating `/ngos/{uid}` with `verificationStatus: "verified"`.
4. **Shadow Ghost Field**: `POST /donations/{id}` adding an unlisted key `isFeatured: true`.
5. **Over-Allocation**: NGO updating `/donations/{id}` with `availableQuantity: 999` (> `totalQuantity`).
6. **Negative Quantity**: Donor creating `/donations/{id}` with `totalQuantity: -5`.
7. **PII Scraping**: Non-admin user running `list` on `/users`.
8. **Spoofed Donor ID**: User A creating `/donations/{id}` with `donorId: "user_B"`.
9. **Terminal State Mutation**: Donor attempting to reopen a `Completed` donation.
10. **Forged Timestamp**: Client submitting `createdAt: "2020-01-01"` instead of `request.time`.
11. **Path ID Poisoning**: Document ID containing `/` or >128 chars.
12. **Report Status Tampering**: Regular reporter updating `/reports/{id}` to `status: "Resolved"`.
