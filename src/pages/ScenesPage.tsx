import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageCarousel, SceneGrid } from "@/components";
import { useConfigStore, useScenePagesStore, useUIStore } from "@/stores";
import { cardBg } from "@/styles";
import {
  buildGlobalSequence,
  buildRoomSequence,
  findPosition,
  type PageRef,
} from "@/utils/pageSequence";

const SAVED_MESSAGE_MS = 1000;

//Scenes page, opened from the main page's scenes button.
//- "Room" mode: the scene pages of all rooms (starting in the current room).
//  Swiping past a room's last scene page goes to the next room's scenes and
//  makes that room current, like the panel firmware.
//- "All" mode: the global scene pages (scenes for the whole house).
function ScenesPage() {
  const navigate = useNavigate();
  const isGlobal = useUIStore((state) => state.mainPageMode === "allLights");

  const roomInfos = useConfigStore((state) => state.config?.roomInfos);
  const globalPageIds = useConfigStore(
    (state) => state.config?.globalSceneEntityPageIds,
  );
  const currentRoomId = useConfigStore((state) => state.currentRoomId);
  const currentScenePageIndex = useConfigStore(
    (state) => state.currentScenePageIndex,
  );
  const setCurrentScenePage = useConfigStore(
    (state) => state.setCurrentScenePage,
  );
  //Global scenes belong to no room, so their position is kept here.
  const [globalIndex, setGlobalIndex] = useState(0);

  const sequence = isGlobal
    ? buildGlobalSequence(globalPageIds ?? [])
    : buildRoomSequence(roomInfos ?? [], "scenePageIds");
  const currentIndex = isGlobal
    ? findPosition(sequence, null, globalIndex)
    : findPosition(sequence, Number(currentRoomId), currentScenePageIndex);

  const currentPageId = sequence[currentIndex]?.pageId;
  const headerText = useScenePagesStore(
    (state) => state.scenePages[currentPageId]?.headerText,
  );

  //"Scene saved" replaces the header for a second, like on the panel.
  const [showSaved, setShowSaved] = useState(false);
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(savedTimer.current), []);
  function onSaved() {
    setShowSaved(true);
    clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(
      () => setShowSaved(false),
      SAVED_MESSAGE_MS,
    );
  }

  function changeScenePage(target: PageRef) {
    if (target.roomId === null) setGlobalIndex(target.index);
    else setCurrentScenePage(String(target.roomId), target.index);
  }

  const goBack = () => navigate("/webapp/mainpage");

  //The main page's button is disabled without scenes, but a new config
  //could still remove them while this page is open.
  if (currentIndex === -1) {
    return (
      <div className="flex h-full w-full items-center justify-center p-4">
        <button
          onClick={goBack}
          className={`${cardBg} rounded-xl p-5 select-none cursor-pointer`}
        >
          No scenes {isGlobal ? "for all rooms" : "in this room"}. Back
        </button>
      </div>
    );
  }

  return (
    <PageCarousel
      sequence={sequence}
      currentIndex={currentIndex}
      headerText={showSaved ? "Scene saved" : headerText}
      onChange={changeScenePage}
      onBack={goBack}
      renderPage={(pageId) => (
        <SceneGrid scenePageId={pageId} onSaved={onSaved} />
      )}
    />
  );
}

export default ScenesPage;
