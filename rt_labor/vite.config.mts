import { singleFileFirmwareAssetPlugin } from "@klaus-liebler/vite-firmware-single-file";
import { defineConfig } from "vite";

// Ergebnis ist eine einzige dist/index.html: lässt sich per Doppelklick öffnen, in ILIAS hochladen
// oder auf einen beliebigen Webserver legen.
export default defineConfig({
  base: "./",
  plugins: [singleFileFirmwareAssetPlugin("index.html.br")],
  build: { target: "es2022", cssCodeSplit: false, modulePreload: false },
  server: { host: "localhost", port: 5180, fs: { allow: [".", "../../npm-packages"] } },
});
