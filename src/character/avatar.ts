/* Port of lib/domain/models/avatar_config.dart. Same palettes, same names, same index meanings. */

export interface AvatarConfig {
  skin: number; hair: number; hairColor: number; shirt: number; pants: number;
  /** Every accessory worn, by index. (The app stores a bitmask, but its bit 40 does not fit JavaScript's 32-bit operators.) */
  accessories: readonly number[]; body: number; face: number; top: number; bottom: number; shoes: number;
}

export const DEFAULT_AVATAR: AvatarConfig = {
  skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 0, accessories: [], body: 0, face: 0, top: 0, bottom: 0, shoes: 0,
};

export const wears = (cfg: AvatarConfig, a: number) => cfg.accessories.includes(a);

/** Accessories that sit in the same place, so only one of each can be worn (matches the app). */
export const ACCESSORY_SLOTS = [
  [1, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 22, 25, 27, 29, 30, 36, 39, 40],
  [2, 5, 17, 37], [18], [19, 23, 24, 28], [20, 21, 34], [26], [31], [32], [33, 38], [35],
];

/** Puts an accessory on (taking off whatever was in its slot) or takes it off; 0 takes everything off. */
export function toggleAccessory(cfg: AvatarConfig, a: number): AvatarConfig {
  if (a <= 0) return { ...cfg, accessories: [] };
  if (wears(cfg, a)) return { ...cfg, accessories: cfg.accessories.filter((o) => o !== a) };
  const slot = ACCESSORY_SLOTS.find((s) => s.includes(a)) ?? [];
  return { ...cfg, accessories: [...cfg.accessories.filter((o) => !slot.includes(o)), a] };
}

export const SKIN_TONES = ["#FFDCB5", "#F6C79A", "#E6A978", "#C98B5E", "#A56B44", "#7A4B30", "#5A3524", "#FFD84D", "#FFE6DA", "#B8E8C8"];
export const HAIR_COLORS = ["#1B1F1C", "#4A2E1B", "#8A5A2B", "#E2B857", "#C2432F", "#CFCFCF", "#3F6FD8", "#E05CA8", "#7A4FE0", "#2FB58A", "#FFB3D1", "#8FE3C4", "#FF8A3D", "#22305E", "#F1E6C9", "#D9895B", "#6D1F2E", "#C9A6F0", "#7FC8F8", "#6B5546"];
export const SHIRT_COLORS = ["#C7FF63", "#4FD08C", "#4FA8F7", "#FF8A65", "#B56CE0", "#FFC94D", "#F2F2EE", "#8CA0AA", "#E5484D", "#263040", "#FF7EB6", "#14746F", "#FFB3C7", "#A8E6CF", "#CDB4F6", "#1B1F24", "#C9A66B", "#3B3F45", "#7A1F2B", "#EADFC8", "#E8C45A", "#C9CED6", "#E7A98F", "#2DB3A6", "#1C2559", "#A7D8F5", "#FF3E8E", "#2E5E3E"];
export const PANTS_COLORS = ["#232B33", "#34507F", "#5A4630", "#6B6F73", "#1D5E4B", "#7A2F3F", "#D8D2C2", "#3A3F8F", "#F4C7D3", "#8A93A6", "#B5651D", "#2E6F5E", "#6C93C7", "#111418", "#F5F5F2", "#D4B060", "#B9BFC8", "#5B2E5F"];

