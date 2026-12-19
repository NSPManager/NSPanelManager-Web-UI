import { useLongPress } from "@/hooks/useLongPress";
import { useConfigStore, useRoomsStore, useUIStore } from "@/stores";
import { toggleRoomLights } from "@/services/commands";
import { LightType } from "@/types";
import { useNavigate } from "react-router-dom";
import CeilingLightIcon from "./CeilingLightIcon";
import TableLightIcon from "./TableLightIcon";

interface RoomSelectorItemProps {
  roomId: string;
}

//One row in the room selector list. Lives in its own component so that
//useLongPress is called exactly once per room (hooks can't be called inside .map()).
function RoomSelectorItem({ roomId }: RoomSelectorItemProps) {
  const navigate = useNavigate();
  const setIsOpen = useUIStore((state) => state.setIsRoomSelectorOpen);
  const lockPointerEvents = useUIStore((state) => state.lockPointerEvents);
  const setCurrentRoom = useConfigStore((state) => state.setCurrentRoom);
  const isActive = useConfigStore((state) => state.currentRoomId === roomId);
  const room = useRoomsStore((state) => state.rooms[roomId]);

  const selectRoomButtonHandlers = useLongPress({
    onShortPress: () => {
      setCurrentRoom(roomId);
      setIsOpen(false);
    },
    onLongPress: () => {
      setCurrentRoom(roomId);
      setIsOpen(false);
      lockPointerEvents();
      navigate("/webapp/roompage");
    },
  });

  //The light buttons sit inside the row, which has long-press handlers on
  //mouse/touch down AND up. Stop all of them at the button, otherwise:
  // - mouse: the row sees a "short press", selects the room and closes the
  //   dialog before the button's click fires.
  // - touch: useLongPress calls preventDefault() on touchend, which tells the
  //   browser not to turn the tap into a click at all.
  const stopRowPress = (e: React.MouseEvent | React.TouchEvent) =>
    e.stopPropagation();
  const isolateFromRowPress = {
    onMouseDown: stopRowPress,
    onMouseUp: stopRowPress,
    onTouchStart: stopRowPress,
    onTouchEnd: stopRowPress,
  };

  if (!room) return null; // Safety check

  return (
    <div
      {...selectRoomButtonHandlers}
      className={`flex h-[55px] md:h-[80px] justify-between items-center p-1 pl-2 md:p-2 md:pl-4 rounded-md transition-all duration-100 transform cursor-pointer ${
        isActive ? "bg-[#ffc101]" : "bg-black/70 hover:bg-black/50"
      }`}
    >
      {room.name}
      <div className="flex h-full items-center gap-2">
        <button
          {...isolateFromRowPress}
          onClick={(e) => {
            e.stopPropagation();
            toggleRoomLights(LightType.CEILING, roomId);
          }}
          className={`flex h-full aspect-square rounded-md p-2 items-center justify-center cursor-pointer  border-1 border-white/30 ${
            isActive ? "bg-[#5c7852] hover:bg-[#5c7852]/90" : "hover:bg-white/10"
          }`}
        >
          <CeilingLightIcon
            isOn={room.numCeilingLightsOn > 0}
            className="h-full w-auto"
          />
        </button>
        <button
          {...isolateFromRowPress}
          onClick={(e) => {
            e.stopPropagation();
            toggleRoomLights(LightType.TABLE, roomId);
          }}
          className={`flex h-full aspect-square rounded-md p-2 items-center justify-center cursor-pointer  border-1 border-white/30 ${
            isActive ? "bg-[#5c7852] hover:bg-[#5c7852]/90" : "hover:bg-white/10"
          }`}
        >
          <TableLightIcon
            isOn={room.numTableLightsOn > 0}
            className="h-full w-auto"
          />
        </button>
      </div>
    </div>
  );
}

export default RoomSelectorItem;
