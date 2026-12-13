import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

describe("cn", () => {
  it("keeps custom font-size tokens alongside colour classes", () => {
    expect(cn("text-h1 text-foreground")).toBe("text-h1 text-foreground");
    expect(cn("text-small text-muted", "text-danger")).toBe("text-small text-danger");
  });
  it("treats text-body as colour and text-base as size", () => {
    expect(cn("text-base text-body")).toBe("text-base text-body");
    expect(cn("text-body", "text-accent-foreground")).toBe("text-accent-foreground");
  });
  it("lets later font sizes win", () => {
    expect(cn("text-h1", "text-h2")).toBe("text-h2");
  });
});
