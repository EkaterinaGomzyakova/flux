import React from "react";
import { createRoot } from "react-dom/client";
import { Afisha } from "./site";
import { Admin } from "./admin";
import "./styles.css";
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {location.pathname === "/admin" ? <Admin /> : <Afisha />}
  </React.StrictMode>,
);
