import type { NextConfig } from "next";

const cfg: NextConfig = {
  serverExternalPackages: ["better-sqlite3", "pg"],
};

export default cfg;
