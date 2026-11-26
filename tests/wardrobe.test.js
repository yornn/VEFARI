import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORIES, createState, describeItems, normalizeEndpoint, reduceWardrobe, selectWardrobe, selectCollection } from '../wardrobe.js';
import { createId } from '../ids.js';
import { freezeDeep, garment, inventory, owner, wear } from './fixtures.js';

const selection = state => selectWardrobe(state, owner.characterKey, owner.target);

test('domain state is JSON-serializable and starts with no assignments', () => {
    const state = createState();
    assert.deepEqual(state, {
        schemaVersion: 4, enabled: true, items: [], assignments: [], sendModes: { bot: 'image', user: 'image' }, maxImageRefs: 4,
        injectDepth: 4, describer: { source: 'profile', profileId: '', customUrl: '', customModel: '' },
    });
    assert.deepEqual(JSON.parse(JSON.stringify(state)), state);
    assert.deepEqual(selection(state), { items: [] });
    assert.equal(state.assignments.length, 0);
});

test('identifier generation does not require secure-context randomUUID', () => {
    assert.equal(createId({ getRandomValues: values => values.fill(15) }), '0000000f-0000000f-0000000f-0000000f');
    assert.notEqual(createId(), createId());
});

test('text-only items are trimmed and created without mutating the input', () => {
    const state = freezeDeep(createState());
    const command = freezeDeep({ type: 'add-item', item: { ...garment('coat'), name: ' Coat ', description: ' Blue coat ' } });
    const next = reduceWardrobe(state, command);
    assert.equal(next.items[0].name, 'Coat');
    assert.equal(next.items[0].description, 'Blue coat');
    assert.equal(next.items[0].imagePath, '');
    assert.equal(next.items[0].tags, '');
    assert.equal(Object.hasOwn(next.items[0], 'sendImage'), false);
    assert.equal(state.items.length, 0);
});

test('the per-item send flag of older versions is dropped, whatever its value', () => {
    for (const sendImage of [false, true, 'yes']) {
        const state = inventory({ ...garment('coat'), sendImage });
        assert.deepEqual(Object.keys(state.items[0]).sort(), ['audiences', 'category', 'description', 'id', 'imagePath', 'name', 'tags']);
    }
});

test('bad commands fail atomically', () => {
    const state = freezeDeep(inventory(garment('coat')));
    const before = JSON.stringify(state);
    const invalid = [
        { type: 'add-item', item: garment('coat') },
        { type: 'add-item', item: { ...garment('new'), description: ' ' } },
        { type: 'add-item', item: { ...garment('new'), category: '__proto__' } },
        { type: 'add-item', item: { ...garment('new'), name: 42 } },
        { type: 'add-item', item: { ...garment('new'), audiences: [] } },
        { type: 'add-item', item: { ...garment('new'), audiences: ['npc'] } },
        { type: 'set-send-mode', target: 'npc', mode: 'text' },
        { type: 'set-send-mode', target: 'bot', mode: 'pictures' },
        { type: 'edit-item', item: garment('missing') },
        { type: 'wear', ...owner, itemId: 'missing' },
        { type: 'wear', ...owner, target: 'npc', itemId: 'coat' },
        { type: 'wear', ...owner, characterKey: null, itemId: 'coat' },
        { type: 'add-item', item: { ...garment('new'), category: 'full' } },
        { type: 'add-item', item: { ...garment('new'), category: 'accessories' } },
        { type: 'set-mode', ...owner, mode: 'parts' },
        { type: 'set-enabled', enabled: 'false' },
        { type: 'remove-category', ...owner, category: 'constructor' },
        { type: 'unknown' },
    ];
    for (const command of invalid) assert.throws(() => reduceWardrobe(state, command));
    assert.equal(JSON.stringify(state), before);
});

test('the wardrobe has two categories: clothing and hairstyle', () => {
    assert.deepEqual(CATEGORIES, { clothes: 'Одежда', hair: 'Причёска' });
});

test('clothes and hair are worn together, hair listed second whatever the order of wearing', () => {
    let state = inventory(garment('braid', 'hair'), garment('dress'));
    for (const item of state.items) state = wear(freezeDeep(state), item.id);
    assert.deepEqual(selection(state).items.map(item => item.id), ['dress', 'braid']);
    assert.deepEqual(Object.keys(state.assignments[0]).sort(), ['characterKey', 'itemIds', 'target']);
});

