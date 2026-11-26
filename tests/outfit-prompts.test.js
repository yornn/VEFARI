import assert from 'node:assert/strict';
import test from 'node:test';
import { CATEGORIES } from '../wardrobe.js';
import { OUTFIT_PROMPTS, TAG_PROMPTS } from '../outfit-prompts.js';

test('every category has its own prompt with the shared output contract', () => {
    assert.deepEqual(Object.keys(OUTFIT_PROMPTS).sort(), Object.keys(CATEGORIES).sort());
    for (const [category, prompt] of Object.entries(OUTFIT_PROMPTS)) {
        assert.match(prompt, /output exactly: NO_OUTFIT/, category);
        assert.match(prompt, /Output the description and nothing else/, category);
        assert.match(prompt, /EXAMPLES/, category);
        assert.doesNotMatch(prompt, /[А-яЁё]/, `${category} prompt stays English`);
    }
});

test('clothing covers the whole outfit but not the person or the hairstyle; hair is its own category', () => {
    assert.deepEqual(Object.keys(OUTFIT_PROMPTS), ['clothes', 'hair']);
    assert.match(OUTFIT_PROMPTS.clothes, /describe the complete outfit: garments and layers, footwear, weapons and carried items, accessories and jewelry/);
    assert.match(OUTFIT_PROMPTS.clothes, /Never describe the person: no hair or hairstyle, face, facial hair/);
    assert.match(OUTFIT_PROMPTS.hair, /describe only the hairstyle/);
    assert.match(OUTFIT_PROMPTS.hair, /Leave out clothing, hats, crowns/);
});

test('every category has a NovelAI tag prompt with the same output contract', () => {
    assert.deepEqual(Object.keys(TAG_PROMPTS), Object.keys(CATEGORIES));
    for (const [category, prompt] of Object.entries(TAG_PROMPTS)) {
        assert.match(prompt, /one English line of comma-separated Danbooru tags/, category);
        assert.match(prompt, /output exactly: NO_OUTFIT/, category);
        assert.match(prompt, /Return only the tag line/, category);
        assert.match(prompt, /1\.2::[a-z ]+::/, `${category} shows the NovelAI weight syntax`);
        assert.doesNotMatch(prompt, /[А-яЁё]/, `${category} prompt stays English`);
    }
});

const exampleLines = prompt => prompt.slice(prompt.indexOf('EXAMPLES')).split('\n').slice(1);
const plainTags = line => line.split(', ').map(tag => tag.replace(/^-?\d+(?:\.\d+)?::|::$/g, ''));

test('the clothing tag prompt carries the agreed rules', () => {
    const prompt = TAG_PROMPTS.clothes;
    assert.match(prompt, /10–25 tags/);
    assert.match(prompt, /The first tag is the era or culture of the outfit: russian clothes, medieval, victorian, japanese clothes, chinese clothes, fantasy\. For contemporary clothes, skip the era tag\./);
    assert.match(prompt, /pinafore dress, puffy long sleeves, kokoshnik/);
    assert.match(prompt, /Avoid tags with another meaning on Danbooru: cuffs \(restraints\) → wrist cuffs; bare lace-up → cross-laced clothes or lace-up boots; bare trim → gold trim, fur trim\./);
    assert.match(prompt, /Do not add a general tag next to its specific one: black belt, not belt \+ black belt\./);
    assert.match(prompt, /Put the color before the item: red ribbon/);
    assert.match(prompt, /Add a material only where it clearly shows: silk, fur, lace/);
    assert.match(prompt, /Always tag footwear explicitly: flats, boots, ankle boots, sandals, barefoot/);
    assert.match(prompt, /Never use keyhole, underbust or see-through/);
    assert.match(prompt, /Exclude the person \(hair, face, eyes, skin, body\), expression, pose, camera, lighting, background/);
    // The examples obey the rules they teach: an era first unless contemporary, footwear present, nothing forbidden or ambiguous.
    const examples = exampleLines(prompt);
    assert.equal(examples.length, 4);
    for (const [index, line] of examples.entries()) {
        const tags = plainTags(line);
        const contemporary = index === examples.length - 1;
        assert.equal(['russian clothes', 'medieval', 'victorian'].includes(tags[0]), !contemporary, line);
        assert.ok(tags.length >= 10 && tags.length <= 25, line);
        assert.match(line, /\b(?:flats|boots|ankle boots|sandals|barefoot|sneakers)\b/, line);
        assert.doesNotMatch(line, /keyhole|underbust|see-through/, line);
        assert.ok(!tags.some(tag => ['trim', 'cuffs', 'lace-up', 'modern'].includes(tag)), line);
        for (const general of tags) {
            assert.ok(!tags.some(specific => specific !== general && specific.endsWith(` ${general}`)), `${line}: ${general} next to a specific one`);
        }
    }
});

test('the hair tag prompt tags ornaments and colors apart and leaves out pose-bound hair', () => {
    const prompt = TAG_PROMPTS.hair;
    assert.match(prompt, /Tag a hair ornament and its color separately, the way Danbooru does: hair ribbon, red ribbon\./);
    assert.match(prompt, /Leave out how the hair lies in one pose or moment \(hair over shoulder, floating hair\)/);
    const examples = exampleLines(prompt).join('\n');
    assert.doesNotMatch(examples, /hair over shoulder|hairpin|red hair ribbon/);
    assert.match(examples, /hair ribbon, red ribbon/);
    assert.match(examples, /hair stick/);
    assert.doesNotMatch(prompt, /red hair ribbon|gold hairpin/);
});
