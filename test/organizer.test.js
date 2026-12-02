import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {test} from 'node:test'
import {fileURLToPath} from 'node:url'

const cli = fileURLToPath(new URL('../bin/run-tmp-organizer.js', import.meta.url))
const runOrganizer = (root) =>
    spawnSync(process.execPath, [cli, '--root', root], {encoding: 'utf8'})

async function createProject(t) {
    const root = await mkdtemp(path.join(tmpdir(), 'tmp-organizer-'))
    t.after(() => rm(root, {recursive: true, force: true}))
    await writeFile(path.join(root, 'config.tmporg.json'), JSON.stringify({
        sortVueFiles: true,
        showLogFiles: true
    }))
    await writeFile(path.join(root, 'sorting.tmporg.json'), '["v-if","v-else","id","class"]')
    return root
}

test('sorts templates without deleting empty or valueless attributes', async (t) => {
    const root = await createProject(t)
    const file = path.join(root, 'Example.vue')
    await writeFile(file, `<template><div v-if="ready"></div><button class="" id="example" v-else disabled>=""</button></template>\n`)

    const first = runOrganizer(root)
    assert.equal(first.status, 0, first.stderr)
    assert.match(first.stdout, /completed successfully/)
    assert.equal(
        await readFile(file, 'utf8'),
        `<template><div v-if="ready"></div><button v-else id="example" class disabled>=""</button></template>\n`
    )

    const second = runOrganizer(root)
    assert.equal(second.status, 0, second.stderr)
    assert.doesNotMatch(second.stdout, /has been edited/)
})

test('reports a file error without abandoning the rest of the project', async (t) => {
    const root = await createProject(t)
    const broken = path.join(root, 'Broken.vue')
    const nested = path.join(root, 'components')
    const valid = path.join(nested, 'Valid.vue')
    const original = '<template><div>\n'
    await mkdir(nested)
    await writeFile(broken, original)
    await writeFile(valid, '<template><div class="card" id="item"></div></template>')

    const result = runOrganizer(root)
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /The template content of .*Broken\.vue was not found/)
    assert.doesNotMatch(result.stdout, /completed successfully/)
    assert.equal(await readFile(broken, 'utf8'), original)
    assert.equal(
        await readFile(valid, 'utf8'),
        '<template><div id="item" class="card"></div></template>'
    )
})

test('reports an unreadable project directory as a failed run', async (t) => {
    const root = await createProject(t)
    const result = runOrganizer(path.join(root, 'missing'))
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /Error processing Vue files in .*missing/)
    assert.doesNotMatch(result.stdout, /completed successfully/)
})
