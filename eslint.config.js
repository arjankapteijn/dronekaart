import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
  globalIgnores(["public/vendor/"]),
  { files: ["**/*.js"], extends: [js.configs.recommended], languageOptions: { globals: globals.node } },
  { files: ["public/**/*.js"], languageOptions: { globals: globals.browser } },
  { files: ["public/sw.js"], languageOptions: { globals: globals.serviceworker } },
  // Browsertests draaien deels in Node en deels in de pagina.
  { files: ["test/browser/**/*.js"], languageOptions: { globals: globals.browser } },
]);
