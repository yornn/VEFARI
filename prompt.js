// Compact clothing hints: one plain line per dressed participant.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { TARGETS, describeItems, selectWardrobe } from './wardrobe.js';

export const PROMPT_KEY = 'vefari_outfit';
// What each category is called in the line the model reads.
const LABELS = Object.freeze({ clothes: 'clothes', hair: 'hairstyle' });

export function resolveParticipants(context) {
    if (context.groupId !== undefined && context.groupId !== null && context.groupId !== '') return null;
    const id = context.characterId;
    if (id === undefined || id === null) return null;
    const card = context.characters?.[id];
    if (!card?.avatar) return null;
    return { characterKey: `character:${card.avatar}`, characterName: card.name || context.name2 || 'Персонаж', userName: context.name1 || '{{user}}' };
}

export function wardrobeSnapshot(state, participants) {
    if (!participants) return null;
    const result = { ...participants, enabled: state.enabled };
    for (const target of TARGETS) {
        const { items } = selectWardrobe(state, participants.characterKey, target);
        result[target] = state.enabled ? { items, description: describeItems(items) } : { items: [], description: '' };
    }
    return result;
}

/**
 * One participant's line, `clothes Name: …; hairstyle: …`; shared by the chat injection
 * and the image generator bridge. The name goes with whichever part comes first.
 */
export function outfitBlock(name, items) {
    const parts = items.flatMap(({ category, description }) => {
        const text = lineText(description).replace(/[\s.,;]+$/u, '');
        return text ? [[LABELS[category] ?? category, text]] : [];
    });
    return parts.map(([label, text], index) => index ? `${label}: ${text}` : `${label} ${lineText(name)}: ${text}`).join('; ');
}

function composeLines(snapshot, itemText) {
    if (!snapshot?.enabled) return '';
    return TARGETS
        .map(target => outfitBlock(
            target === 'bot' ? snapshot.characterName : snapshot.userName,
            snapshot[target].items.map(item => ({ category: item.category, description: itemText(item) })),
        ))
        .filter(Boolean)
        .join('\n');
}

/** The chat line and {{outfits}}: descriptions only, never image tags. */
export function composePrompt(snapshot) {
    return composeLines(snapshot, item => item.description);
}

/** {{outfit_tags}}: the same lines with each item's image tags; an item without tags gives its description. */
export function composeTags(snapshot) {
    return composeLines(snapshot, item => (typeof item.tags === 'string' && item.tags.trim()) || item.description);
}

// One line per participant: line breaks in names and descriptions become spaces.
// Only the prompt is normalized; stored names and descriptions are unchanged.
function lineText(value) {
    return String(value ?? '').replace(/\s+/g, ' ').trim();
}
