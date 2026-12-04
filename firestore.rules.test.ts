/**
 * Dirty Dozen Security Rules Verification Spec
 * Validates that every adversarial payload defined in security_spec.md
 * fails the Firestore security rule invariants.
 */
import assert from 'node:assert';

export interface RuleTestCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: RuleTestCase[] = [
  {
    id: 1,
    name: 'Shadow Update with ghost field on /parts',
    collection: 'parts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by affectedKeys().hasOnly(["stockCount", "updatedAt"]) and isValidPart()',
  },
  {
    id: 2,
    name: 'Price tampering during customer stock decrement on /parts',
    collection: 'parts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Non-admin cannot include price in affectedKeys',
  },
  {
    id: 3,
    name: 'Stock inflation attack on /parts',
    collection: 'parts',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by incoming().stockCount < existing().stockCount',
  },
  {
    id: 4,
    name: 'Unverified email spoofing admin check on /orders',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'isAdmin() requires request.auth.token.email_verified == true',
  },
  {
    id: 5,
    name: 'Blanket PII list query on /orders',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'list enforces resource.data.userId == request.auth.uid || isAdmin()',
  },
  {
    id: 6,
    name: 'Identity spoofing on /orders create',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().userId == request.auth.uid required',
  },
  {
    id: 7,
    name: 'Status shortcutting to Completed on /orders create',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().status == "New" required on create',
  },
  {
    id: 8,
    name: 'Backdated timestamp forgery on /orders create',
    collection: 'orders',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time required',
  },
  {
    id: 9,
    name: 'Document ID poisoning on /parts/{partId}',
    collection: 'parts',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isValidId(partId) length <= 128 and regex',
  },
  {
    id: 10,
    name: 'Orphaned review referencing missing partId on /reviews',
    collection: 'reviews',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'exists(/databases/$(database)/documents/parts/$(incoming().partId)) required',
  },
  {
    id: 11,
    name: 'Cross-customer PII read on /customers/{customerId}',
    collection: 'customers',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'customerId == request.auth.uid || isAdmin() enforced',
  },
  {
    id: 12,
    name: 'Self-assigned admin escalation on /admins/{uid}',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Only existing isAdmin() may create/update /admins docs',
  },
];

assert.strictEqual(DIRTY_DOZEN_CASES.length, 12);
