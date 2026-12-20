import type { RouteObject } from "react-router-dom";
import {
  CoverPage,
  DropDownPage,
  LightPage,
  LoadingPage,
  MainPage,
  RoomPage,
  ScenesPage,
  ScreenSaverPage,
  ThermostatPage,
} from "./pages";

//The app's pages. Used by router.tsx and by Screen (SwipeStack renders a page
//for any path with useRoutes). Kept apart from router.tsx so Screen doesn't
//import App: App → SwipeStack → Screen → routes (no cycle back to App).
export const pageRoutes: RouteObject[] = [
  { index: true, element: <LoadingPage /> },
  { path: "mainpage", element: <MainPage /> },
  { path: "roompage", element: <RoomPage /> },
  { path: "scenespage", element: <ScenesPage /> },
  { path: "lightpage/:id", element: <LightPage /> },
  { path: "thermostatpage/:id", element: <ThermostatPage /> },
  { path: "coverpage/:id", element: <CoverPage /> },
  { path: "screensaver", element: <ScreenSaverPage /> },
  { path: "dropdown", element: <DropDownPage /> },
];
