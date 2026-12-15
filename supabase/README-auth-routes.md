# Dealer authentication and route access

The site uses Supabase Auth with the existing publishable key. The shared
route guard verifies the current user with Supabase and checks the appropriate
dealer, staff or owner access before showing protected screens. Public stock
browsing remains available without signing in.

The database migration restricts new dealer profiles to pending,
unprivileged values and requires an eligible dealer session for stock writes.
Existing ownership policies continue to restrict individual vehicle writes.
The existing membership update trigger remains in place.

GitHub Pages serves HTML publicly. The browser guard controls navigation and
screen visibility. Supabase RLS must enforce access to data and actions.
Never put a secret or service-role key in the website.

## Verification

Run `node --test tests/auth-route-guard.test.cjs` from the repository root.
After deployment, test a signed-out visit to the dashboard, a pending dealer
upload, a blocked dealer, a staff account and the owner account. Verify that
one dealer cannot change another dealer's stock.

In Supabase Auth URL settings, confirm the production site URL and allow
`https://carscoutza.com/update-password.html` for password recovery. If email
confirmation is enabled, registration finishes creating the pending dealer
profile on the first sign-in after confirmation. A logo selected before email
confirmation can be provided to the administrator.
