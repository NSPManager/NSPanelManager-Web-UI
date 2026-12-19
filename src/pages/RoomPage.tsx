import { useConfigStore, useEntityPagesStore } from "@/stores";
import { useNavigate } from "react-router-dom";
import { EntityGrid, PageCarousel } from "@/components";
import LoadingPage from "./LoadingPage";
import {
  buildRoomSequence,
  findPosition,
  type PageRef,
} from "@/utils/pageSequence";

//Room page: swipe through the entity pages of all rooms in config order.
//The position on screen is useConfigStore's currentRoomId +
//currentEntityPageIndex, so other pages can choose where the room page opens.
function RoomPage() {
  const navigate = useNavigate();

  const currentRoomId = useConfigStore((state) => state.currentRoomId);
  const currentEntityPageIndex = useConfigStore(
    (state) => state.currentEntityPageIndex,
  );
  const roomInfos = useConfigStore((state) => state.config?.roomInfos);
  const setCurrentRoom = useConfigStore((state) => state.setCurrentRoom);

  const sequence = buildRoomSequence(roomInfos || [], "entityPageIds");
  const currentIndex = findPosition(
    sequence,
    Number(currentRoomId),
    currentEntityPageIndex,
  );

  const currentEntityPageId = sequence[currentIndex]?.pageId;
  const headerText = useEntityPagesStore(
    (state) => state.entityPages[currentEntityPageId]?.headerText,
  );

  function changeEntityPage(target: PageRef) {
    setCurrentRoom(String(target.roomId), target.index);
  }

  if (!sequence[currentIndex]) return <LoadingPage />;

  return (
    <PageCarousel
      sequence={sequence}
      currentIndex={currentIndex}
      headerText={headerText}
      onChange={changeEntityPage}
      onBack={() => navigate("/webapp/")}
      renderPage={(pageId) => <EntityGrid EntityPageId={pageId} />}
    />
  );
}

export default RoomPage;
