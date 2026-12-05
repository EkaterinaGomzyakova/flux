import React from "react";
import { createRoot } from "react-dom/client";
import { Afisha } from "./site";
import { Profile } from "./profile";
import "./styles.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {location.pathname === "/admin" || location.pathname === "/profile" ? (
      <Profile />
    ) : (
      <Afisha />
    )}
  </React.StrictMode>,
);
