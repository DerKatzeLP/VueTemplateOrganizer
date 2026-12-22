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
    await writeFile(
        path.join(root, 'config.tmporg.json'),
        JSON.stringify({
            sortVueFiles: true,
            showLogFiles: true
        })
    )
    await writeFile(path.join(root, 'sorting.tmporg.json'), '["v-if","v-else","id","class"]')
    return root
}

test('sorts templates without deleting empty or valueless attributes', async (t) => {
    const root = await createProject(t)
    const file = path.join(root, 'Example.vue')
    await writeFile(
        file,
        `<template><div v-if="ready"></div><button class="" id="example" v-else disabled>=""</button></template>\n`
    )

    const first = runOrganizer(root)
    assert.equal(first.status, 0, first.stderr)
    assert.match(first.stdout, /completed successfully/)
    assert.equal(
        await readFile(file, 'utf8'),
        `<template><div v-if="ready"></div><button v-else id="example" class="" disabled>=""</button></template>\n`
    )

    const second = runOrganizer(root)
    assert.equal(second.status, 0, second.stderr)
    assert.doesNotMatch(second.stdout, /has been edited/)
})

test('keeps an explicit empty Card prop while sorting attributes', async (t) => {
    const root = await createProject(t)
    const file = path.join(root, 'CardExample.vue')
    await writeFile(
        file,
        `<template><Card :loadingState="loading" title="" v-if="loading || dataAvailable"><span title=''></span><span title></span></Card></template>\n`
    )

    const expected = `<template><Card v-if="loading || dataAvailable" :loadingState="loading" title=""><span title=""></span><span title></span></Card></template>\n`
    const first = runOrganizer(root)
    assert.equal(first.status, 0, first.stderr)
    assert.equal(await readFile(file, 'utf8'), expected)

    const second = runOrganizer(root)
    assert.equal(second.status, 0, second.stderr)
    assert.doesNotMatch(second.stdout, /has been edited/)
    assert.equal(await readFile(file, 'utf8'), expected)
})

test('preserves explicit empty values on native HTML and SVG elements', async (t) => {
    const root = await createProject(t)
    const file = path.join(root, 'NativeAttributes.vue')
    await writeFile(
        file,
        `<template><img alt="" id="icon" src="icon.svg" />` +
        `<input value='' id="field" disabled />` +
        `<svg><path data-label="" id="shape" /></svg></template>`
    )

    const expected =
        `<template><img id="icon" alt="" src="icon.svg" />` +
        `<input id="field" value="" disabled />` +
        `<svg><path id="shape" data-label="" /></svg></template>`
    const first = runOrganizer(root)
    assert.equal(first.status, 0, first.stderr)
    assert.equal(await readFile(file, 'utf8'), expected)

    const second = runOrganizer(root)
    assert.equal(second.status, 0, second.stderr)
    assert.doesNotMatch(second.stdout, /has been edited/)
})

test('preserves self-closing components and leaves explicit tag pairs intact', async (t) => {
    const root = await createProject(t)
    const file = path.join(root, 'SelfClosing.vue')
    const unchanged = path.join(root, 'Unchanged.vue')
    const original = '<template><Card :loadingState="loading" /></template>'
    await writeFile(unchanged, original)
    await writeFile(
        file,
        '<template><div><Card title="" :loadingState="loading" v-if="loading" />' +
        '<Card :loadingState="loading"></Card><Card url=path/></Card>' +
        '<input disabled /><span data-test="/>">text</span></div></template>'
    )

    const first = runOrganizer(root)
    assert.equal(first.status, 0, first.stderr)
    assert.doesNotMatch(first.stdout, /Unchanged\.vue/)
    assert.equal(await readFile(unchanged, 'utf8'), original)
    assert.equal(
        await readFile(file, 'utf8'),
        '<template><div><Card v-if="loading" title="" :loadingState="loading" />' +
        '<Card :loadingState="loading"></Card><Card url="path/"></Card>' +
        '<input disabled /><span data-test="/>">text</span></div></template>'
    )

    const second = runOrganizer(root)
    assert.equal(second.status, 0, second.stderr)
    assert.doesNotMatch(second.stdout, /has been edited/)
})

test('sorts an attributed outer template without rewriting its tags or other blocks', async (t) => {
    const root = await createProject(t)
    const file = path.join(root, 'DynamicPolicyTile.vue')
    const opening = '<template\r\n  v-if="policies.length > 0"\r\n  lang="html"\r\n>\r\n'
    const closing = '\r\n</template>\r\n<script setup>const marker = "</template>"</script>\r\n'
    await writeFile(
        file,
        opening + '<template v-if="ready"><Tile class="tile" id="policy" /></template>' + closing
    )

    const result = runOrganizer(root)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(
        await readFile(file, 'utf8'),
        opening + '<template v-if="ready"><Tile id="policy" class="tile" /></template>' + closing
    )
})

test('leaves non-HTML and external template blocks untouched', async (t) => {
    const root = await createProject(t)
    const pug = path.join(root, 'Pug.vue')
    const external = path.join(root, 'External.vue')
    const externalHtml = path.join(root, 'tile.html')
    const htmlContent = '<div class="tile" id="policy"></div>'
    const pugContent = `<template lang="pug">\n${htmlContent}\n</template>`
    const externalBlock = '<template src="./tile.html"></template>'
    await writeFile(pug, pugContent)
    await writeFile(external, externalBlock)
    await writeFile(externalHtml, htmlContent)

    const result = runOrganizer(root)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(await readFile(pug, 'utf8'), pugContent)
    assert.equal(await readFile(external, 'utf8'), externalBlock)
    assert.equal(await readFile(externalHtml, 'utf8'), htmlContent)
})

test('skips script-only Vue files and still sorts other templates', async (t) => {
    const root = await createProject(t)
    const scriptOnly = path.join(root, 'RenderOnly.vue')
    const withTemplate = path.join(root, 'WithTemplate.vue')
    const original = '<script>export default { render: () => null }</script>\r\n'
    await writeFile(scriptOnly, original)
    await writeFile(withTemplate, '<template><div class="card" id="item"></div></template>')

    const result = runOrganizer(root)
    assert.equal(result.status, 0, result.stderr)
    assert.equal(result.stderr, '')
    assert.match(result.stdout, /completed successfully/)
    assert.doesNotMatch(result.stdout, /RenderOnly\.vue/)
    assert.equal(await readFile(scriptOnly, 'utf8'), original)
    assert.equal(
        await readFile(withTemplate, 'utf8'),
        '<template><div id="item" class="card"></div></template>'
    )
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
