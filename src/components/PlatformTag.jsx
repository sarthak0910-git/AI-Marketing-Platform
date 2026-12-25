import { networks } from "../data/mockData";


export default function PlatformTag({ platform, platformColors, platformIcons }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 11, padding: "3px 8px", borderRadius: 20, background: platformColors[platform] + "22", color: platformColors[platform], fontWeight: 600 }}>
      {platformIcons[platform]} {networks[platform] || platform}
    </span>
  );
}
