import kitchen from "@/assets/images/backgrounds/kitchen.jpg";
import entryway from "@/assets/images/backgrounds/entryway.jpg";
import livingroom from "@/assets/images/backgrounds/livingroom.jpg";
import office from "@/assets/images/backgrounds/office.jpg";
import screensaver from "@/assets/images/backgrounds/screensaver.jpg";
import bg from "@/assets/images/jeremy-bishop-G9i_plbfDgk-unsplash.jpg"; // or url(/webapp/background.jpg) if it's in public/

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

  if (!import.meta.env.DEV) return bg;
  return wanted ?? lastImage;
}

export default useBackgroundImage;
