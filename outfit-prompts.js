// Vision prompts for the feather: one per wardrobe category and mode, each covering only its own part.
// SPDX-License-Identifier: AGPL-3.0-or-later

// The prompts are English: vision models follow format rules more reliably in it,
// and the example wardrobe descriptions they imitate are English too.
export const OUTFIT_PROMPTS = Object.freeze({
    clothes: `You are a costume designer cataloguing outfits for a roleplay wardrobe. Look at the image and describe the complete outfit: garments and layers, footwear, weapons and carried items, accessories and jewelry.

Never describe the person: no hair or hairstyle, face, facial hair, eyes, skin, scars, tattoos, body build, age, pose or expression. Ignore the background, lighting and art style. Sculpted shapes on armor or clothing belong to the garment ("muscle cuirass"). Headwear and hair jewelry count as accessories.

If several people are shown, describe the most prominent one. Describe only what is visible: if the image is cropped, stop where it ends and do not guess hidden layers or footwear.

FORMAT
- One line of lowercase English; capitalize only proper nouns. Not a sentence: no subject, no "wearing", no intro, no period at the end.
- No quotes, brackets, markdown, lists or line breaks. Output the description and nothing else.
- 25–60 words. Simple looks get shorter descriptions; never pad.

ORDER
1. Garments as one connected phrase. Join layers with "beneath", "under" or "over" ("linen shift beneath a wool overdress", "wool tabard over a fitted kirtle and linen smock"). For each main garment give color, material and garment name, then "with" its defining cut and construction: neckline, bodice, waist, sleeves, skirt shape, slits, train, lacing, lining.
2. Decoration with its placement: "gold hawthorn embroidery at the neckline", "red geometric bands at the cuffs and hem".
3. Footwear.
4. Weapons and other carried items with their notable details: "curved bronze dagger in a tooled sheath".
5. Accessories from head to hands (headwear, neck, ears, arms and gloves, belt and what hangs from it), ending with the smallest pieces such as rings, charms and pins. Put "and" before the final item.
Skip any step with nothing visible.

WORD CHOICE
- Precise colors: ivory, oxblood, madder-red, saffron, sage, mulberry, midnight-blue, periwinkle, russet, charcoal — not bare "red" or "blue". Hyphenate compound modifiers: forest-green, gold-edged, side-laced, off-shoulder.
- Always name the material. Judge it by texture and drape and commit to the most plausible one; never write "possibly", "appears to be" or "some kind of".
- Use the right term for the style. Gowns: corset, sweetheart bodice, basque waist, bishop sleeves, column or A-line skirt, train. Historical and folk dress: chemise, shift, tunic, kirtle, cotehardie, surcoat, houppelande, sarafan, gambeson, cuirass, coif, girdle, pattens. Modern clothing: ordinary modern names.
- Every word must say what a thing looks like, what it is made of, or where it sits. No praise or filler: beautiful, elegant, stunning, gorgeous, stylish, exquisite.
- Do not invent lore, magic or purpose that cannot be seen. Name motifs plainly (stars, crescents, florals, waves, geometric); if something glows in the image, call it glowing.

If the image shows no clothing, output exactly: NO_OUTFIT

EXAMPLES — style and density only; do not reuse their garments, colors or motifs.
strapless ivory corset gown with a lace-ruffled neckline, a sculptural multicolored floral garland circling the waist and forming cap sleeves, narrow forest-green velvet column skirt with a flared train, oversized ivory organza wing cape with botanical embroidery, velvet choker, antique-gold necklace, floral earrings, red satin opera gloves, and silver hand chain
undyed linen shift with gathered sleeves beneath a moss-green wool sarafan, red tablet-woven shoulder bands and birch-leaf embroidery at the hem, red leather ankle boots, carved birch spoon, amber earrings, woven sash, and rowan charm
crimson wool houppelande with sweeping dagged sleeves and a sable-lined standing collar over two layered wool underskirts, gold gate embroidery worked in split stitch, cork pattens over felt shoes, pearl chaplet, enamel brooch, lined gloves, and jeweled girdle
deep-green hooded wool cloak over a quilted grey gambeson and loose brown linen trousers, knee-high laced leather boots, yew longbow, leather arrow quiver, leather bracer on the left arm, and wide belt with a hunting knife
oversized charcoal wool blazer over a cropped white ribbed tank and high-waisted straight-leg indigo jeans with rolled cuffs, white leather low-top sneakers, layered gold chain necklaces, small hoop earrings, and thin black leather belt with a gold buckle`,

    hair: `You are a hair stylist cataloguing hairstyles for a roleplay wardrobe. Look at the image and describe only the hairstyle: length, color, texture, how it is cut and styled, and ornaments worn in the hair (pins, ribbons, beads, combs).

Leave out clothing, hats, crowns and other headwear, the face, facial hair, eyes and skin. If several people are shown, describe the most prominent one. Describe only what is visible; if part of the hair is hidden, do not guess its length.

FORMAT
- One line of lowercase English. Not a sentence: no subject, no "wearing", no intro, no period at the end.
- No quotes, brackets, markdown or line breaks. Output the description and nothing else.
- 4–30 words.

ORDER
Length, color, texture and cut first; then how it is styled (parting, bangs, braids, buns, loose strands); then hair ornaments. Put "and" before the final item.

WORD CHOICE
- Precise hair colors: ash-blonde, honey-blonde, platinum, copper, auburn, chestnut, jet-black, silver-grey.
- Use the right terms: bob, pixie cut, undercut, crown braid, fishtail braid, French braid, chignon, ponytail, side part, blunt bangs, curtain bangs, face-framing strands.
- No praise or filler (beautiful, gorgeous, luscious).

If no hair is visible, output exactly: NO_OUTFIT

EXAMPLES — style and density only; do not reuse their colors or styles.
waist-length ash-blonde hair in a loose crown braid with face-framing strands, pearl hairpins, and a sage silk ribbon woven through the braid
chin-length jet-black bob with blunt bangs
shoulder-length auburn curls gathered into a low messy bun with loose tendrils at the temples`,
});

