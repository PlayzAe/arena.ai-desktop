import React from "react";
import { createRoot } from "react-dom/client";
import { App, Broken, Installer, MarkBoard, Starting } from "./kit";

/* Opens the whole app. To look at one screen: index.html?screen=code&theme=cherry, or ?view=Installer&kind=upgrade */
const { view, ...q }: any = { ...Object.fromEntries(new URLSearchParams(location.search)), ...(window as any).VIEW }; // the Windows installer sets VIEW
const View: any = ({ Broken, Installer, MarkBoard, Starting } as any)[view] || App;
createRoot(document.getElementById("root")!).render(<View screen="launch" {...q} />);
