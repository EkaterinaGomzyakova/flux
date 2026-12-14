import React from "react";
import { createRoot } from "react-dom/client";
import { Afisha } from "./site";
import { Profile } from "./profile";
import { Organizers } from "./organizers";
import { Admin } from "./admin";
import { Collections } from "./collections";
import { Home } from "./home";
import { Privacy } from "./privacy";
import "./design-system.css";
import "./styles.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {location.pathname === "/privacy" ? <Privacy /> : location.pathname === "/" ? <Home /> : location.pathname.startsWith("/collections") ? <Collections /> : location.pathname === "/suggest" ? (
      <Admin proposal />
    ) : location.pathname === "/admin" || location.pathname === "/profile" || location.pathname === "/settings" ? (
      <Profile />
    ) : location.pathname === "/organizers" ? (
      <Organizers />
    ) : (
      <Afisha />
    )}
  </React.StrictMode>,
);
