import { useRoomsStore } from "@/stores";
import { useShallow } from "zustand/shallow";
import RoomSelectorItem from "./RoomSelectorItem";

function RoomSelectorList() {
  //Fetch JUST the string IDs. useShallow handles arrays of primitives perfectly!
  //Each RoomSelectorItem subscribes to its own room data.
  const roomIds = useRoomsStore(
    useShallow((state) => Object.keys(state.rooms)),
  );

  return (
    <>
      {roomIds.map((id) => (
        <RoomSelectorItem key={id} roomId={id} />
      ))}
    </>
  );
}

export default RoomSelectorList;
