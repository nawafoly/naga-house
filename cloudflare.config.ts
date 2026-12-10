import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig(({ mode }) => {
  const isStaging = mode === "staging";

  return {
    worker: defineWorker({
      name: isStaging ? "naga-house-staging" : "naga-house",

      entrypoint: "vinext/server/fetch-handler",

      compatibilityDate: "2026-10-21",

      compatibilityFlags: ["nodejs_compat"],

      assets: {
        htmlHandling: "none",
        notFoundHandling: "none",
        runWorkerFirst: [
          "/*",
          "!/_next/static/*",
          "!/*/_next/static/*",
          "!/event-images/*",
        ],
      },

      env: {
        ASSETS: bindings.assets(),


        DB: bindings.d1(
          isStaging
            ? {
                name: "naga-house-staging-db",
                id: "403eb830-9185-46d3-96eb-d004e0fb563d",
              }
            : {
                name: "naga-house-db",
                id: "6eef5aff-5045-4c4c-b2ce-bb7b41b9dbc1",
              }
        ),

        AUTH_GOOGLE_ID: bindings.secret(),
        AUTH_GOOGLE_SECRET: bindings.secret(),
        AUTH_SECRET: bindings.secret(),
        ADMIN_BOOTSTRAP_EMAIL: bindings.secret(),
        // Email sender is not verified for Production yet. Avoid requiring
        // nonexistent email-provider credentials for a Google-only launch.
        // Staging retains its existing email credentials and behavior.
        ...(isStaging
          ? {
              RESEND_API_KEY: bindings.secret(),
              AUTH_EMAIL_FROM: bindings.secret(),
            }
          : {}),
      },
    }),
  };
});