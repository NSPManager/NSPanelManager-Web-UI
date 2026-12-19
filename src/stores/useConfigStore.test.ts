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
  });

  it("setCurrentRoom sets room and entity page index (default first page)", () => {
    const { setCurrentRoom } = useConfigStore.getState();
    setCurrentRoom("30", 2);
    expect(useConfigStore.getState()).toMatchObject({
      currentRoomId: "30",
      currentEntityPageIndex: 2,
    });
    setCurrentRoom("10");
    expect(useConfigStore.getState().currentEntityPageIndex).toBe(0);
  });

  //Regression: the room page looks up (room, page index). A page index left
  //over from the previous room may not exist in the new room.
  it.each([
    ["nextRoom", () => useConfigStore.getState().nextRoom()],
    ["setDefaultRoom", () => useConfigStore.getState().setDefaultRoom()],
    ["setConfig", () => useConfigStore.getState().setConfig(config)],
  ])("%s resets the entity and scene page index to the first page", (_, changeRoom) => {
    useConfigStore.getState().setCurrentRoom("10", 3);
    useConfigStore.setState({ currentScenePageIndex: 2 });
    changeRoom();
    expect(useConfigStore.getState()).toMatchObject({
      currentEntityPageIndex: 0,
      currentScenePageIndex: 0,
    });
  });

  it("setCurrentScenePage in the same room keeps the entity page", () => {
    useConfigStore.getState().setCurrentRoom("10", 3);
    useConfigStore.getState().setCurrentScenePage("10", 1);
    expect(useConfigStore.getState()).toMatchObject({
      currentScenePageIndex: 1,
      currentEntityPageIndex: 3,
    });
  });

  it("setCurrentScenePage sets room and scene page, resets entity page", () => {
    useConfigStore.getState().setCurrentRoom("10", 3);
    useConfigStore.getState().setCurrentScenePage("30", 1);
    expect(useConfigStore.getState()).toMatchObject({
      currentRoomId: "30",
      currentScenePageIndex: 1,
      currentEntityPageIndex: 0,
    });
  });
});
