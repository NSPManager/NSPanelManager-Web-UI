import { describe, expect, it } from "vitest";
import { cycleOption, formatTemperature, stepSetpoint } from "./thermostat";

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

describe("cycleOption", () => {
  const modes = ["off", "heat", "cool"];
  it("steps forward and back, wrapping around", () => {
    expect(cycleOption(modes, "heat", 1)).toBe("cool");
    expect(cycleOption(modes, "cool", 1)).toBe("off");
    expect(cycleOption(modes, "off", -1)).toBe("cool");
  });
  it("starts at an end when the current value is unknown", () => {
    expect(cycleOption(modes, "", 1)).toBe("off");
    expect(cycleOption(modes, "", -1)).toBe("cool");
  });
  it("returns undefined without values", () => {
    expect(cycleOption([], "off", 1)).toBeUndefined();
  });
});
