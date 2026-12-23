/**
 * Demo banner switch. The storefront shows the "Demo site" bar only when
 * DEMO_MODE=true. Development templates default it to true; production
 * templates set it to false and the launch check refuses a launch while it is
 * still enabled.
 */
export function isDemoMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DEMO_MODE?.trim().toLowerCase() === "true";
}
