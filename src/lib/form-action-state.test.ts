import { describe, expect, it } from "vitest";
import { toFormActionError, FormFeedbackError } from "./form-action-state";

describe("form error boundary", () => {
  it("exposes deliberate feedback and hides database errors", () => {
    const fallback = "No se pudo guardar.";
    expect(toFormActionError(new Error("Failed query: private data"), fallback).message).toBe(fallback);
    expect(toFormActionError(new FormFeedbackError("No quedan cupos."), fallback).message).toBe("No quedan cupos.");
  });
});
