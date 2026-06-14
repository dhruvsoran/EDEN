---
name: Auth Security Architecture
description: How student and admin authentication works after the security hardening
---

## Student Auth (eden.ts)
- Passwords hashed with bcrypt (cost 10) on signup
- Login: lazy migration — if stored hash is plaintext, compare directly, then re-hash on next login
- Login/signup both return `{ ...studentFields, token }` where token is a 90-day JWT signed with JWT_SECRET
- Mobile app stores token in AsyncStorage as `@eden_token`, separate from `@eden_student`
- `StudentContext` exposes `authHeaders` and `authFetch` helpers that attach `Authorization: Bearer <token>`

**Why:** Plaintext passwords in DB is a critical security issue. Lazy migration avoids forcing all existing users to reset passwords.

**How to apply:** Any new student write routes should use `requireStudentJwt` middleware (to be added). Read routes (list papers, etc.) can remain open.

## Admin Auth (admin.ts)
- Login accepts `{ name, password }` verified server-side against `ADMIN_NAME` + `ADMIN_PASSWORD` env vars
- Returns 24h JWT signed with same JWT_SECRET
- `requireAdmin` checks `Authorization: Bearer <token>` header for `{ role: "admin" }` claim
- Legacy `x-admin-phone` header still accepted as fallback during transition
- Admin panel stores JWT as `admin_token` in sessionStorage; clears on logout

## Env Vars
- `JWT_SECRET` — shared secret for both student and admin JWTs (set in shared env)
- `ADMIN_NAME` — admin login name (default: "Dhruv")
- `ADMIN_PASSWORD` — admin login password (default: "199999", should be changed in prod)
