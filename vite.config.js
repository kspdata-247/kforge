import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Only the mainnet build may be indexed by search engines; every other build (testnet) gets noindex.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const mainnet = (env.VITE_NETWORK || process.env.VITE_NETWORK) === "mainnet";
  return {
    plugins: [
      react(),
      {
        name: "kforge-robots",
        transformIndexHtml(html) {
          return mainnet ? html : html.replace("</head>", '    <meta name="robots" content="noindex, nofollow" />\n  </head>');
        },
      },
    ],
  };
});
