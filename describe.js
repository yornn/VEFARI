// The feather: an outfit description from a picture, through a SillyTavern connection profile
// or the user's own OpenAI-compatible endpoint. Both routes go through the SillyTavern server,
// so there is no CORS trouble and no request leaves the browser for a third-party host directly.
// SPDX-License-Identifier: AGPL-3.0-or-later
import { OUTFIT_PROMPTS, TAG_PROMPTS } from './outfit-prompts.js';

export const NO_OUTFIT = 'NO_OUTFIT';
// What the feather writes: the description the chat reads, or Danbooru tags for NovelAI.
export const FEATHER_MODES = Object.freeze(['description', 'tags']);
// How a tag request names the item, and what its description adds to a picture.
const SUBJECTS = Object.freeze({
    clothes: { name: 'outfit', adds: 'its era, materials and footwear' },
    hair: { name: 'hairstyle', adds: 'its full length and hair ornaments' },
});
// A description is about a hundred tokens; the rest is room for reasoning models to think first.
export const MAX_TOKENS = 2048;
const CHAT_API = 'openai';
const STATUS_URL = '/api/backends/chat-completions/status';
// A secret ID that never exists. Without one SillyTavern would read its *active* custom key
// and send it to our endpoint; with it the server reads nothing and only our header is sent.
const NO_SECRET = 'vefari-no-stored-secret';

/** Chat Completion profiles from SillyTavern's Connection Manager (the plug icon). Never their secrets. */
export function chatProfiles(context) {
    const service = context.ConnectionManagerRequestService;
    if (!service) return { available: false, profiles: [] };
    let supported;
    try { supported = service.getSupportedProfiles(); }
    catch { return { available: false, profiles: [] }; }
    const profiles = (Array.isArray(supported) ? supported : [])
        .filter(profile => context.CONNECT_API_MAP?.[profile?.api]?.selected === CHAT_API)
        .map(profile => ({ id: String(profile.id), name: String(profile.name || profile.id), model: String(profile.model || '') }));
    return { available: true, profiles };
}

const imagePart = image => ({ type: 'image_url', image_url: { url: `data:${image.mimeType};base64,${image.base64}` } });
const validImage = image => Boolean(image?.base64 && image?.mimeType);
const oneLine = value => String(value ?? '').replace(/\s+/g, ' ').trim();

/** The owner's one-off wish ("ancient Rus", "add glasses", "skip the bow") goes last, where it weighs most. */
function withWish(text, wish) {
    const request = oneLine(wish);
    return request
        ? `${text}\n\nOWNER'S REQUEST: follow it, even where it adds, removes or names details, and keep the output format above.\n${request}`
        : text;
}

/**
 * Tags come from the picture, the item's description, or both. With both, the description
 * supplies what a picture may not show (era, materials, hidden footwear); the picture decides the look.
 */
function tagMessages(category, image, text, wish) {
    const prompt = TAG_PROMPTS[category];
    if (!prompt) throw new Error('Неизвестная категория вещи.');
    if (image && !validImage(image)) throw new Error('Нет картинки для тегов.');
    const description = oneLine(text);
    if (!image && !description) throw new Error('Нет ни картинки, ни описания для тегов.');
    const subject = SUBJECTS[category];
    if (!image) {
        const content = `${prompt}\n\nThere is no picture: tag the ${subject.name} from its description.\nDESCRIPTION: ${description}`;
        return [{ role: 'user', content: withWish(content, wish) }];
    }
    const source = description
        ? `\n\nThe owner's description of this ${subject.name} adds what the picture may not show, such as ${subject.adds}; `
            + `where they disagree, tag what the picture shows.\nDESCRIPTION: ${description}`
        : '';
    return [{ role: 'user', content: [imagePart(image), { type: 'text', text: withWish(`${prompt}${source}`, wish) }] }];
}

/** One user turn, picture first: the most portable shape across vision APIs and SillyTavern's converters. */
export function describeMessages(category, image, { mode = 'description', text = '', wish = '' } = {}) {
    if (!FEATHER_MODES.includes(mode)) throw new Error('Неизвестный режим пера.');
    if (mode === 'tags') return tagMessages(category, image, text, wish);
    const prompt = OUTFIT_PROMPTS[category];
    if (!prompt) throw new Error('Неизвестная категория вещи.');
    if (!validImage(image)) throw new Error('Нет картинки для описания.');
    return [{ role: 'user', content: [imagePart(image), { type: 'text', text: withWish(prompt, wish) }] }];
}

/** One clean line of description, or null when the model found nothing of the category. */
export function parseDescription(text) {
    const lines = String(text ?? '')
        .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '\n')
        .replace(/```[\w-]*/g, '\n')
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);
    // A preamble such as "Here is the description:" is not the description.
    const line = lines.find(entry => !entry.endsWith(':')) ?? '';
    const clean = line
        .replace(/^(?:description|outfit)\s*:\s*/i, '')
        .replace(/^["'«“”*`]+|["'»“”*`]+$/g, '')
        .replace(/\s+/g, ' ')
        .replace(/[\s.]+$/, '')
        .trim();
    if (/^NO_OUTFIT\b/i.test(clean)) return null;
    return clean;
}

/**
 * One clean tag line, or null when the model found nothing of the category.
 * A line ending in a NovelAI weight group (`1.2::kokoshnik::`) is a tag line, not a preamble.
 */
