import type { NSPanelConfig_RoomInfo } from "@/generated/src/proto/protobuf_nspanel";

//One page in a swipeable sequence of entity or scene pages.
//roomId is null for global (all rooms) scene pages.
export type PageRef = { roomId: number | null; index: number; pageId: number };

//All pages of all rooms, in config order: room 1 page 0, room 1 page 1, room 2
//page 0, ... Rooms without pages are skipped. Swiping past the last page of a
//room continues into the next room (like the panel firmware).
export function buildRoomSequence(
  roomInfos: NSPanelConfig_RoomInfo[],
  pages: "entityPageIds" | "scenePageIds",
): PageRef[] {
  return roomInfos.flatMap((room) =>
    room[pages].map((pageId, index) => ({
      roomId: room.roomId,
      index,
      pageId,
    })),
  );
}

//Global scene pages belong to no room.
export function buildGlobalSequence(pageIds: number[]): PageRef[] {
  return pageIds.map((pageId, index) => ({ roomId: null, index, pageId }));
}

//Position of (roomId, index) in the sequence, or -1 if it isn't there.
export function findPosition(
  sequence: PageRef[],
  roomId: number | null,
  index: number,
): number {
  return sequence.findIndex(
    (page) => page.roomId === roomId && page.index === index,
  );
}

//Previous and next position, wrapping around at both ends.
export function neighbours(length: number, position: number) {
  return {
    prev: position === 0 ? length - 1 : position - 1,
    next: position === length - 1 ? 0 : position + 1,
  };
}
