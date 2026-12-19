import kitchen from "@/assets/images/backgrounds/kitchen.jpg";
import entryway from "@/assets/images/backgrounds/entryway.jpg";
import livingroom from "@/assets/images/backgrounds/livingroom.jpg";
import office from "@/assets/images/backgrounds/office.jpg";
import screensaver from "@/assets/images/backgrounds/screensaver.jpg";
import bg from "@/assets/images/jeremy-bishop-G9i_plbfDgk-unsplash.jpg"; // or url(/webapp/background.jpg) if it's in public/

//On/off switch for per-room background photos. Off for now: the photos and
//room ids below are test data that don't match the owner's rooms. With it off,
//every page (in dev and in the built app) uses the default background `bg`.
//Future: let the user pick photos per room instead of hard-coding ids.
const ROOM_BACKGROUNDS_ENABLED = false;

const ROOM_IMAGES: Record<string, string> = {
  2: kitchen,
  3: livingroom,
  5: entryway,
  7: office,
};

const SCREENSAVER_IMAGE = screensaver;

import { useConfigStore } from "@/stores";
import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

function useBackgroundImage() {
  const { pathname } = useLocation();
  const currentRoomId = useConfigStore((state) => state.currentRoomId);
  //Last image shown, so a briefly missing room id doesn't flash the default.
  const [lastImage, setLastImage] = useState<string>(bg);

  useEffect(() => {
    if (!ROOM_BACKGROUNDS_ENABLED) return; // nothing to preload
    Object.values(ROOM_IMAGES).forEach((url) => {
      const img = new Image();
      img.src = url;
    });
    const img = new Image();
    img.src = SCREENSAVER_IMAGE;
  }, []);

  // a missing id means "no change yet" (null), not "go back to the default"
  const wanted =
    pathname === "/webapp/screensaver"
      ? SCREENSAVER_IMAGE
      : currentRoomId == null
        ? null
        : (ROOM_IMAGES[currentRoomId] ?? bg);

  //Remember it (adjusted during render, guarded so it only sets on a change)
  if (wanted !== null && wanted !== lastImage) setLastImage(wanted);

  if (!ROOM_BACKGROUNDS_ENABLED) return bg;
  return wanted ?? lastImage;
}

export default useBackgroundImage;
