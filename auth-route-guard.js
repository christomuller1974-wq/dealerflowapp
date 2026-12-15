(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.CarScoutRouteAuth = api;
})(typeof window === "undefined" ? null : window, function () {
  "use strict";

  const ownerEmail = "autoexcellence@telkomsa.net";
  const staffIds = new Set([
    "c2e0121e-e8bd-4846-92d2-695e7679821b",
    "bf6467fc-fd7e-41b0-a499-f20ba5153d00"
  ]);
  const routes = new Set([
    "dealer-admin.html", "upload6.html", "edit.html", "super-admin.html",
    "super-dealer-view.html", "admin.html", "admin-eft-check.html",
    "admin-invoice-eft.html", "admin-new-dealer-eft.html", "payment.html",
    "invoice-request.html", "invoice.html", "scheduled-eft.html",
    "payment-success.html", "featured-payment-success.html"
  ]);

  function roleFor(user) {
    if (!user || !user.id || user.is_anonymous === true) return "none";
    if (String(user.email || "").trim().toLowerCase() === ownerEmail) return "owner";
    if (staffIds.has(String(user.id).toLowerCase())) return "staff";
    return "dealer";
  }

  function allows(mode, user, profile) {
    const role = roleFor(user);
    if (role === "none") return false;
    if (mode === "signed-in") return true;
    if (mode === "owner") return role === "owner";
    if (mode === "staff") return role === "owner" || role === "staff";
    if (mode === "stock") {
      if (role === "owner") return true;
      return Boolean(profile && !profile.admin_blocked &&
        (profile.approval_status === "PENDING" ||
         (profile.approval_status === "ACTIVE" && profile.dealer_verified === true)));
    }
    return false;
  }

  function safeReturnTo(search) {
    const next = new URLSearchParams(search || "").get("next");
    if (!next || /[\\\r\n]/.test(next)) return null;
    const match = /^([a-z0-9-]+\.html)(\?[^#]*)?(#[^\r\n]*)?$/.exec(next);
    return match && routes.has(match[1]) ? next : null;
  }

  function redirectToLogin() {
    const page = window.location.pathname.split("/").pop();
    const next = page + window.location.search + window.location.hash;
    window.location.replace("login.html?next=" + encodeURIComponent(next));
  }

  async function authorize(client, mode) {
    try {
      const { data, error } = await client.auth.getUser();
      if (error || !data || roleFor(data.user) === "none") return { ok: false, reason: "sign-in" };
      let profile = null;
      if (mode === "stock" && roleFor(data.user) !== "owner") {
        const result = await client.from("profiles")
          .select("approval_status,dealer_verified,admin_blocked")
          .eq("id", data.user.id).single();
        if (result.error || !result.data) return { ok: false, reason: "denied" };
        profile = result.data;
      }
      return allows(mode, data.user, profile)
        ? { ok: true, user: data.user }
        : { ok: false, reason: "denied" };
    } catch (_) {
      return { ok: false, reason: "denied" };
    }
  }

  const api = { roleFor, allows, safeReturnTo, redirectToLogin, authorize, ready: null };
  if (typeof window !== "undefined") {
    const mode = document.documentElement.getAttribute("data-protected-route");
    if (mode) {
      api.ready = new Promise(resolve => {
        document.addEventListener("DOMContentLoaded", async function () {
          // Each page defines its Supabase client before DOMContentLoaded.
          let result;
          try {
            result = typeof client !== "undefined"
              ? await authorize(client, mode)
              : { ok: false, reason: "denied" };
          } catch (_) {
            result = { ok: false, reason: "denied" };
          }
          if (result.ok) {
            document.documentElement.removeAttribute("data-protected-route");
            client.auth.onAuthStateChange(function (event) {
              if (event === "SIGNED_OUT") window.location.replace("login.html");
            });
          } else if (result.reason === "sign-in") {
            redirectToLogin();
          } else {
            document.body.replaceChildren();
            const message = document.createElement("p");
            message.textContent = "Access could not be verified. Please contact CarScoutZA Admin or return to your dashboard.";
            const link = document.createElement("a");
            link.href = "dealer-admin.html";
            link.textContent = "Return to dealer dashboard";
            document.body.append(message, link);
            document.documentElement.removeAttribute("data-protected-route");
          }
          resolve(result);
        }, { once: true });
      });
    }
  }
  return api;
});
