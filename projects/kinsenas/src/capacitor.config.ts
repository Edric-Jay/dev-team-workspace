import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "app.kinsenas",
  appName: "Kinsenas",
  webDir: "out",
  android: {
    backgroundColor: "#f5f6f8",
  },
  plugins: {
    SystemBars: {
      insetsHandling: "native",
      style: "DEFAULT",
    },
  },
};

export default config;
