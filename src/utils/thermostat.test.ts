import { describe, expect, it } from "vitest";
import { formatTemperature, stepSetpoint } from "./thermostat";

describe("stepSetpoint", () => {
  it("steps up and down by the step size", () => {
    expect(stepSetpoint(21, 0.5, 1)).toBe(21.5);
    expect(stepSetpoint(21, 0.5, -1)).toBe(20.5);
  });
  it("doesn't build up float errors", () => {
    let value = 20;
    for (let i = 0; i < 3; i++) value = stepSetpoint(value, 0.1, 1);
    expect(value).toBe(20.3);
  });
  it("snaps an off-grid value onto the step grid", () => {
    expect(stepSetpoint(21.3, 0.5, 1)).toBe(22);
  });
  it("uses 0.5 when the step size is missing", () => {
    expect(stepSetpoint(21, 0, 1)).toBe(21.5);
  });
});

describe("formatTemperature", () => {
  it("shows one decimal and a degree sign", () => {
    expect(formatTemperature(21)).toBe("21.0°");
  });
  it("shows a dash without a value", () => {
    expect(formatTemperature(undefined)).toBe("–");
  });
});
