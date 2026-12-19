import { createBrowserRouter } from "react-router-dom";
import App from "./App";
import { pageRoutes } from "./routes";

export const router = createBrowserRouter([
  {
    path: "/webapp/*",
    element: <App />,
    children: pageRoutes,
  },
]);