export function parseTags(text) {
    const lines = String(text ?? '')
        .replace(/<think(?:ing)?>[\s\S]*?<\/think(?:ing)?>/gi, '\n')
        .replace(/```[\w-]*/g, '\n')
        .split(/\r?\n/)
        .map(line => line.trim())
        .filter(Boolean);
    const line = lines.find(entry => !entry.endsWith(':') || entry.endsWith('::')) ?? '';
    const clean = line
        .replace(/^(?:(?:danbooru|novelai|image)\s+)?(?:tags?|outfit)\s*:(?!:)\s*/i, '')
        .replace(/^["'«“”*`]+|["'»“”*`]+$/g, '')
        .replace(/\s+/g, ' ')
        .replace(/\s*,\s*/g, ', ')
        .replace(/(?:, )+,?/g, ', ')
        .replace(/^[\s,]+|[\s,.]+$/g, '')
        .trim();
    if (/^NO_OUTFIT\b/i.test(clean)) return null;
    return clean;
}

function keyHeaders(key) {
    return key ? JSON.stringify({ Authorization: `Bearer ${key}` }) : '';
}

/** SillyTavern's custom source; the key rides in a header that overrides the server's own one. */
export function customRequest(describer, key, messages) {
    return {
        stream: false,
        messages,
        model: describer.customModel,
        chat_completion_source: 'custom',
        custom_url: describer.customUrl,
        max_tokens: MAX_TOKENS,
        secret_id: NO_SECRET,
        custom_include_headers: keyHeaders(key),
    };
}

async function send(request, signal) {
    try {
        return await request();
    } catch (error) {
        if (signal?.aborted) throw new DOMException('Описание отменено.', 'AbortError');
        // Connection Manager wraps the real reason as `cause`.
        const reason = error?.cause?.message || error?.message || String(error);
        throw new Error(`Модель не ответила: ${reason}`);
    }
}

/**
 * Resolves to the description (or, in tag mode, the tag line), or null when there is nothing of the category.
 * Tag mode reads the picture, the description `text`, or both; the description mode needs a picture.
 * `wish` is the owner's one-off request to the feather, appended to either prompt.
 * `key` is used only for the custom source and only as the caller read it for this endpoint.
 */
export async function requestDescription(context, describer, {
    category, image = null, text = '', wish = '', mode = 'description', key = '', signal = null,
}) {
    const messages = describeMessages(category, image, { mode, text, wish });
    let result;
    if (describer.source === 'custom') {
        if (!describer.customUrl) throw new Error('Укажите адрес API в настройках, блок «Описание по картинке».');
        if (!describer.customModel) throw new Error('Укажите модель в настройках, блок «Описание по картинке».');
        if (!context.ChatCompletionService) throw new Error('Эта версия SillyTavern не умеет отправлять запросы расширений.');
        result = await send(() => context.ChatCompletionService.processRequest(customRequest(describer, key, messages), {}, true, signal), signal);
    } else {
        if (!describer.profileId) throw new Error('Выберите подключение в настройках, блок «Описание по картинке».');
        const { available, profiles } = chatProfiles(context);
        if (!available) throw new Error('Менеджер подключений SillyTavern выключен: включите его или укажите свой адрес API.');
        if (!profiles.some(profile => profile.id === describer.profileId)) {
            throw new Error('Профиль подключения не найден или это не Chat Completion. Выберите другой в настройках.');
        }
        result = await send(() => context.ConnectionManagerRequestService.sendRequest(describer.profileId, messages, MAX_TOKENS, {
            stream: false, signal, extractData: true, includePreset: true, includeInstruct: false,
        }), signal);
    }
    if (signal?.aborted) throw new DOMException('Описание отменено.', 'AbortError');
    const parse = mode === 'tags' ? parseTags : parseDescription;
    const description = parse(typeof result === 'string' ? result : result?.content);
    if (description === '') {
        throw new Error(image ? 'Модель вернула пустой ответ. Проверьте, что она умеет смотреть картинки.' : 'Модель вернула пустой ответ.');
    }
    return description;
}

/** Model IDs of the custom endpoint; doubles as a connection check. */
export async function listCustomModels(context, describer, key, { signal = null, fetchImpl = globalThis.fetch } = {}) {
    if (!describer.customUrl) throw new Error('Сначала укажите адрес API.');
    let response;
    try {
        response = await fetchImpl(STATUS_URL, {
            method: 'POST',
            headers: context.getRequestHeaders(),
            body: JSON.stringify({
                chat_completion_source: 'custom', custom_url: describer.customUrl, secret_id: NO_SECRET,
                custom_include_headers: keyHeaders(key),
            }),
            signal,
        });
    } catch (error) {
        throw new Error(`Сервер SillyTavern недоступен: ${error.message}`);
    }
    if (!response.ok) throw new Error(`Адрес API не ответил (HTTP ${response.status}). Проверьте адрес и ключ.`);
    const data = await response.json().catch(() => null);
    if (!data || data.error) throw new Error('Адрес API не отдал список моделей. Проверьте адрес и ключ.');
    const entries = Array.isArray(data.data) ? data.data : Array.isArray(data) ? data : [];
    const ids = entries.map(entry => (typeof entry === 'string' ? entry : entry?.id)).filter(id => typeof id === 'string' && id);
    return [...new Set(ids)].sort((left, right) => left.localeCompare(right));
}
