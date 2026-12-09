import "@testing-library/jest-dom/vitest";
import { withUtcSession } from "./db-timezone";

// Database tests: UTC sessions on every server (see ./db-timezone.ts). Runs before any test file reads the address.
if (typeof process !== "undefined" && process.env["BUILD_MAIL_TEST_PG"])
  process.env["BUILD_MAIL_TEST_PG"] = withUtcSession(process.env["BUILD_MAIL_TEST_PG"]);

// Browser stubs only apply to files that opt into jsdom (`// @vitest-environment jsdom`); the default is node.
if (typeof window !== "undefined") {
  Object.defineProperty(window, "scrollTo", {
    writable: true,
    value: () => {},
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
    }),
  });
}
