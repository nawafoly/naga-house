/**
 * Public email signups are paused until NAGA HOUSE has a verified sending
 * domain. The Resend testing domain cannot email arbitrary recipients.
 * Keep this shared gate in both the route and page; fail closed by default.
 */
export const publicEmailSignupEnabled = false;
