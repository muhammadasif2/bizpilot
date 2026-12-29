import { writeFile } from "node:fs/promises";
import { ImageResponse } from "next/og";

const icon = new ImageResponse(
  <div
    style={{
      width: "100%",
      height: "100%",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#7c6cf2",
      color: "#fff",
      fontSize: 620,
      borderRadius: 220,
    }}
  >
    B
  </div>,
  { width: 1024, height: 1024 },
);
await writeFile("desktop/icon.png", Buffer.from(await icon.arrayBuffer()));
