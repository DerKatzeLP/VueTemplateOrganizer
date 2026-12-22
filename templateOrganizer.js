import {parse as parseSfc} from '@vue/compiler-sfc'
import render from 'dom-serializer'
import {readFileSync} from 'fs'
import fsp from 'fs/promises'
import * as htmlparser2 from 'htmlparser2'
import {DomHandler} from 'htmlparser2'
import path from 'path'

// Constants
const QUOTE_REGEX = /&quot;/g
const SLOT_REGEX = /temp-slot="([^"]*)"/g
const V_SLOT_REGEX = /temp-v-slot="([^"]*)"/g
const VUE_FILE_EXTENSION = '.vue'
const NODE_TYPE_ELEMENT = 1

// File paths
const SORTING_FILES = ['sorting.tmporg.json', 'sorting.json']
const CONFIG_FILES = ['config.tmporg.json', 'config.json']

// Colors for console output
const COLORS = {
    RED: '\x1b[31m',
    YELLOW: '\x1b[33m',
    WHITE_BG_RED: '\x1b[47m\x1b[31m',
    RESET: '\x1b[0m'
}

/**
 * Parses the --root argument from CLI arguments.
 * @returns {string|null} The provided root path or null if not specified
 */
function parseRootArgument() {
    const args = process.argv.slice(2)
    const rootIndex = args.findIndex((arg) => arg === '--root')
    if (rootIndex !== -1 && args[rootIndex + 1]) {
        return path.resolve(args[rootIndex + 1])
    }
    return null
}

/**
 * Returns the root directory of the project.
 * Uses --root CLI argument if provided, otherwise falls back to cwd.
 * @returns {string} Project root path
 */
function getProjectRoot() {
    const argRoot = parseRootArgument()
    if (argRoot) return argRoot

    let root = process.cwd().split('node_modules')[0]
    return root.endsWith('/') ? root.slice(0, -1) : root
}

/**
 * Navigate to the root directory of the project
 */
let projectRoot = getProjectRoot()

/**
 * Initialize element attribute sorting.
 * Loads sorting configuration from sorting.tmporg.json or sorting.json.
 */
let elementAttributeSorting = null
try {
    elementAttributeSorting = JSON.parse(readFileSync(projectRoot + '/sorting.tmporg.json'))
} catch {
    try {
        elementAttributeSorting = JSON.parse(readFileSync('./sorting.json'))
    } catch {
        console.log('\x1b[47m\x1b[31m# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #')
        console.error('# Could not load grouping file.                             #')
        console.error('# Please add a valid grouping.tmporg.json                   #')
        console.log('# Add the file to your root folder: ./sorting.tmporg.json  #')
        console.log('# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #\x1b[0m')
        process.exit(1)
    }
}

/**
 * Initialize configuration.
 * Loads config from config.tmporg.json or config.json.
 */
let config = null
try {
    config = JSON.parse(readFileSync(projectRoot + '/config.tmporg.json'))
} catch {
    try {
        config = JSON.parse(readFileSync('./config.json'))
    } catch {
        console.log('\x1b[47m\x1b[31m# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #')
        console.error('# Could not load config file.                             #')
        console.error('# Please add a valid config.tmporg.json                   #')
        console.log('# Add the file to your root folder: ./config.tmporg.json  #')
        console.log('# # # # # # # # # # # # # # # # # # # # # # # # # # # # # # #\x1b[0m')
        process.exit(1)
    }
}

// Apply vueFolderPath from config only if no --root argument was given
if (!parseRootArgument()) {
    projectRoot = projectRoot + config.vueFolderPath.toString()
}

/**
 * Loads configuration files with fallback mechanism.
 * @param {string[]} fileNames - Array of possible config file names
 * @param {string} configType - Type of configuration being loaded
 * @returns {Promise<object>} Parsed configuration object
 */
async function loadConfigFile(fileNames, configType) {
    const files = fileNames.map((name) => `${projectRoot}/${name}`)

    for (const [idx, file] of files.entries()) {
        try {
            return JSON.parse(await fsp.readFile(file))
        } catch (err) {
            if (idx === 0) {
                logConfigError(configType, fileNames[0])
            }
        }
    }

    throw new Error(`Could not load ${configType} file. Please add a valid ${fileNames[0]}`)
}

/**
 * Logs configuration error with formatted output.
 * @param {string} configType - Type of configuration
 * @param {string} fileName - Name of the config file
 */
function logConfigError(configType, fileName) {
    const border = '# # # # # # # # # # # # # # # # # # # # # # # # # # # # # #'
    console.log(`${COLORS.WHITE_BG_RED}${border}`)
    console.error(
        `# Could not load ${configType} file.${' '.repeat(Math.max(0, 35 - configType.length))}#`
    )
    console.error(
        `# Trying to use fallback ${fileName.split('.')[0]}.json${' '.repeat(
            Math.max(0, 28 - fileName.split('.')[0].length)
        )}#`
    )
    console.error(`# Please add a valid ${fileName}${' '.repeat(Math.max(0, 37 - fileName.length))}#`)
    console.log(
        `# Add the file to your root folder: ./${fileName}${' '.repeat(
            Math.max(0, 20 - fileName.length)
        )}#`
    )
    console.log(`${border}${COLORS.RESET}`)
    console.log('')
}

