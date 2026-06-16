import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts", "src/cli/view.ts"],
  format: ["esm"],
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  target: "node18",
});
