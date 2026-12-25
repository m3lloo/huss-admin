import { motion } from "motion/react";
import type { RefObject } from "react";
import type { AvatarConfig } from "../character/avatar";
import Character, { type Live } from "../character/Character";
import { ADVANCE, GLYPH_ROWS } from "../logic/blocks";
import Blocks from "./Blocks";
import { EASE_OUT } from "./ui";

/** Someone standing on one letter of a word, `at` so many blocks from its left. */
interface Stander { config: AvatarConfig; letter: number; at: number; yaw: number }

/** A word of blocks with people who land on it once it stands. `unit` is the size of one block in px. */
export default function Letters({ text, unit, cast, lives, turn = 0 }: { text: string; unit: number; cast: Stander[]; lives: RefObject<Live[]>; turn?: number }) {
  const tall = Math.round(unit * 3.6);
  const landed = text.length * 0.11 + 0.4;
  return (
    <div className="letters" aria-hidden="true">
      <Blocks text={text} height={unit * GLYPH_ROWS} />
      {cast.map(({ config, letter, at, yaw }, i) => (
        <motion.span key={letter} style={{ left: (letter * ADVANCE + at) * unit, bottom: GLYPH_ROWS * unit - tall * 0.09, marginLeft: tall * -0.36 }}
          initial={{ opacity: 0, y: -60 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: landed + i * 0.12, duration: 0.4, ease: EASE_OUT }}>
          <Character config={config} height={tall} live={{ current: lives.current[i] }} yaw={yaw + turn * Math.PI} label="" />
        </motion.span>
      ))}
    </div>
  );
}
