import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  turbopack: {
    root: path.resolve(__dirname),
  },
  // The /help page reads the language's docs/user-guide markdown at request
  // time and its screenshots route reads docs/user-guide/screenshots; make
  // sure those files are in the server trace for deployments.
  outputFileTracingIncludes: {
    "/help": ["./docs/user-guide.md", "./docs/user-guide.vi.md"],
    "/help/screenshots/[file]": ["./docs/user-guide/screenshots/*.png"],
  },
};

export default nextConfig;