export const HAIR_STYLES = ["Short", "Flat top", "Long", "Bald", "Bob", "Ponytail", "Bun", "Afro", "Mohawk", "Side sweep", "Pigtails", "Spiky", "Twin buns", "Braid", "Curly", "Pompadour", "Swept back", "Side part", "Topknot", "Bangs", "Wavy long", "Pixie"];
export const ACCESSORIES = ["None", "Cap", "Shades", "Headphones", "Crown", "Glasses", "Beanie", "Ribbon", "Cat ears", "Flower", "Headband", "Bunny ears", "Halo", "Horns", "Top hat", "Party hat", "Tiara", "Heart shades", "Moustache", "Scarf", "Backpack", "Wings", "Star clip", "Muffler", "Plaid muffler", "Fedora", "Sword in chest", "Wedding veil", "Bow tie", "Flower crown", "Cowboy hat", "Bracelets", "Heart earrings", "Heart necklace", "Guitar", "Face gems", "Butterfly clip", "Cat-eye glasses", "Pearl necklace", "Beret", "Big bow"];
export const BODIES = ["Boy", "Girl", "Neutral"];
export const FACES = ["Happy", "Grin", "Cool", "Wink", "Wow", "Sweet", "Sleepy", "Sparkle", "Kitty", "Hearts", "Grumpy", "Red lip", "Starry", "Bashful"];
export const TOPS = ["Tee", "Hoodie", "Jacket", "Stripes", "Tank", "Dress", "Overalls", "Crop", "Sweater", "Sailor", "Puffer", "Overcoat", "Suit jacket", "Blazer", "Armour", "Groom tuxedo", "Wedding gown", "Varsity jacket", "Cozy cardigan", "Sparkle bodysuit", "Era jacket", "Bracelet tee", "Fringe vest", "Sequin gown", "Flannel", "Polo", "Ruffle blouse", "Turtleneck", "Track jacket", "Heart sweater", "Kimono", "Happi coat", "Half heart, left", "Half heart, right", "Pajamas", "Player one", "Player two", "Bear onesie"];
export const BOTTOMS = ["Jeans", "Shorts", "Skirt", "Joggers", "Cargo", "Leggings", "Tiered", "Bermuda", "Slacks", "Pleated skirt", "Tuxedo trousers", "Glitter skirt", "Fringe shorts", "Flare jeans", "Tutu", "Wide-leg", "Biker shorts"];
export const SHOES = ["Sneakers", "Boots", "Slides", "Hi-tops", "Heels", "Clogs", "Skates", "Dress shoes", "Riding boots", "Bridal heels", "Cowboy boots", "Sparkle boots", "Platforms", "Mary janes", "Rain boots", "Bunny slippers", "Combat boots", "Ballet flats"];

/** The app's eight accent colours (lib/core/theme/app_colors.dart), dark-theme values. */
export const ACCENTS = [
  { name: "Lime", color: "#C7FF63" }, { name: "Violet", color: "#B69CFF" },
  { name: "Sky", color: "#6CCBFF" }, { name: "Coral", color: "#FF8F7A" },
  { name: "Pink", color: "#FF8FC8" }, { name: "Amber", color: "#FFC857" },
  { name: "Mint", color: "#5CE8C0" }, { name: "Rose", color: "#FF6B8B" },
] as const;

/** Ready-made wedding looks, as in the app's Bride and Groom chips. They swap the hat and neck piece, and keep the rest. */
const offHeadAndNeck = (c: AvatarConfig) => c.accessories.filter((a) => !ACCESSORY_SLOTS[0].includes(a) && !ACCESSORY_SLOTS[3].includes(a));
export function asGroom(c: AvatarConfig): AvatarConfig {
  return { ...c, body: c.body === 1 ? 0 : c.body, top: 15, shirt: 15, bottom: 10, pants: 0, shoes: 7, accessories: [...offHeadAndNeck(c), 28] };
}
export function asBride(c: AvatarConfig): AvatarConfig {
  return { ...c, body: c.body === 0 ? 1 : c.body, top: 16, shirt: 6, bottom: 0, shoes: 9, accessories: [...offHeadAndNeck(c), 27] };
}

/** The app's Eras tab: whole outfits in one tap. They keep the body, skin, face and hair. */
type Outfit = Pick<AvatarConfig, "top" | "shirt" | "bottom" | "pants" | "shoes" | "accessories">;
export const ERA_LOOKS: { name: string; outfit: Outfit }[] = [
  { name: "Sparkle gold", outfit: { top: 19, shirt: 20, bottom: 5, pants: 15, shoes: 11, accessories: [31, 33] } },
  { name: "Cozy cardigan", outfit: { top: 18, shirt: 19, bottom: 0, pants: 12, shoes: 13, accessories: [29, 38] } },
  { name: "Cowgirl", outfit: { top: 22, shirt: 16, bottom: 12, pants: 12, shoes: 10, accessories: [30, 31] } },
  { name: "Autumn red", outfit: { top: 8, shirt: 8, bottom: 0, pants: 13, shoes: 1, accessories: [19, 25] } },
  { name: "Ball gown", outfit: { top: 23, shirt: 4, bottom: 0, pants: 0, shoes: 4, accessories: [16, 32] } },
  { name: "Midnight glitter", outfit: { top: 20, shirt: 24, bottom: 11, pants: 16, shoes: 11, accessories: [22, 35] } },
  { name: "Pastel pop", outfit: { top: 19, shirt: 12, bottom: 11, pants: 8, shoes: 12, accessories: [17, 33, 31] } },
  { name: "Rock star", outfit: { top: 20, shirt: 15, bottom: 16, pants: 13, shoes: 16, accessories: [34, 37] } },
];

