import { describe, expect, it } from "vitest";
import { NSPanelConfig_RoomInfo } from "@/generated/src/proto/protobuf_nspanel";
import {
  buildGlobalSequence,
  buildRoomSequence,
  findPosition,
  neighbours,
} from "./pageSequence";

const roomInfos = [
  NSPanelConfig_RoomInfo.create({
    roomId: 1,
    entityPageIds: [10, 11],
    scenePageIds: [20],
  }),
  NSPanelConfig_RoomInfo.create({ roomId: 2, entityPageIds: [12] }), // no scenes
  NSPanelConfig_RoomInfo.create({
    roomId: 3,
    entityPageIds: [],
    scenePageIds: [21, 22],
  }),
];

describe("buildRoomSequence", () => {
  it("lists entity pages of all rooms in config order", () => {
    expect(buildRoomSequence(roomInfos, "entityPageIds")).toEqual([
      { roomId: 1, index: 0, pageId: 10 },
      { roomId: 1, index: 1, pageId: 11 },
      { roomId: 2, index: 0, pageId: 12 },
    ]);
  });

  it("lists scene pages and skips rooms without scenes", () => {
    expect(buildRoomSequence(roomInfos, "scenePageIds")).toEqual([
      { roomId: 1, index: 0, pageId: 20 },
      { roomId: 3, index: 0, pageId: 21 },
      { roomId: 3, index: 1, pageId: 22 },
    ]);
  });
});

describe("buildGlobalSequence", () => {
  it("makes room-less refs", () => {
    expect(buildGlobalSequence([30, 31])).toEqual([
      { roomId: null, index: 0, pageId: 30 },
      { roomId: null, index: 1, pageId: 31 },
    ]);
  });
});

describe("findPosition", () => {
  const sequence = buildRoomSequence(roomInfos, "scenePageIds");
  it("finds a room's page", () => {
    expect(findPosition(sequence, 3, 1)).toBe(2);
  });
  it("returns -1 for a room without that page", () => {
    expect(findPosition(sequence, 2, 0)).toBe(-1);
  });
});

describe("neighbours", () => {
  it("wraps around at both ends", () => {
    expect(neighbours(3, 0)).toEqual({ prev: 2, next: 1 });
    expect(neighbours(3, 2)).toEqual({ prev: 1, next: 0 });
  });
  it("points to itself with a single page", () => {
    expect(neighbours(1, 0)).toEqual({ prev: 0, next: 0 });
  });
});
