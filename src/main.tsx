import React from "react";
import { createRoot } from "react-dom/client";
import { Afisha } from "./site";
import { Profile } from "./profile";
import { Organizers } from "./organizers";
import "./design-system.css";
import "./styles.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {location.pathname === "/admin" || location.pathname === "/profile" ? (
      <Profile />
    ) : location.pathname === "/organizers" ? (
      <Organizers />
    ) : (
      <Afisha />
    )}
  </React.StrictMode>,
);
