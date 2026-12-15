const test = require("node:test");
const assert = require("node:assert/strict");
const auth = require("../auth-route-guard.js");

const dealer = { id: "dealer-id", email: "dealer@example.com" };
const owner = { id: "owner-id", email: "autoexcellence@telkomsa.net" };
const staff = { id: "c2e0121e-e8bd-4846-92d2-695e7679821b" };

test("roles and route permissions", () => {
  assert.equal(auth.allows("signed-in", null), false);
  assert.equal(auth.allows("signed-in", { ...dealer, is_anonymous: true }), false);
  assert.equal(auth.allows("owner", dealer), false);
  assert.equal(auth.allows("owner", staff), false);
  assert.equal(auth.allows("owner", owner), true);
  assert.equal(auth.allows("staff", staff), true);
  assert.equal(auth.allows("staff", owner), true);
  assert.equal(auth.allows("stock", dealer, { approval_status: "PENDING" }), true);
  assert.equal(auth.allows("stock", dealer, { approval_status: "ACTIVE", dealer_verified: true }), true);
  assert.equal(auth.allows("stock", dealer, { approval_status: "ACTIVE", dealer_verified: false }), false);
  assert.equal(auth.allows("stock", dealer, { approval_status: "DECLINED" }), false);
  assert.equal(auth.allows("stock", dealer, { approval_status: "PENDING", admin_blocked: true }), false);
  assert.equal(auth.allows("unknown", owner), false);
});

test("return URLs are restricted to known local routes", () => {
  const check = value => auth.safeReturnTo("?next=" + encodeURIComponent(value));
  assert.equal(check("edit.html?id=42#photos"), "edit.html?id=42#photos");
  for (const value of ["https://evil.example", "//evil.example", "../admin.html",
    "admin.html\\evil", "admin.html\n", "login.html", "unknown.html"]) {
    assert.equal(check(value), null);
  }
});

test("authorization fails closed on missing users and profile errors", async () => {
  const noUser = { auth: { getUser: async () => ({ data: { user: null } }) } };
  assert.deepEqual(await auth.authorize(noUser, "signed-in"), { ok: false, reason: "sign-in" });
  const failing = {
    auth: { getUser: async () => ({ data: { user: dealer } }) },
    from: () => ({ select: () => ({ eq: () => ({
      single: async () => ({ error: new Error("unavailable") })
    }) }) })
  };
  assert.deepEqual(await auth.authorize(failing, "stock"), { ok: false, reason: "denied" });
  assert.equal((await auth.authorize(failing, "owner")).ok, false);
  assert.equal((await auth.authorize({ auth: { getUser: async () => { throw Error(); } } }, "stock")).ok, false);
});
