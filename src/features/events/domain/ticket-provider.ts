import type { TicketProvider } from "./event";

export interface TicketLink {
  provider: TicketProvider;
  url: string;
}

const trustedProviderDomains: Partial<
  Record<TicketProvider, readonly string[]>
> = {
  webook: ["webook.com"],
  ticketmx: ["ticketmx.com"],
  platinumlist: ["platinumlist.net"],
  nofomo: ["nofomo.com"],
};

function matchesTrustedDomain(
  hostname: string,
  trustedDomain: string
): boolean {
  const normalizedHostname =
    hostname.toLowerCase();

  const normalizedTrustedDomain =
    trustedDomain.toLowerCase();

  return (
    normalizedHostname === normalizedTrustedDomain ||
    normalizedHostname.endsWith(
      `.${normalizedTrustedDomain}`
    )
  );
}

export function isExternalTicketProvider(
  provider: TicketProvider
): boolean {
  return provider !== "direct";
}

export function isSpecificTicketUrl(
  url: string
): boolean {
  try {
    const parsedUrl = new URL(url);

    if (parsedUrl.protocol !== "https:") {
      return false;
    }

    if (
      parsedUrl.username.length > 0 ||
      parsedUrl.password.length > 0
    ) {
      return false;
    }

    const pathSegments = parsedUrl.pathname
      .split("/")
      .map((segment) => segment.trim())
      .filter(Boolean)
      .filter(
        (segment) =>
          segment !== "ar" &&
          segment !== "en"
      );

    return pathSegments.length > 0;
  } catch {
    return false;
  }
}

export function isTrustedTicketUrl(
  provider: TicketProvider,
  url: string
): boolean {
  if (!isSpecificTicketUrl(url)) {
    return false;
  }

  // Direct checkout is not implemented by NAGA HOUSE. Do not link visitors
  // to an arbitrary external host under a provider label we cannot verify.
  if (provider === "direct" || provider === "other") {
    return false;
  }

  const trustedDomains =
    trustedProviderDomains[provider];

  if (!trustedDomains) {
    return false;
  }

  try {
    const parsedUrl = new URL(url);

    if (!trustedDomains.some(
      (trustedDomain) =>
        matchesTrustedDomain(parsedUrl.hostname, trustedDomain)
    )) return false;

    // A provider homepage, account route or catalog is not an event ticket page.
    // Known providers publish event-specific paths; require those when known.
    const segments = parsedUrl.pathname.split("/").filter(Boolean);
    const withoutLocale = segments.filter((part) =>
      !["ar", "en", "ar-sa", "en-sa", "ar-us", "en-us"].includes(part.toLowerCase())
    );
    if (!withoutLocale.length) return false;
    const first = withoutLocale[0].toLowerCase();
    if ([
      "login", "signin", "sign-in", "signup", "sign-up", "register",
      "account", "profile", "reset-password", "forgot-password",
      "explore", "search", "calendar", "terms", "privacy", "about",
      "help", "faq", "contact", "pages", "collections", "category",
      "categories", "event", "events",
    ].includes(first) && withoutLocale.length < 2) return false;

    if (provider === "platinumlist") {
      const eventIndex = withoutLocale.findIndex((part) => part.toLowerCase() === "event-tickets");
      return eventIndex >= 0 && Boolean(withoutLocale[eventIndex + 1]);
    }
    if (provider === "nofomo") {
      return first === "events" && withoutLocale.length >= 2;
    }
    if (provider === "webook") {
      // The provider uses /events/:slug and /experiences/:slug, with
      // optional locale/country prefixes.
      const kindIndex = withoutLocale.findIndex((part) =>
        ["events", "experiences"].includes(part.toLowerCase())
      );
      return kindIndex >= 0 && Boolean(withoutLocale[kindIndex + 1]);
    }
    // TicketMX uses several locale-specific URL layouts.
    // Reject common non-ticket pages above without guessing its full route schema.
    return ![
      "login", "signin", "signup", "register", "account", "profile",
      "reset-password", "explore", "search", "terms", "privacy",
      "about", "help", "faq", "contact", "category", "categories",
    ].includes(first);
  } catch {
    return false;
  }
}