test('wearing another item of the same category replaces rather than stacks it', () => {
    let state = inventory(garment('coat'), garment('dress'));
    state = wear(wear(state, 'coat'), 'dress');
    state = wear(state, 'dress');
    assert.deepEqual(state.assignments[0].itemIds, ['dress']);
    assert.equal(state.assignments.length, 1);
});

test('owners and cards have separate selections even with special keys', () => {
    let state = inventory(garment('coat'), garment('braid', 'hair'));
    state = wear(state, 'coat');
    state = wear(state, 'braid', { ...owner, target: 'user' });
    state = wear(state, 'coat', { ...owner, characterKey: '__proto__' });
    assert.deepEqual(selection(state).items.map(item => item.id), ['coat']);
    assert.deepEqual(selectWardrobe(state, owner.characterKey, 'user').items.map(item => item.id), ['braid']);
    assert.deepEqual(selectWardrobe(state, 'character:bob.png', 'bot').items, []);
    assert.equal(selectWardrobe(state, '__proto__', 'bot').items.length, 1);
});

test('remove-category takes off one category and clear-owner takes off everything', () => {
    let state = inventory(garment('coat'), garment('braid', 'hair'));
    for (const item of state.items) state = wear(state, item.id);
    state = wear(state, 'coat', { ...owner, target: 'user' });
    state = reduceWardrobe(freezeDeep(state), { type: 'remove-category', ...owner, category: 'hair' });
    assert.deepEqual(selection(state).items.map(item => item.id), ['coat']);
    state = reduceWardrobe(freezeDeep(state), { type: 'clear-owner', ...owner });
    assert.deepEqual(selection(state).items, []);
    assert.equal(selectWardrobe(state, owner.characterKey, 'user').items.length, 1);
});

test('editing description updates the selected projection without changing older revisions', () => {
    const original = freezeDeep(wear(inventory(garment('coat')), 'coat'));
    const next = reduceWardrobe(original, { type: 'edit-item', item: { ...garment('coat'), description: 'Green coat' } });
    assert.equal(selection(next).items[0].description, 'Green coat');
    assert.equal(selection(original).items[0].description, 'coat description');
});

test('category edits and deletion remove all references, including other owners and cards', () => {
    let state = inventory(garment('coat'));
    for (const characterKey of [owner.characterKey, 'character:bob.png']) {
        for (const target of ['bot', 'user']) state = wear(state, 'coat', { characterKey, target });
    }
    const changed = reduceWardrobe(freezeDeep(state), { type: 'edit-item', item: garment('coat', 'hair') });
    assert.ok(changed.assignments.every(entry => !entry.itemIds.length));
    const removed = reduceWardrobe(state, { type: 'delete-item', itemId: 'coat' });
    assert.ok(removed.assignments.every(entry => !entry.itemIds.length));
    assert.equal(removed.items.length, 0);
});

test('projections cannot mutate stored items', () => {
    const state = freezeDeep(wear(inventory(garment('coat')), 'coat'));
    selection(state).items[0].description = 'Changed';
    selection(state).items[0].audiences.length = 0;
    assert.equal(state.items[0].description, 'coat description');
    assert.equal(state.items[0].audiences.length, 2);
});

test('User and Char collections are global lists independent of selected card', () => {
    const state = inventory(
        { ...garment('dress'), audiences: ['user'] },
        { ...garment('coat'), audiences: ['bot'] },
        garment('ring', 'hair'),
    );
    assert.deepEqual(selectCollection(state, 'user').map(item => item.id), ['dress', 'ring']);
    assert.deepEqual(selectCollection(state, 'bot').map(item => item.id), ['coat', 'ring']);
    assert.throws(() => wear(state, 'dress'));
    assert.throws(() => wear(state, 'coat', { ...owner, target: 'user' }));
    const first = wear(state, 'coat');
    const second = wear(first, 'coat', { ...owner, characterKey: 'character:bob.png' });
    assert.deepEqual(selectCollection(second, 'bot'), selectCollection(state, 'bot'));
    assert.equal(selection(second).items[0].id, 'coat');
    assert.equal(selectWardrobe(second, 'character:bob.png', 'bot').items[0].id, 'coat');
});

