import { describe, expect, it } from "vitest";
import type { IMessage } from "@stomp/stompjs";
import { NSPanelRoomStatus } from "@/generated/src/proto/protobuf_nspanel";
import {
  NSPanelEntityState,
  NSPanelEntityState_Cover_CoverState,
} from "@/generated/src/proto/protobuf_nspanel_entity";
import { convertProtbuf } from "./protoService";

//The manager sends protobuf bytes as a base64 string in the STOMP body.
function stompMessageFrom(bytes: Uint8Array): IMessage {
  const body = btoa(String.fromCharCode(...bytes));
  return { body } as IMessage;
}

describe("convertProtbuf", () => {
  it("decodes a base64 protobuf body into the message object", () => {
    const room = NSPanelRoomStatus.create({
      id: 3,
      name: "Kitchen",
      averageDimLevel: 42,
      numCeilingLightsOn: 2,
      entityPageIds: [7, 8],
    });
    const message = stompMessageFrom(NSPanelRoomStatus.encode(room).finish());

    const decoded = convertProtbuf<NSPanelRoomStatus>(
      message,
      "NSPanelRoomStatus",
    );

    expect(decoded).toEqual(room);
  });

  it("decodes a devel-only entity state (cover)", () => {
    const state = NSPanelEntityState.create({
      cover: {
        coverId: 4,
        name: "Living room blinds",
        state: NSPanelEntityState_Cover_CoverState.OPENING,
        hasPosition: true,
        position: 35,
        canSetPosition: true,
        deviceClass: "blind",
      },
    });
    const message = stompMessageFrom(NSPanelEntityState.encode(state).finish());

    expect(
      convertProtbuf<NSPanelEntityState>(message, "NSPanelEntityState"),
    ).toEqual(state);
  });

  it("returns undefined for an empty body", () => {
    expect(
      convertProtbuf({ body: "" } as IMessage, "NSPanelRoomStatus"),
    ).toBeUndefined();
  });
});
