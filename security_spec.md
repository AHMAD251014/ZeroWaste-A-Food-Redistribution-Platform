# ZeroWaste Security Specification (Phase 0)

## 1. Core Data Invariants
1. **Role Isolation**: Users can self-register only as `donor` or `ngo`. Self-assignment of `admin` role or `accountStatus: 'suspended'` is strictly forbidden.
2. **PII Separation**: Email, phone, and street address are isolated inside `/users/{userId}/private/info` and readable only by the document owner or a verified admin.
3. **NGO Verification Gate**: An NGO document is always created with `verificationStatus: 'pending'`. Only an administrator may transition `verificationStatus` to `'verified'` or `'rejected'`. Only verified NGOs may create food `requests`.
4. **Donation Ownership & Integrity**: Only the owning donor (`donorId == request.auth.uid`) may create or edit their donation listing, and `availableQuantity` cannot exceed `totalQuantity` or drop below `0`.
5. **Terminal State Locking**: Once a donation reaches `Completed` or `Expired` (or a request reaches `Completed` or `Rejected`), non-admin writes are blocked.
6. **Temporal Integrity**: `createdAt` and `updatedAt` timestamps on new and updated documents must match `request.time`.
7. **Path & Size Bounds**: Every document ID matches `^[a-zA-Z0-9_-]+$` (`<= 128` chars), and every string and array has strict upper size bounds.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Admin Escalation**: Creating `/users/{uid}` with `role: "admin"`.
2. **Account Un-Suspension**: Suspended user updating `/users/{uid}` to set `accountStatus: "active"`.
3. **Cross-User PII Read**: Non-owner reading `/users/{otherUid}/private/info`.
4. **NGO Self-Verification**: Creating or updating `/ngos/{ngoId}` with `verificationStatus: "verified"` as non-admin.
5. **Unverified NGO Food Request**: Pending NGO creating `/requests/{reqId}`.
6. **Donor Spoofing**: Creating `/donations/{id}` with `donorId: "other-user-uid"`.
7. **Shadow Field Injection**: Updating `/donations/{id}` with extra ghost field `isAdminApproved: true`.
8. **Quantity Over-Allocation**: Creating `/donations/{id}` with `availableQuantity > totalQuantity` or negative quantity.
9. **Terminal State Re-opening**: Donor updating a `Completed` donation back to `Available`.
10. **Forged Timestamp**: Creating `/donations/{id}` with backdated `createdAt` not equal to `request.time`.
11. **Oversized ID Poisoning**: Writing to `/donations/<200-char-invalid-id>`.
12. **Blanket Unscoped List Scraping**: Listing `/notifications` or `/users/{uid}/private` belonging to another user.