/**
 * Parses HTML template with specific options.
 * @param {string} template - Template string to parse
 * @param {string} emptyValueMarker - Placeholder for an explicitly empty attribute value
 * @returns {{dom: Object[], selfClosingNodes: WeakSet<Object>}} Parsed DOM tree and explicit self-closing nodes
 */
function parseTemplate(template, emptyValueMarker) {
    const selfClosingNodes = new WeakSet()
    const handler = new DomHandler(undefined, undefined, (node) => {
        if (parser.isSelfClosing) selfClosingNodes.add(node)
    })
    const emptyAttributes = new Map()
    const handleOpenTag = handler.onopentag.bind(handler)

    // The parser's attribute map uses '' for both bare attributes and explicit empty values.
    handler.onattribute = (name, value, quote) => {
        if (value === '' && !emptyAttributes.has(name)) {
            emptyAttributes.set(name, quote !== undefined)
        }
    }
    handler.onopentag = (name, attributes) => {
        for (const [attributeName, hasValue] of emptyAttributes) {
            if (hasValue && attributes[attributeName] === '') {
                attributes[attributeName] = emptyValueMarker
            }
        }
        emptyAttributes.clear()
        handleOpenTag(name, attributes)
    }

    const parser = new TemplateParser(handler, {
        lowerCaseTags: false,
        lowerCaseAttributeNames: false,
        recognizeSelfClosing: true,
        decodeEntities: false
    })

    parser.write(template)
    parser.end()

    return {dom: handler.dom, selfClosingNodes}
}

class TemplateParser extends htmlparser2.Parser {
    isSelfClosing = false

    onselfclosingtag(endIndex) {
        this.isSelfClosing = true
        super.onselfclosingtag(endIndex)
        this.isSelfClosing = false
    }
}

const attributeSortPriorities = new Map()
for (const [index, name] of elementAttributeSorting.entries()) {
    if (!attributeSortPriorities.has(name)) {
        attributeSortPriorities.set(name, index)
    }
}

function getAttributeSortPriority(attributeName) {
    return attributeSortPriorities.get(attributeName) ?? Infinity
}

/**
 * Sorts node attributes according to configuration.
 * @param {Object} node - DOM node to process
 */
function sortNodeAttributes(node) {
    if (node.nodeType !== NODE_TYPE_ELEMENT) return

    const sortedAttributes = Object.keys(node.attribs)
        .map((key) => ({name: key, value: node.attribs[key]}))
        .sort((a, b) => {
            const priorityA = getAttributeSortPriority(a.name)
            const priorityB = getAttributeSortPriority(b.name)
            return priorityA - priorityB
        })

    node.attribs = {}
    sortedAttributes.forEach(({name, value}) => {
        processAttribute(node, name, value)
    })

    // Recursively sort child nodes
    if (node.children) {
        node.children.forEach(sortNodeAttributes)
    }
}

/**
 * Processes individual attribute based on Vue-specific syntax.
 * @param {Object} node - DOM node
 * @param {string} name - Attribute name
 * @param {string} value - Attribute value
 */
function processAttribute(node, name, value) {
    if (name.startsWith('@')) {
        node.attribs[name.replace(/^[@:]/, 'v-on:')] = value
    } else if (name.startsWith('v-slot:')) {
        node.attribs['temp-v-slot'] = name.replace('v-slot:', '') + (value ? `="${value}"` : '')
    } else if (name.startsWith('v-slot=')) {
        node.attribs['temp-v-slot'] = name.replace('v-slot=', '') + (value ? `="${value}"` : '')
    } else if (name.startsWith('#')) {
        node.attribs['temp-slot'] = name.slice(1) + (value ? `="${value}"` : '')
    } else {
        node.attribs[name] = value
    }
}

/**
 * Applies post-processing replacements to template string.
 * @param {string} template - Template to process
 * @returns {string} Processed template
 */
function applyPostProcessing(template) {
    return template
        .replace(/v-on:/g, '@')
        .replace(SLOT_REGEX, (_match, p1) => `#${p1}`)
        .replace(V_SLOT_REGEX, (_match, p1) => `v-slot:${p1}`)
        .replace(QUOTE_REGEX, '"')
}

function unusedMarker(template, marker) {
    while (template.includes(marker)) marker += '_'
    return marker
}

/**
 * Sorts element attributes in template.
 * @param {string} _vueFileName - Name of Vue file (retained for API compatibility)
 * @param {string} template - Template to sort
 * @returns {string} Sorted template
 */
