import nextVitals from "eslint-config-next/core-web-vitals";
import nextTypeScript from "eslint-config-next/typescript";

// Build config array first to avoid anonymous default export warnings.
const config = [...nextVitals, ...nextTypeScript];

// Relax React compiler rule that is too strict for fetch-on-mount data loading patterns.
config.push({
  rules: {
    "react-hooks/set-state-in-effect": "off",
  },
});

// Export merged Next.js and TypeScript lint rules.
export default config;
