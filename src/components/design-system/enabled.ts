/** The internal design-system pages are available in development, or when explicitly enabled. */
export function designSystemEnabled() {
  return process.env.NODE_ENV !== "production" || process.env.ENABLE_DESIGN_SYSTEM === "true";
}