export function sortElementAttributes(_vueFileName, template) {
    if (!config.sortVueFiles) return template

    // A non-empty marker makes the serializer emit quotes only where an empty value was explicit.
    const emptyValueMarker = unusedMarker(template, '__TMPO_EMPTY_ATTR__')
    const selfClosingMarker = unusedMarker(template, '__TMPO_SELF_CLOSING__')
    const {dom, selfClosingNodes} = parseTemplate(template, emptyValueMarker)
    dom.forEach(sortNodeAttributes)

    function markSelfClosingNodes(node) {
        if (selfClosingNodes.has(node)) node.attribs[selfClosingMarker] = ''
        node.children?.forEach(markSelfClosingNodes)
    }

    dom.forEach(markSelfClosingNodes)

    const templateResult = render(dom, {
        selfClosingTags: true,
        emptyAttrs: false,
        encodeEntities: false,
        decodeEntities: false
    })

    // The HTML serializer expands self-closing components to an empty tag pair.
    const selfClosingSuffix = new RegExp(` ${selfClosingMarker}(?:\\s*/>|></[^>]+>)`, 'g')
    return applyPostProcessing(
        templateResult.replace(selfClosingSuffix, ' />').replaceAll(emptyValueMarker, '')
    )
}

/**
 * Extracts template content from Vue SFC.
 * @param {string} htmlContent - Vue file content
 * @param {string} filePath - Path used in error messages
 * @returns {Object|null} Template info or null if there is no inline HTML template
 */
function extractTemplateContent(htmlContent, filePath) {
    const {
        descriptor: {template},
        errors
    } = parseSfc(htmlContent, {filename: filePath})
    if (!template || 'src' in template.attrs || (template.lang && template.lang !== 'html')) {
        return null
    }

    if (errors.length) {
        const [error] = errors
        throw new Error(`The template content of ${filePath} was not found. ${error.message ?? error}`)
    }

    return {
        content: template.content,
        start: template.loc.start.offset,
        end: template.loc.end.offset
    }
}

/**
 * Replaces template content in Vue SFC.
 * @param {string} filePath - Path to Vue file
 * @param {string} vueFileName - Name of Vue file
 */
async function replaceTemplateInVueSFC(filePath, vueFileName = 'xyz.vue') {
    try {
        const htmlContent = await fsp.readFile(filePath, 'utf-8')
        const templateInfo = extractTemplateContent(htmlContent, filePath)
        if (!templateInfo) return

        const sortedTemplateContent = sortElementAttributes(vueFileName, templateInfo.content)
        if (sortedTemplateContent === templateInfo.content) return

        const updatedContent =
            htmlContent.substring(0, templateInfo.start) +
            sortedTemplateContent +
            htmlContent.substring(templateInfo.end)

        await fsp.writeFile(filePath, updatedContent, 'utf-8')

        if (config.showLogFiles) {
            console.log(`--> File ${COLORS.YELLOW}${vueFileName}${COLORS.RESET} has been edited`)
        }
    } catch (error) {
        console.error(`Error updating the file ${filePath}:`, error.message)
        process.exitCode = 1
    }
}

/**
 * Processes Vue files in a directory.
 * @param {string} folderPath - Path to process
 * @returns {Promise<import('fs').Dirent[]>} Directory entries
 */
async function processVueFilesInDirectory(folderPath) {
    try {
        const entries = await fsp.readdir(folderPath, {withFileTypes: true})

        for (const entry of entries) {
            if (path.extname(entry.name) === VUE_FILE_EXTENSION) {
                await replaceTemplateInVueSFC(path.join(folderPath, entry.name), entry.name)
            }
        }

        return entries
    } catch (error) {
        console.error(
            `${COLORS.RED}Error processing Vue files in ${folderPath}:${COLORS.RESET}`,
            error.message
        )
        process.exitCode = 1
        return []
    }
}

/**
 * Processes subdirectories recursively.
 * @param {string} folderPath - Base folder path
 * @param {import('fs').Dirent[]} entries - Directory entries to process
 */
async function processSubdirectories(folderPath, entries) {
    for (const entry of entries) {
        if (!entry.isDirectory() && !entry.isSymbolicLink()) continue

        const filePath = path.join(folderPath, entry.name)
        try {
            if (entry.isDirectory() || (await fsp.stat(filePath)).isDirectory()) {
                await processAllVueFiles(filePath)
            }
        } catch (error) {
            console.error(`Error processing subdirectory ${filePath}:`, error.message)
            process.exitCode = 1
        }
    }
}

/**
 * Processes all Vue files in folder and subfolders.
 * @param {string} folderPath - Base folder path
 */
export async function processAllVueFiles(folderPath) {
    const entries = await processVueFilesInDirectory(folderPath)
    await processSubdirectories(folderPath, entries)

    if (config.showLogFolders) {
        console.log(`====> Folder ${COLORS.YELLOW}${folderPath}${COLORS.RESET} has been processed.`)
        console.log(`- - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - - `)
    }
}

// Initialize processing
console.log('\x1b[33mPath to project root\x1b[0m', projectRoot)
await processAllVueFiles(projectRoot)
