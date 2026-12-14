import { defineConfig } from "vite";
// The website lives in the frontend folder
export default defineConfig({
  root: "frontend",
  build: { outDir: "../dist", emptyOutDir: true },
});