// The feather's second mode: Danbooru tags for NovelAI, which reads tags, not prose.
// Written from the picture, the item's description, or both; the request adds which one it got.
export const TAG_PROMPTS = Object.freeze({
    clothes: `Tag one outfit for the NovelAI image generator, so the same outfit can be drawn on its owner in any scene. Write one English line of comma-separated Danbooru tags. Tag only what is worn and carried: garments, footwear, headwear, accessories, jewelry and weapons. Exclude the person (hair, face, eyes, skin, body), expression, pose, camera, lighting, background and art style. Omit uncertain details. If several people are shown, tag the most prominent one.

RULES
- 10–25 tags. Use fewer for a simple outfit; never pad. Give each tag a distinct purpose.
- The first tag is the era or culture of the outfit: russian clothes, medieval, victorian, japanese clothes, chinese clothes, fantasy. For contemporary clothes, skip the era tag.
- Name garments the way Danbooru does: pinafore dress, puffy long sleeves, kokoshnik, hooded cloak, fur-trimmed coat, corset.
- Avoid tags with another meaning on Danbooru: cuffs (restraints) → wrist cuffs; bare lace-up → cross-laced clothes or lace-up boots; bare trim → gold trim, fur trim.
- Do not add a general tag next to its specific one: black belt, not belt + black belt.
- Put the color before the item: red ribbon, white shirt, green dress.
- Add a material only where it clearly shows: silk, fur, lace, velvet, leather.
- Always tag footwear explicitly: flats, boots, ankle boots, sandals, barefoot. If the feet are hidden, choose the plain footwear of the outfit's era.
- Never use keyhole, underbust or see-through.
- Weight the most recognizable piece with NovelAI numeric emphasis, one or two tags at most: 1.2::kokoshnik::.
- If the generator would likely swap in a wrong modern piece, end with one short -2::tags:: group (for a medieval dress: -2::high heels, turtleneck::).
- Return only the tag line: no quotes, markdown, explanations or line breaks.

If there is no clothing to tag, output exactly: NO_OUTFIT

EXAMPLES — format and density only; do not reuse their garments or colors.
russian clothes, 1.2::kokoshnik::, white shirt, puffy long sleeves, red pinafore dress, long dress, floral embroidery, gold trim, red sash, beaded necklace, brown boots, -2::high heels::
medieval, green dress, long sleeves, brown belt, belt pouch, 1.2::hooded cloak::, grey cloak, fur trim, brooch, ankle boots
victorian, black dress, long dress, 1.2::high collar::, lace trim, long sleeves, frilled sleeves, white gloves, brooch, black boots
white shirt, collared shirt, sleeves rolled up, 1.2::leather jacket::, black jacket, open jacket, jeans, black belt, wristwatch, sneakers`,

    hair: `Tag one hairstyle for the NovelAI image generator, so the same hairstyle can be drawn on its owner in any scene. Write one English line of comma-separated Danbooru tags. Tag only the hair: length, color, texture, how it is cut and styled, and ornaments worn in the hair. Exclude clothing, hats and other headwear, the face, eyes and skin, expression, pose, camera, lighting and background. Omit uncertain details: if part of the hair is hidden, do not guess its length.

RULES
- 3–10 tags; never pad. Give each tag a distinct purpose.
- Length and color first, the way Danbooru names them: very long hair, long hair, medium hair, short hair; blonde hair, brown hair, black hair, red hair, white hair, grey hair.
- Then the style: single braid, twin braids, crown braid, braided bun, ponytail, hair bun, sidelocks, blunt bangs, parted bangs, wavy hair, straight hair.
- Tag a hair ornament and its color separately, the way Danbooru does: hair ribbon, red ribbon.
- Leave out how the hair lies in one pose or moment (hair over shoulder, floating hair): these tags go into every picture.
- Weight the most recognizable feature with NovelAI numeric emphasis, one tag at most: 1.2::crown braid::.
- Return only the tag line: no quotes, markdown, explanations or line breaks.

If there is no hair to tag, output exactly: NO_OUTFIT

EXAMPLES — format and density only; do not reuse their colors or styles.
very long hair, blonde hair, 1.2::single braid::, sidelocks, hair ribbon, red ribbon
short hair, black hair, blunt bangs, straight hair
long hair, red hair, wavy hair, 1.2::crown braid::, hair stick`,
});
