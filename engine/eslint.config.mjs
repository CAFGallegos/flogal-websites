import { FlatCompat } from "@eslint/eslintrc";
import { fileURLToPath } from "node:url";

const compat = new FlatCompat({ baseDirectory: fileURLToPath(new URL(".", import.meta.url)) });

const config = [
  { ignores: [".next/**", "node_modules/**", "public/**", "test-results/**", "playwright-report/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Templates link with plain <a>: full page loads keep attribution server side.
      "@next/next/no-html-link-for-pages": "off",
      // Stylesheet order is fixed by the design standard (section 8.1), so the layout links them by hand.
      "@next/next/no-css-tags": "off",
      "@next/next/no-img-element": "off",
    },
  },
];

export default config;