test('changing item audience removes only now-ineligible owner assignments', () => {
    let state = wear(inventory(garment('coat')), 'coat');
    state = wear(state, 'coat', { ...owner, target: 'user' });
    const next = reduceWardrobe(freezeDeep(state), { type: 'edit-item', item: { ...garment('coat'), audiences: ['user'] } });
    assert.equal(selection(next).items.length, 0);
    assert.equal(selectWardrobe(next, owner.characterKey, 'user').items.length, 1);
});
test('generator settings commands validate and never mutate', () => {
    const state = freezeDeep(createState());
    const userText = reduceWardrobe(state, { type: 'set-send-mode', target: 'user', mode: 'text' });
    assert.deepEqual(userText.sendModes, { bot: 'image', user: 'text' });
    assert.deepEqual(reduceWardrobe(userText, { type: 'set-send-mode', target: 'bot', mode: 'text' }).sendModes, { bot: 'text', user: 'text' });
    assert.deepEqual(state.sendModes, { bot: 'image', user: 'image' });
    assert.equal(reduceWardrobe(state, { type: 'set-image-limit', limit: 7 }).maxImageRefs, 7);
    for (const limit of [0, 11, 2.5, '3', null]) {
        assert.throws(() => reduceWardrobe(state, { type: 'set-image-limit', limit }), /от 1 до 10/);
    }
    assert.throws(() => reduceWardrobe(state, { type: 'set-send-mode', target: 'user', mode: true }), /текст/);
    assert.throws(() => reduceWardrobe(state, { type: 'set-generator-images', enabled: false }), /Неизвестная команда/);
});

test('feather connection keeps only its four fields and normalizes the endpoint', () => {
    const state = freezeDeep(createState());
    const custom = reduceWardrobe(state, {
        type: 'set-describer', describer: { source: 'custom', customUrl: ' https://api.example.com/v1/chat/completions/ ', customModel: ' vision ', apiKey: 'sk-secret' },
    });
    assert.deepEqual(custom.describer, { source: 'custom', profileId: '', customUrl: 'https://api.example.com/v1', customModel: 'vision' });
    assert.ok(!JSON.stringify(custom).includes('sk-secret'));
    const profile = reduceWardrobe(custom, { type: 'set-describer', describer: { source: 'profile', profileId: 'p1' } });
    assert.deepEqual(profile.describer, { source: 'profile', profileId: 'p1', customUrl: 'https://api.example.com/v1', customModel: 'vision' });
    assert.equal(state.describer.source, 'profile');
    assert.throws(() => reduceWardrobe(state, { type: 'set-describer', describer: { source: 'cloud' } }), /Неизвестный источник/);
    assert.throws(() => reduceWardrobe(state, { type: 'set-describer' }), /настройки описания/);
    assert.throws(() => reduceWardrobe(state, { type: 'set-describer', describer: { customModel: 'm'.repeat(301) } }), /длиннее/);
});

test('endpoints with credentials, queries or other schemes are refused', () => {
    assert.equal(normalizeEndpoint(''), '');
    assert.equal(normalizeEndpoint('http://127.0.0.1:5001/v1/'), 'http://127.0.0.1:5001/v1');
    assert.equal(normalizeEndpoint('https://api.example.com/'), 'https://api.example.com');
    for (const url of ['https://user:pass@api.example.com/v1', 'https://api.example.com/v1?key=sk-1', 'https://api.example.com/v1#sk-1']) {
        assert.throws(() => normalizeEndpoint(url), /поле «Ключ»/, url);
    }
    assert.throws(() => normalizeEndpoint('ftp://api.example.com'), /http/);
    assert.throws(() => normalizeEndpoint('api.example.com/v1'), /полный URL/);
});

test('injection depth is a whole number of chat messages from 0 to 100', () => {
    const state = freezeDeep(createState());
    for (const depth of [0, 1, 12, 100]) assert.equal(reduceWardrobe(state, { type: 'set-inject-depth', depth }).injectDepth, depth);
    for (const depth of [-1, 101, 2.5, '3', null, undefined, Number.NaN]) {
        assert.throws(() => reduceWardrobe(state, { type: 'set-inject-depth', depth }), /от 0 до 100/);
    }
    assert.equal(state.injectDepth, 4);
});

test('an item needs a description, image tags or both; tags alone make it a NovelAI-only item', () => {
    const tagsOnly = inventory({ ...garment('sarafan'), description: '  ', tags: ' russian clothes, flats ' });
    assert.equal(tagsOnly.items[0].description, '');
    assert.equal(tagsOnly.items[0].tags, 'russian clothes, flats');
    assert.equal(inventory({ ...garment('cloak'), description: undefined, tags: 'medieval' }).items[0].description, '');
    assert.throws(() => inventory({ ...garment('empty'), description: ' ', tags: '\n' }), /описание или теги/);
    assert.throws(() => inventory({ ...garment('empty'), description: 42 }), /Описание/);
    assert.equal(describeItems(tagsOnly.items), '');
});