/** The app's Match tab: outfits for two. Each half keeps its wearer's body, skin, face and hair. */
const wear = (top: number, shirt: number, bottom: number, pants: number, shoes: number, accessories: number[]) =>
  (c: AvatarConfig): AvatarConfig => ({ ...c, top, shirt, bottom, pants, shoes, accessories });
type Half = (c: AvatarConfig) => AvatarConfig;
export const MATCH_LOOKS: { name: string; halves: [Half, Half] }[] = [
  { name: "Half hearts", halves: [wear(32, 10, 0, 12, 0, []), wear(33, 2, 0, 12, 0, [])] },
  { name: "Player one and two", halves: [wear(35, 9, 3, 0, 3, [3]), wear(36, 8, 3, 0, 3, [3])] },
  { name: "Hiromitsu evening", halves: [wear(30, 24, 8, 13, 5, []), wear(30, 18, 8, 13, 5, [9])] },
  { name: "Summer festival", halves: [wear(31, 8, 1, 14, 2, [10]), wear(31, 11, 1, 14, 2, [10])] },
  { name: "Sleepover", halves: [wear(34, 25, 3, 12, 15, []), wear(34, 12, 3, 8, 15, [7])] },
  { name: "Bear hug", halves: [wear(37, 16, 3, 10, 15, []), wear(37, 19, 3, 6, 15, [])] },
  { name: "Sunday knits", halves: [wear(29, 19, 8, 2, 1, [6]), wear(29, 18, 8, 2, 1, [6])] },
  { name: "School days", halves: [wear(13, 24, 8, 3, 7, [20]), wear(13, 24, 9, 3, 13, [20])] },
  { name: "Varsity", halves: [wear(17, 24, 0, 1, 3, [1]), wear(17, 18, 0, 1, 3, [1])] },
  { name: "Rainy day", halves: [wear(10, 5, 0, 1, 14, [6]), wear(10, 23, 0, 1, 14, [6])] },
  { name: "Beach day", halves: [wear(3, 2, 1, 14, 2, [2]), wear(3, 10, 1, 14, 2, [17])] },
  { name: "Wild west", halves: [wear(24, 8, 0, 1, 10, [30]), wear(22, 16, 12, 12, 10, [30])] },
  { name: "Black tie", halves: [wear(12, 15, 10, 13, 7, []), wear(23, 15, 0, 13, 4, [38])] },
  { name: "Just married", halves: [asGroom, asBride] },
];

export function avatar(partial: Partial<AvatarConfig>): AvatarConfig {
  return { ...DEFAULT_AVATAR, ...partial };
}

/** Ready-made characters for the page's sample friends. */
export const SAMPLE = {
  you: avatar({ skin: 2, hair: 0, hairColor: 1, shirt: 0, pants: 0, face: 1, top: 1, bottom: 0, shoes: 0, body: 0 }),
  sam: avatar({ skin: 4, hair: 8, hairColor: 6, shirt: 2, pants: 1, face: 2, top: 2, bottom: 3, shoes: 3, accessories: [2], body: 0 }),
  ines: avatar({ skin: 1, hair: 20, hairColor: 4, shirt: 12, pants: 12, face: 5, top: 18, bottom: 13, shoes: 13, accessories: [29, 38], body: 1 }),
  theo: avatar({ skin: 6, hair: 7, hairColor: 0, shirt: 3, pants: 4, face: 3, top: 28, bottom: 4, shoes: 12, accessories: [3], body: 2 }),
};
