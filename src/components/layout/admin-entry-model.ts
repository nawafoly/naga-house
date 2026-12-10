/**
 * Public pages keep their login entry. Protected admin pages can point back to
 * the dashboard without checking D1 on every public page request.
 * Authorization is still enforced by the /admin routes themselves.
 */
export function adminEntryForPath(pathname: string | null, mobile: boolean, visitorCookiePresent = false) {
  const isAdminRoute = pathname === "/admin" || pathname?.startsWith("/admin/");
  const showDashboard = Boolean(isAdminRoute && pathname !== "/admin/login");
  const showAccount = !isAdminRoute && visitorCookiePresent;

  return {
    href: isAdminRoute ? (showDashboard ? "/admin" : "/admin/login") : (showAccount ? "/account" : "/login"),
    label: isAdminRoute ? (showDashboard ? (mobile ? "لوحة" : "لوحة التحكم") : mobile ? "دخول" : "دخول الإدارة") : (showAccount ? (mobile ? "حسابي" : "حسابي") : mobile ? "دخول" : "تسجيل الدخول"),
    ariaLabel: isAdminRoute ? (showDashboard ? "لوحة التحكم" : "تسجيل الدخول إلى الإدارة") : (showAccount ? "الانتقال إلى حسابي" : "تسجيل الدخول إلى حساب الزائر"),
  };
}
