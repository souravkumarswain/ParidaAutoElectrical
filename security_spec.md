# Security Specification — Parida Auto Electrical

## 1. Data Invariants
1. **Parts Inventory (`/parts/{partId}`)**: Only authenticated admins (verified email `souravkumarswain96@gmail.com` or document in `/admins/{uid}`) may create, delete, or modify prices/specs of parts. Verified signed-in customers placing an order may decrement `stockCount` strictly (`stockCount >= 0 && stockCount < existing().stockCount`) via an action-based update (`affectedKeys().hasOnly(['stockCount', 'updatedAt'])`) coupled with `updatedAt == request.time`.
2. **Reviews (`/reviews/{reviewId}`)**: Contains zero PII (no phone numbers, emails, or addresses). Anyone can read public reviews. Only signed-in users with `email_verified == true` can create reviews where `userId == request.auth.uid`, `partId` exists in `/parts`, `rating` is 1..5, and `createdAt == request.time`. Reviews cannot be reassigned or spoofed.
3. **Orders (`/orders/{orderId}`)**: Contains customer PII (`customerName`, `customerPhone`, `deliveryAddress`). Public `get` and `list` are strictly forbidden. `list` queries are enforced on `resource.data.userId == request.auth.uid || isAdmin()`. Initial status must strictly be `'New'`, `userId` must equal `request.auth.uid`, and `createdAt == request.time`. Only admins can change order `status` or notification flags, except a signed-in owner may mark `whatsappNotified`/`emailNotified` right after order dispatch if status remains `'New'`.
4. **Customers Footfall (`/customers/{customerId}`)**: Stores mobile numbers for personalized marketing & order tracking. Strictly isolated: only `resource.data.userId == request.auth.uid` or `isAdmin()` can read/list/write. `customerId` must match `request.auth.uid` on customer self-registration/update.
5. **StoreConfig (`/storeConfig/{configId}`)**: Publicly readable (`get`) for WhatsApp/Email routing and footer contact details; write strictly restricted to `isAdmin()`.
6. **Admins (`/admins/{uid}`)**: Readable and writable strictly by `isAdmin()`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Ghost Field Shadow Update on `/parts`**: Non-admin sends `{ stockCount: 4, updatedAt: serverTimestamp, adminBypass: true }` -> Rejected by `affectedKeys().hasOnly(['stockCount', 'updatedAt'])` and `isValidPart`.
2. **Price Tampering on `/parts` Checkout**: Signed-in customer attempts `{ price: 1, stockCount: 4, updatedAt: serverTimestamp }` -> Rejected because `price` is not in allowed customer stock-decrement keys.
3. **Stock Inflation Attack on `/parts`**: Customer attempts `{ stockCount: 9999, updatedAt: serverTimestamp }` -> Rejected by `incoming().stockCount < existing().stockCount`.
4. **Unverified Email Spoofing on `/orders`**: User with `email: 'souravkumarswain96@gmail.com'` and `email_verified: false` tries to list all `/orders` -> Rejected by `email_verified == true` requirement in `isAdmin()`.
5. **PII Blanket Read on `/orders`**: Signed-in user queries `orders` without `where('userId', '==', uid)` -> Rejected by `allow list: if isSignedIn() && (resource.data.userId == request.auth.uid || isAdmin())`.
6. **Identity Spoofing on `/orders`**: Attacker creates order with `userId: 'victim_uid'` -> Rejected by `incoming().userId == request.auth.uid`.
7. **Status Shortcutting on `/orders`**: Attacker creates order with `status: 'Completed'` -> Rejected by `incoming().status == 'New'`.
8. **Timestamp Forgery on `/orders`**: Attacker creates order with backdated `createdAt` -> Rejected by `incoming().createdAt == request.time`.
9. **ID Poisoning on `/parts/{partId}`**: Attacker attempts `get('/parts/' + 'a'.repeat(500))` -> Rejected by `isValidId(partId)` (`size() <= 128 && matches('^[a-zA-Z0-9_\\-]+$')`).
10. **Orphaned Review on `/reviews`**: Signed-in user submits review referencing non-existent `partId: 'nonexistent_999'` -> Rejected by `exists(/databases/$(database)/documents/parts/$(incoming().partId))`.
11. **Customer Footfall Cross-Read on `/customers`**: User A tries to `get` `/customers/userB` -> Rejected because `customerId != request.auth.uid` and caller is not admin.
12. **Self-Assigned Admin Escalation on `/admins`**: Regular signed-in user tries to write `/admins/{myUid}` -> Rejected because `isAdmin()` is false.
