import type { AvatarConfig } from "./avatar";
import { SHIRT_COLORS } from "./avatar";
import Character from "./Character";

/** The app's AvatarBadge: a round portrait, head and shoulders, on a soft shirt-colour ground. */
export default function Badge({ config, size = 48, ring = false, label }: { config: AvatarConfig; size?: number; ring?: boolean; label: string }) {
  const bg = SHIRT_COLORS[config.shirt];
  return (
    <span className={`badge${ring ? " badge--ring" : ""}`} style={{ width: size, height: size, ["--badge" as string]: bg }}>
      <Character config={config} height={size} square crop wide shadow={false} yaw={-0.38} pitch={0.08} label={label} />
    </span>
  );
}
