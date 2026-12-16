import { describe, it, expect } from "vitest";
import { serviceRequestError, universityServices } from "./universityServices";

describe("university service requests", () => {
  it("keeps a distinct page for every existing service", () => {
    expect(universityServices).toHaveLength(14);
    expect(new Set(universityServices.map(s => s.slug)).size).toBe(14);
  });
  it("rejects blank or short subjects instead of reporting a saved request", () => {
    expect(serviceRequestError("  ", "A missing notebook")).not.toBeNull();
  });
  it("requires enough detail for a staff response", () => {
    expect(serviceRequestError("Library help", "help")).not.toBeNull();
  });
  it("accepts a complete request and enforces field limits", () => {
    expect(serviceRequestError("Library help", "Please help me find calculus notes.")).toBeNull();
    expect(serviceRequestError("x".repeat(141), "Calculus notes")).not.toBeNull();
    expect(serviceRequestError("Library help", "x".repeat(2001))).not.toBeNull();
  });
});