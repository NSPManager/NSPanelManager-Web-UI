import type { NSPanelRoomEntitiesPage_EntitySlot } from "@/generated/src/proto/protobuf_nspanel";
import { useHoldToConfirm } from "@/hooks/useHoldToConfirm";
import { activateScene, saveScene } from "@/services/commands";
import { useScenePagesStore } from "@/stores";
import { cardBg, cardBorderShadow } from "@/styles";
import { Save, Sparkles } from "lucide-react";
import { useState } from "react";

interface Props {
  scenePageId: number;
  //Called after a scene was saved, so the page can show "Scene saved".
  onSaved: () => void;
}

//The slots of one scene page, laid out like EntityGrid (4, 8 or 12 slots).
function SceneGrid({ scenePageId, onSaved }: Props) {
  const scenePage = useScenePagesStore(
    (state) => state.scenePages[scenePageId],
  );
  const totalSlots = scenePage?.pageType || 8;

  const sceneBySlot = new Map<number, NSPanelRoomEntitiesPage_EntitySlot>();
  for (const scene of scenePage?.entities ?? []) {
    sceneBySlot.set(scene.roomViewPosition, scene);
  }

  return (
    <div
      className={`grid grid-cols-2 h-full gap-1 md:gap-2 ${totalSlots === 4 ? "grid-rows-2" : totalSlots === 8 ? "grid-rows-4" : "grid-rows-6"}`}
    >
      {Array.from({ length: totalSlots }, (_, slot) => (
        <SceneSlot
          key={slot}
          scenePageId={scenePageId}
          slot={slot}
          scene={sceneBySlot.get(slot)}
          compact={totalSlots !== 4}
          onSaved={onSaved}
        />
      ))}
    </div>
  );
}

interface SlotProps {
  scenePageId: number;
  slot: number;
  scene: NSPanelRoomEntitiesPage_EntitySlot | undefined;
  //8 and 12 slot pages: name and save button side by side, 4: stacked.
  compact: boolean;
  onSaved: () => void;
}

//One scene card: tap to activate. Scenes that can be saved (NSPanelManager
//scenes, not Home Assistant/openHAB ones) get a save button: hold it 3 s.
//Its own component because useHoldToConfirm must be called once per slot.
function SceneSlot({ scenePageId, slot, scene, compact, onSaved }: SlotProps) {
  const [justActivated, setJustActivated] = useState(false);
  const hold = useHoldToConfirm(() => {
    saveScene(scenePageId, slot);
    onSaved();
  });

  if (!scene) {
    return (
      <div className={`${cardBg} border ${cardBorderShadow} rounded-xl`} />
    );
  }

  function activate() {
    activateScene(scenePageId, slot);
    //Short highlight as feedback: a scene has no on/off state to show.
    setJustActivated(true);
    setTimeout(() => setJustActivated(false), 600);
  }

  return (
    <div
      className={`relative grid overflow-hidden border ${cardBorderShadow} ${compact ? "grid-cols-[1fr_2px_70px] md:grid-cols-[1fr_2px_100px]" : "grid-rows-[1fr_2px_1fr]"} items-center rounded-xl`}
    >
      <button
        onClick={activate}
        className={`relative flex h-full min-w-0 ${justActivated ? "bg-[#ffc101]/40" : cardBg} items-center ${compact ? "justify-start rounded-l-xl px-3" : "justify-center rounded-t-xl"} ${scene.canSaveScene ? "" : compact ? "col-span-3 rounded-r-xl" : "row-span-3 rounded-b-xl"} md:text-xl short:max-md:text-sm leading-tight select-none cursor-pointer active:opacity-60 duration-200 transition-all`}
      >
        <span className="min-w-0 short:truncate">{scene.name}</span>
        <div className="absolute top-2 left-2 md:top-3 md:left-3 short:static short:order-first short:mr-2">
          <Sparkles size={18} />
        </div>
      </button>
      {scene.canSaveScene && (
        <>
          <div
            className={`grid ${compact ? "grid-rows-[1fr_60%_1fr]" : "grid-cols-[1fr_60%_1fr]"} h-full`}
          >
            <div className={cardBg}></div>
            <div className="bg-transparent"></div>
            <div className={cardBg}></div>
          </div>
          <button
            data-no-swipe
            {...hold.handlers}
            aria-label={`Hold to save ${scene.name}`}
            style={{ touchAction: "none" }}
            className={`flex h-full ${cardBg} justify-center items-center ${compact ? "rounded-r-xl" : "rounded-b-xl"} select-none cursor-pointer ${hold.progress > 0 ? "text-[#ffc101]" : ""}`}
          >
            <Save size={22} />
          </button>
        </>
      )}
      {/* Save progress: fills along the bottom of the card while holding. */}
      {hold.progress > 0 && (
        <div
          className="absolute left-0 bottom-0 h-1 bg-[#ffc101]"
          style={{ width: `${hold.progress * 100}%` }}
        />
      )}
    </div>
  );
}

export default SceneGrid;
