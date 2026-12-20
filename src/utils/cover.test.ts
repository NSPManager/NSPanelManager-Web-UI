import { describe, expect, it } from "vitest";
import {
  NSPanelEntityState_Cover,
  NSPanelEntityState_Cover_CoverState as CoverState,
} from "@/generated/src/proto/protobuf_nspanel_entity";
import {
  canSwitchCoverAxis,
  coverAxisControls,
  coverStateText,
  defaultCoverAxis,
} from "./cover";

const cover = (fields: Partial<NSPanelEntityState_Cover>) =>
  NSPanelEntityState_Cover.create(fields);

describe("coverAxisControls", () => {
  it("offers open and close when the cover can only set its position", () => {
    const controls = coverAxisControls(
      cover({ canSetPosition: true, hasPosition: true, position: 40 }),
      "position",
    );
    expect(controls).toMatchObject({
      canOpen: true,
      canClose: true,
      canStop: false,
      canSetValue: true,
      value: 40,
    });
  });

  it("has no value when the cover doesn't report one", () => {
    expect(
      coverAxisControls(cover({ position: 40 }), "position").value,
    ).toBeUndefined();
  });

  it("reads the tilt fields and tilt presets for the tilt axis", () => {
    const controls = coverAxisControls(
      cover({
        canStopTilt: true,
        hasTiltPosition: true,
        tiltPosition: 30,
        tiltPreset1: 10,
        tiltPreset2: 20,
        tiltPreset3: 90,
        canStop: false,
      }),
      "tilt",
    );
    expect(controls).toMatchObject({
      canStop: true,
      canSetValue: false,
      value: 30,
      presets: [10, 20, 90],
    });
  });
});

describe("axis choice", () => {
  it("starts on tilt only when the position can't be set", () => {
    expect(defaultCoverAxis(cover({ canSetTiltPosition: true }))).toBe("tilt");
    expect(
      defaultCoverAxis(
        cover({ canSetPosition: true, canSetTiltPosition: true }),
      ),
    ).toBe("position");
    expect(defaultCoverAxis(cover({}))).toBe("position");
  });

  it("only offers the switch when both can be set", () => {
    expect(canSwitchCoverAxis(cover({ canSetPosition: true }))).toBe(false);
    expect(
      canSwitchCoverAxis(
        cover({ canSetPosition: true, canSetTiltPosition: true }),
      ),
    ).toBe(true);
  });
});

describe("coverStateText", () => {
  it("adds the position when it is known", () => {
    expect(coverStateText(CoverState.OPENING, 40)).toBe("Opening… 40%");
    expect(coverStateText(CoverState.CLOSED, undefined)).toBe("Closed");
  });
});
