# Services and live community setup

- [x] Give all 14 services dedicated linked pages, real request submission and request history.
- [x] Apply safe messaging, calls and elections schema to live Supabase, preserving university and private access boundaries.
- [x] Remove simulated election saves and votes on the connected project.
- [x] Test service navigation, request rules, migration permissions and preview compilation: 116 tests pass; all 14 pages passed desktop/phone navigation and isolated request checks; anonymous live access is denied; build OK.
- [x] Walk through Google sign-in, department and class-year selection; Google provider is enabled, and the academic-details save fields now exist.
- [ ] Confirm the owner's own groups and shifts (requires their signed-in check; no groups or shifts exist yet).

Signed-in Google completion, real message delivery and two-device calls remain unverified because this external Supabase project cannot provide an owner session for the test browser. No sample student assignments were created. The existing leaked-password-protection warning remains outside this request.
