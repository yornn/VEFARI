// Stateless DOM builders for the wardrobe window. User data goes in as text, never as HTML.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { CATEGORIES } from './wardrobe.js';
import { createIcon } from './icons.js';
import { imageUrl } from './images.js';

function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/** A picture, or the category icon when there is none or it fails to load. */
function thumbnail(item, category, className) {
    const holder = element('span', className);
    const url = imageUrl(item?.imagePath);
    if (!url) {
        holder.append(createIcon(category));
        return holder;
    }
    const image = element('img');
    image.src = url;
    image.alt = '';
    image.loading = 'lazy';
    image.addEventListener('error', () => image.replaceWith(createIcon(category)), { once: true });
    holder.append(image);
    return holder;
}

function iconButton(action, item, label, icon) {
    const control = element('button', 'vefari_icon_button');
    control.type = 'button';
    control.dataset.action = action;
    control.dataset.id = item.id;
    control.title = `${label}: ${item.name}`;
    control.setAttribute('aria-label', control.title);
    control.append(createIcon(icon));
    return control;
}

function placeholder(category) {
    const empty = element('div', 'vefari_text_only');
    empty.title = 'Текстовый наряд';
    empty.append(createIcon(category));
    return empty;
}

/** Settings note: what one participant's outfit sends to the image generator. */
export function createSendMark(role, name, mode) {
    const mark = element('span', 'vefari_send_mark');
    mark.setAttribute('role', 'listitem');
    mark.dataset.mode = mode;
    const label = mode === 'image' ? 'текст + картинка' : 'текст';
    mark.title = `${role} · ${name}: в генератор уходит ${label}`;
    mark.append(createIcon(mode === 'image' ? 'picture' : 'text'), element('span', 'vefari_send_mark_owner', role),
        element('span', 'vefari_send_mark_name', name), element('span', '', `— ${label}`));
    return mark;
}

export function createChip(value, label, { pressed }) {
    const chip = element('button', 'vefari_chip', label);
    chip.type = 'button';
    chip.dataset.filter = value;
    chip.setAttribute('aria-pressed', String(pressed));
    return chip;
}

// Which generator an item is ready for: a description reaches the chat and Nano Banana, tags reach NovelAI.
const GENERATOR_MARKS = Object.freeze([
    { key: 'description', label: 'NB', spoken: 'описание', title: 'Есть описание: уходит в чат, {{outfits}} и Nano Banana' },
    { key: 'tags', label: 'NAI', spoken: 'теги NovelAI', title: 'Есть теги для NovelAI: уходят в {{outfit_tags}}' },
]);

function generatorMarks(item) {
    return GENERATOR_MARKS.filter(mark => typeof item[mark.key] === 'string' && item[mark.key].trim());
}

export function createCard(item, { worn }) {
    const card = element('article', 'vefari_card');
    card.dataset.action = 'toggle';
    card.dataset.id = item.id;
    card.dataset.worn = String(worn);
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-pressed', String(worn));
    const marks = generatorMarks(item);
    const spoken = marks.length ? ` (${marks.map(mark => mark.spoken).join(', ')})` : '';
    card.setAttribute('aria-label', worn ? `${item.name}${spoken} — сейчас надето. Снять` : `Надеть: ${item.name}${spoken}`);
    const media = element('div', 'vefari_card_media');
    const url = imageUrl(item.imagePath);
    if (url) {
        const image = element('img');
        image.src = url;
        image.alt = item.name;
        image.loading = 'lazy';
        image.addEventListener('error', () => image.replaceWith(placeholder(item.category)), { once: true });
        media.append(image);
    } else {
        media.append(placeholder(item.category));
    }
    const actions = element('div', 'vefari_card_actions');
    actions.append(iconButton('edit', item, 'Изменить', 'edit'), iconButton('delete', item, 'Удалить', 'delete'));
    media.append(actions);
    if (marks.length) {
        const badges = element('span', 'vefari_card_marks');
        badges.setAttribute('aria-hidden', 'true');
        for (const mark of marks) {
            const badge = element('span', 'vefari_card_mark', mark.label);
            badge.dataset.mark = mark.label.toLowerCase();
            badge.title = mark.title;
            badges.append(badge);
        }
        media.append(badges);
    }
    const title = element('strong', 'vefari_card_title', item.name);
    title.title = item.name;
    card.append(media, title);
    return card;
}

/** An empty outfit slot in the grid that starts adding or importing an item. */
export function createTile(action, icon, label, description) {
    const tile = element('button', 'vefari_tile');
    tile.type = 'button';
    tile.id = `vefari_${action}`;
    tile.dataset.action = action;
    tile.title = description;
    tile.setAttribute('aria-label', description);
    const media = element('span', 'vefari_tile_media');
    media.append(createIcon(icon));
    tile.append(media, element('span', 'vefari_card_title', label));
    return tile;
}

export function createEmpty(filtered) {
    const empty = element('div', 'vefari_empty');
    empty.append(createIcon('othala'), element('p', '', filtered ? 'В этой категории пусто' : 'Сундук пуст'));
    return empty;
}

export function createSlot(category, item, { active }) {
    const row = element('li', 'vefari_slot_row');
    const slot = element('button', 'vefari_slot');
    slot.type = 'button';
    slot.dataset.filter = category;
    slot.dataset.filled = String(Boolean(item));
    slot.setAttribute('aria-pressed', String(active));
    slot.setAttribute('aria-label', `${CATEGORIES[category]}: ${item ? item.name : 'пусто'} — показать вещи этой категории`);
    const text = element('span', 'vefari_slot_text');
    const name = item ? element('span', 'vefari_slot_name', item.name) : element('span', 'vefari_slot_empty', 'пусто');
    if (item) name.title = item.name;
    text.append(element('span', 'vefari_slot_label', CATEGORIES[category]), name);
    slot.append(thumbnail(item, category, 'vefari_slot_thumb'), text);
    row.append(slot);
    if (item) {
        const remove = element('button', 'vefari_icon_button');
        remove.type = 'button';
        remove.dataset.action = 'unequip';
        remove.dataset.id = category;
        remove.title = `Снять: ${item.name}`;
        remove.setAttribute('aria-label', remove.title);
        remove.append(createIcon('close'));
        row.append(remove);
    }
    return row;
}
