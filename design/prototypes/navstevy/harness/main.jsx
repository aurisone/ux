import React from "react";
import { createRoot } from "react-dom/client";

const versions = {
  v1: () => import("../versions/auris-navstevy-prototyp-v1.jsx"),
  v2: () => import("../versions/auris-navstevy-prototyp-v2.jsx"),
  v3: () => import("../versions/auris-navstevy-prototyp-v3.jsx"),
  v4: () => import("../versions/auris-navstevy-prototyp-v4.jsx"),
  v5: () => import("../versions/auris-navstevy-prototyp-v5.jsx"),
  v6: () => import("../versions/auris-navstevy-prototyp-v6.jsx"),
  v7: () => import("../versions/auris-navstevy-prototyp-v7.jsx"),
  v8: () => import("../versions/auris-navstevy-prototyp-v8.jsx"),
  v9: () => import("../versions/auris-navstevy-prototyp-v9.jsx"),
  v10: () => import("../versions/auris-navstevy-prototyp-v10.jsx"),
  v11: () => import("../versions/auris-navstevy-prototyp-v11.jsx"),
};

const requested = new URLSearchParams(location.search).get("v");
const load = versions[requested] ?? versions.v11;

load().then(({ default: Prototype }) => {
  createRoot(document.getElementById("root")).render(<Prototype />);
});
