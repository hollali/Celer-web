import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Celer - Fast. Safe. Ghanaian.",
    short_name: "Celer",
    description: "Ride-hailing for Ghana",
    start_url: "/home",
    display: "standalone",
    background_color: "#F6F8FA",
    theme_color: "#0286FF",
    icons: [
      {
        src: "/celer-favicon.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}
