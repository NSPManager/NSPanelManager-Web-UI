import { beforeEach, describe, expect, it } from "vitest";
import { NSPanelConfig } from "@/generated/src/proto/protobuf_nspanel";
import { useConfigStore } from "./useConfigStore";

//Three rooms in config order 10 → 20 → 30, default room 20.
const config = NSPanelConfig.create({
  defaultRoom: 20,
  roomInfos: [{ roomId: 10 }, { roomId: 20 }, { roomId: 30 }],
});

describe("useConfigStore room navigation", () => {
  beforeEach(() => {
    useConfigStore.getState().setConfig(config);
  });

  it("setConfig takes room order from config and starts in the default room", () => {
    const state = useConfigStore.getState();
    expect(state.roomOrder).toEqual(["10", "20", "30"]);
    expect(state.currentRoomId).toBe("20");
    expect(state.isLoaded).toBe(true);
  });

  it("nextRoom moves forward and wraps from last to first", () => {
    const { nextRoom } = useConfigStore.getState();
    nextRoom();
    expect(useConfigStore.getState().currentRoomId).toBe("30");
    nextRoom();
    expect(useConfigStore.getState().currentRoomId).toBe("10");
    expect(useConfigStore.getState().roomChangeDirection).toBe("NEXT");
  });

  it("prevRoom moves backward and wraps from first to last", () => {
    const { prevRoom, setCurrentRoom } = useConfigStore.getState();
    setCurrentRoom("10");
    prevRoom();
    expect(useConfigStore.getState().currentRoomId).toBe("30");
    expect(useConfigStore.getState().roomChangeDirection).toBe("PREV");
  });

  it("setCurrentRoom and setDefaultRoom reset direction to DIRECT", () => {
    const { prevRoom, setCurrentRoom, setDefaultRoom } =
      useConfigStore.getState();
    prevRoom();
    setCurrentRoom("30");
    expect(useConfigStore.getState().roomChangeDirection).toBe("DIRECT");

    prevRoom();
    setDefaultRoom();
    expect(useConfigStore.getState().currentRoomId).toBe("20");
    expect(useConfigStore.getState().roomChangeDirection).toBe("DIRECT");
  });
});
