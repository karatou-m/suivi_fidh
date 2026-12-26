import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Suivi Hifdh",
    short_name: "Hifdh",
    description: "Carnet personnel de mémorisation et de révision du Coran.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#f8f4ea",
    theme_color: "#f8f4ea",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icones/icone-masque-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
