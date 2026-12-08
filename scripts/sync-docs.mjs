#!/usr/bin/env node
import { execFileSync } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const websiteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const siteDir = path.join(websiteRoot, 'site')
const wasmWwwDir = path.join(websiteRoot, 'wasm', 'www')
const stagedDocsDir = path.join(websiteRoot, 'docs')

const EXTERNAL_DOC_REPOS = [
  {
    id: 'tvision',
    title: 'QmlTui.TVision',
    section: 'addons',
    mountPath: 'addons/tvision',
    siblingNames: ['tvision', 'qmltui-tvision'],
    envDir: 'QMLTUI_TVISION_DIR',
    envRef: 'QMLTUI_TVISION_REF',
    envRepoUrl: 'QMLTUI_TVISION_REPO_URL',
    envGithubUrl: 'QMLTUI_TVISION_GITHUB_URL',
    defaultRepo: 'qmltui/tvision'
  },
  {
    id: 'markdown',
    title: 'QmlTui.Markdown',
    section: 'addons',
    mountPath: 'addons/markdown',
    siblingNames: ['markdown', 'qmltui-markdown'],
    envDir: 'QMLTUI_MARKDOWN_DIR',
    envRef: 'QMLTUI_MARKDOWN_REF',
    envRepoUrl: 'QMLTUI_MARKDOWN_REPO_URL',
    envGithubUrl: 'QMLTUI_MARKDOWN_GITHUB_URL',
    defaultRepo: 'qmltui/markdown'
  },
  {
    id: 'charts',
    title: 'QmlTui.Charts',
    section: 'addons',
    mountPath: 'addons/charts',
    siblingNames: ['charts', 'qmltui-charts'],
    envDir: 'QMLTUI_CHARTS_DIR',
    envRef: 'QMLTUI_CHARTS_REF',
    envRepoUrl: 'QMLTUI_CHARTS_REPO_URL',
    envGithubUrl: 'QMLTUI_CHARTS_GITHUB_URL',
    defaultRepo: 'qmltui/charts'
  },
  {
    id: 'ptyview',
    title: 'QmlTui.PtyView',
    section: 'addons',
    mountPath: 'addons/ptyview',
    siblingNames: ['ptyview', 'qmltui-ptyview'],
    envDir: 'QMLTUI_PTYVIEW_DIR',
    envRef: 'QMLTUI_PTYVIEW_REF',
    envRepoUrl: 'QMLTUI_PTYVIEW_REPO_URL',
    envGithubUrl: 'QMLTUI_PTYVIEW_GITHUB_URL',
    defaultRepo: 'qmltui/ptyview'
  },
  {
    id: 'image',
    title: 'QmlTui.Image',
    section: 'addons',
    mountPath: 'addons/image',
    siblingNames: ['image', 'qmltui-image'],
    envDir: 'QMLTUI_IMAGE_DIR',
    envRef: 'QMLTUI_IMAGE_REF',
    envRepoUrl: 'QMLTUI_IMAGE_REPO_URL',
    envGithubUrl: 'QMLTUI_IMAGE_GITHUB_URL',
    defaultRepo: 'qmltui/image'
  },
  {
    id: 'meta-qmltui',
    title: 'Yocto (meta-qmltui)',
    section: 'standalone',
    mountPath: 'yocto',
    siblingNames: ['meta-qmltui'],
    envDir: 'QMLTUI_META_QMLTUI_DIR',
    envRef: 'QMLTUI_META_QMLTUI_REF',
    envRepoUrl: 'QMLTUI_META_QMLTUI_REPO_URL',
    envGithubUrl: 'QMLTUI_META_QMLTUI_GITHUB_URL',
    defaultRepo: 'qmltui/meta-qmltui'
  }
]

const ASSET_EXT_RE = /\.(?:gif|png|jpe?g|svg|webp)$/i

function resolveQmlTuiRepo() {
  if (process.env.QMLTUI_REPO_DIR) {
    const custom = path.resolve(process.env.QMLTUI_REPO_DIR)
    if (!fs.existsSync(path.join(custom, 'CMakeLists.txt'))) {
      throw new Error(`QMLTUI_REPO_DIR does not contain CMakeLists.txt: ${custom}`)
    }
    return custom
  }

  for (const name of ['qmltui', 'qml-tui']) {
    const sibling = path.resolve(websiteRoot, '..', name)
    if (fs.existsSync(path.join(sibling, 'CMakeLists.txt'))) {
      return sibling
    }
  }

  const cacheRepo = path.join(websiteRoot, '.cache', 'qmltui')
  const repoUrl = process.env.QMLTUI_REPO_URL || 'https://github.com/qmltui/qmltui.git'
  const ref = process.env.QMLTUI_REF || 'main'

  if (!fs.existsSync(path.join(cacheRepo, '.git'))) {
    fs.mkdirSync(path.dirname(cacheRepo), { recursive: true })
    console.log(`[sync-docs] Cloning ${repoUrl} (${ref}) into ${cacheRepo}...`)
    execFileSync('git', ['clone', '--depth', '1', '--branch', ref, repoUrl, cacheRepo], {
      stdio: 'inherit'
    })
  }
  return cacheRepo
}

function resolveQmlTuiAppsRepo() {
  if (process.env.QMLTUI_APPS_DIR) {
    const custom = path.resolve(process.env.QMLTUI_APPS_DIR)
    if (fs.existsSync(path.join(custom, 'CMakeLists.txt'))) {
      return custom
    }
  }

  for (const name of ['apps', 'qmltui-apps']) {
    const sibling = path.resolve(websiteRoot, '..', name)
    if (fs.existsSync(path.join(sibling, 'CMakeLists.txt'))) {
      return sibling
    }
  }

  const cacheRepo = path.join(websiteRoot, '.cache', 'qmltui-apps')
  if (fs.existsSync(path.join(cacheRepo, 'CMakeLists.txt'))) {
    return cacheRepo
  }

  const repoUrl = process.env.QMLTUI_APPS_REPO_URL || 'https://github.com/qmltui/apps.git'
  const ref = process.env.QMLTUI_APPS_REF || 'main'
  try {
    fs.mkdirSync(path.dirname(cacheRepo), { recursive: true })
    console.log(`[sync-docs] Cloning ${repoUrl} (${ref}) into ${cacheRepo}...`)
    execFileSync('git', ['clone', '--depth', '1', '--branch', ref, repoUrl, cacheRepo], {
      stdio: 'inherit'
    })
    return cacheRepo
  } catch {
    console.warn(`[sync-docs] WARNING: Could not clone ${repoUrl}; showcase GIFs will not be staged locally.`)
    return null
  }
}

function hasRepoDocs(dir) {
  return (
    fs.existsSync(path.join(dir, 'docs', 'index.md')) ||
    fs.existsSync(path.join(dir, 'README.md'))
  )
}

function resolveExternalDocRepo(spec) {
  if (process.env[spec.envDir]) {
    const custom = path.resolve(process.env[spec.envDir])
    if (hasRepoDocs(custom)) {
      return custom
    }
    const msg = `${spec.envDir} does not contain docs/index.md or README.md: ${custom}`
    if (process.env.QMLTUI_STRICT_SYNC === '1') {
      throw new Error(`[sync-docs] ${msg}`)
    }
    console.warn(`[sync-docs] WARNING: ${msg}`)
  }

  for (const name of spec.siblingNames) {
    const sibling = path.resolve(websiteRoot, '..', name)
    if (hasRepoDocs(sibling)) {
      return sibling
    }
  }

  const cacheRepo = path.join(websiteRoot, '.cache', spec.id)
  if (hasRepoDocs(cacheRepo)) {
    return cacheRepo
  }

  const repoUrl = process.env[spec.envRepoUrl] || `https://github.com/${spec.defaultRepo}.git`
  const ref = process.env[spec.envRef] || 'main'
  try {
    fs.mkdirSync(path.dirname(cacheRepo), { recursive: true })
    console.log(`[sync-docs] Cloning ${repoUrl} (${ref}) into ${cacheRepo}...`)
    execFileSync('git', ['clone', '--depth', '1', '--branch', ref, repoUrl, cacheRepo], {
      stdio: 'inherit'
    })
    return hasRepoDocs(cacheRepo) ? cacheRepo : null
  } catch {
    const msg = `Could not clone ${repoUrl}; skipping docs for ${spec.title}.`
    if (process.env.QMLTUI_STRICT_SYNC === '1') {
      throw new Error(`[sync-docs] ${msg}`)
    }
    console.warn(`[sync-docs] WARNING: ${msg}`)
    return null
  }
}

function readGitCommit(dir, fallback = 'main') {
  if (!dir) return { commit: fallback, commitShort: fallback }
  try {
    const commit = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], {
      encoding: 'utf8'
    }).trim()
    const commitShort = execFileSync('git', ['-C', dir, 'rev-parse', '--short=7', 'HEAD'], {
      encoding: 'utf8'
    }).trim()
    return { commit, commitShort }
  } catch {
    return { commit: fallback, commitShort: fallback }
  }
}

function computeWasmSourceTreeHash(qmltuiDir, version) {
  try {
    const lsTree = execFileSync(
      'git',
      ['-C', qmltuiDir, 'ls-tree', 'HEAD', 'CMakeLists.txt', 'cmake', 'src', 'examples/gallery'],
      { encoding: 'utf8' }
    ).replace(/\s+$/, '')
    const worktreeDiff = execFileSync(
      'git',
      ['-C', qmltuiDir, 'diff', 'HEAD', '--', 'CMakeLists.txt', 'cmake', 'src', 'examples/gallery'],
      { encoding: 'utf8' }
    ).replace(/\s+$/, '')
    return crypto
      .createHash('sha256')
      .update(`${version}\n${lsTree}\n${worktreeDiff}`)
      .digest('hex')
  } catch {
    return null
  }
}

function readQmlTuiMeta(qmltuiDir, appsDir) {
  const cmakeText = fs.readFileSync(path.join(qmltuiDir, 'CMakeLists.txt'), 'utf8')
  const verMatch = cmakeText.match(/project\(qmltui\s+VERSION\s+([0-9]+\.[0-9]+\.[0-9]+)/)
  const version = verMatch ? verMatch[1] : '0.6.0'

  const { commit, commitShort } = readGitCommit(qmltuiDir, 'main')
  const { commit: appsCommit, commitShort: appsCommitShort } = readGitCommit(appsDir, 'main')
  const sourceTreeHash = computeWasmSourceTreeHash(qmltuiDir, version)

  const repoUrl = (process.env.QMLTUI_GITHUB_URL || 'https://github.com/qmltui/qmltui').replace(
    /\/+$/,
    ''
  )
  const appsRepoUrl = (process.env.QMLTUI_APPS_GITHUB_URL || 'https://github.com/qmltui/apps').replace(
    /\/+$/,
    ''
  )

  return {
    version,
    commit,
    commitShort,
    sourceTreeHash,
    repoUrl,
    qmltuiDir,
    appsDir,
    appsCommit,
    appsCommitShort,
    appsRepoUrl
  }
}

const REPO_ROOT_PATH_RE =
  /^(?:\.agents\/|\.github\/|\.githooks\/|\.clang-format$|\.qmlformat\.ini$|\.qmlls\.ini$|cmake\/|conf\/|examples\/|kas\/|LICENSES\/|qml\/|recipes-[^/]+\/|scripts\/|src\/|tests\/|tools\/|AGENTS\.md$|CLA\.md$|CMakeLists\.txt$|CONTRIBUTING\.md$|jsconfig\.json$|LICENSE(?:\.md)?$|README\.md$|REUSE\.toml$|THIRD-PARTY\.md$)/

function replaceExpected(text, pattern, replacement, label) {
  const next = text.replace(pattern, replacement)
  if (next === text) {
    const msg = `Expected pattern did not match in ${label}`
    if (process.env.QMLTUI_STRICT_SYNC === '1') {
      throw new Error(`[sync-docs] ${msg}`)
    }
    console.warn(`[sync-docs] WARNING: ${msg}`)
  }
  return next
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function rewritePortalDocUrl(trimmed, portalRepos) {
  for (const repo of portalRepos) {
    if (!repo.staged) continue
    const baseRe = new RegExp(
      `^${escapeRegExp(repo.repoUrl)}/(?:blob|tree)/[^/]+/docs/([^#?]+)(#[^?]*)?$`
    )
    const match = trimmed.match(baseRe)
    if (!match) continue

    const rawDocPath = match[1].replace(/\/+$/, '')
    const hash = match[2] || ''
    if (rawDocPath === 'contributing' || rawDocPath.startsWith('contributing/')) {
      return null
    }
    if (!rawDocPath.endsWith('.md')) {
      return null
    }

    const prefix = repo.mountPath ? `/${repo.mountPath}` : ''
    let route
    if (rawDocPath === 'README.md' || rawDocPath === 'index.md') {
      route = prefix ? `${prefix}/` : '/'
    } else if (rawDocPath.endsWith('/index.md')) {
      route = `${prefix}/${rawDocPath.slice(0, -'index.md'.length)}`
    } else {
      route = `${prefix}/${rawDocPath.slice(0, -'.md'.length)}`
    }
    return `${route}${hash}`
  }
  return null
}

function rewriteRepoRelativeLinks(markdown, relFileDir, repoMeta, portalRepos) {
  const withSnippets = markdown.replace(
    /^<<<\s+([^\s{]+)(?:\{([^}]+)\})?\s*$/gm,
    (full, relSnippetPath, lang = 'qml') => {
      const resolvedFromDocs = path.posix.normalize(path.posix.join(relFileDir, relSnippetPath))
      const repoRel = resolvedFromDocs.replace(/^(\.\.\/)+/, '')
      const absSnippet = path.join(repoMeta.repoDir, repoRel)
      if (fs.existsSync(absSnippet)) {
        const snippetCode = fs.readFileSync(absSnippet, 'utf8').trimEnd()
        return `\`\`\`${lang}\n${snippetCode}\n\`\`\``
      }
      return full
    }
  )

  return withSnippets.replace(/(\[[^\]]+\]\()([^)]+)(\))/g, (full, prefix, rawUrl, suffix) => {
    const trimmed = rawUrl.trim()
    if (/^https?:\/\//i.test(trimmed)) {
      const internalRoute = rewritePortalDocUrl(trimmed, portalRepos)
      if (internalRoute) {
        return `${prefix}${internalRoute}${suffix}`
      }
      return full
    }
    if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) || trimmed.startsWith('#') || trimmed.startsWith('/')) {
      if (/^#\d/.test(trimmed)) {
        return `${prefix}#_${trimmed.slice(1)}${suffix}`
      }
      return full
    }
    const [pathname, hashPart] = trimmed.split('#')
    const resolvedFromDocs = path.posix.normalize(path.posix.join(relFileDir, pathname))
    if (
      repoMeta.isCore &&
      (resolvedFromDocs === 'contributing' || resolvedFromDocs.startsWith('contributing/'))
    ) {
      const repoRel = `docs/${resolvedFromDocs}`
      const targetPath = path.join(repoMeta.repoDir, repoRel)
      const isDir = fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()
      const kind = isDir ? 'tree' : 'blob'
      const hash = hashPart ? `#${hashPart}` : ''
      return `${prefix}${repoMeta.repoUrl}/${kind}/${repoMeta.commit}/${repoRel}${hash}${suffix}`
    }
    if (resolvedFromDocs.startsWith('../')) {
      const repoRel = resolvedFromDocs.replace(/^(\.\.\/)+/, '')
      const targetPath = path.join(repoMeta.repoDir, repoRel)
      if (REPO_ROOT_PATH_RE.test(repoRel) || fs.existsSync(targetPath)) {
        const isDir = fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()
        const kind = isDir ? 'tree' : 'blob'
        const hash = hashPart ? `#${hashPart}` : ''
        return `${prefix}${repoMeta.repoUrl}/${kind}/${repoMeta.commit}/${repoRel}${hash}${suffix}`
      }
    }
    if (hashPart && /^\d/.test(hashPart)) {
      return `${prefix}${pathname}#_${hashPart}${suffix}`
    }
    return full
  })
}

function injectPortalPlaygroundLinks(content, relPath) {
  if (relPath.startsWith('qml-types/') && relPath !== 'qml-types/index.md') {
    if (relPath === 'qml-types/scrollback.md') {
      return replaceExpected(
        content,
        '(`./build/examples/recipes/inline_repl/qmltui_inline_repl_demo`).',
        '(`./build/examples/recipes/inline_repl/qmltui_inline_repl_demo`, or try `Terminal.Inline` in the [WebAssembly Playground](../playground.md?mode=inline)).',
        'qml-types/scrollback.md recipe link'
      )
    }
    if (relPath === 'qml-types/terminal.md') {
      return replaceExpected(
        content,
        /(\[`examples\/gallery\/Main\.qml`\]\([^)]+\))\./,
        '$1, or run a root `Terminal` live in the [WebAssembly Playground](../playground.md).',
        'qml-types/terminal.md example link'
      )
    }
    return content.replace(
      /\(`\.\/build\/examples\/gallery\/qmltui_gallery --example ([A-Za-z0-9_]+)`\)\./g,
      (full, exampleName) => {
        if (exampleName === 'PtyView') return full
        return `(\`./build/examples/gallery/qmltui_gallery --example ${exampleName}\`, or open in the [WebAssembly Playground](../playground.md?example=${exampleName}.qml)).`
      }
    )
  }

  if (relPath === 'examples.md') {
    let out = replaceExpected(
      content,
      '![QmlTui Interactive Gallery](assets/casts/gallery-tour.gif)',
      '![QmlTui Interactive Gallery](assets/casts/gallery-tour.gif)\n\nYou can also write a complete `Terminal { ... }` application in the browser using the [Try It Yourself Playground](playground.md), browse all interactive components in the [WebAssembly Component Gallery](playground.md?mode=gallery), or inspect the 13 full-scale applications on the [Application Showcase](showcase.md) page.',
      'examples.md gallery intro'
    )
    out = replaceExpected(
      out,
      '| Example | Source File | CLI Command | QML Reference | Recording |\n| :--- | :--- | :--- | :--- | :--- |',
      '| Example | Source File | CLI Command | QML Reference | Playground | Recording |\n| :--- | :--- | :--- | :--- | :--- | :--- |',
      'examples.md table header'
    )
    out = replaceExpected(
      out,
      /^(\|\s*\*\*([A-Za-z0-9_]+)\*\*\s*\|[^|\n]+\|\s*`--example ([A-Za-z0-9_]+)`\s*\|[^|\n]+\|)(\s*(?:\[GIF\]\([^)]+\)|-)\s*\|)$/gm,
      (_full, prefixCols, _label, exampleName, recordingCol) => {
        const pgCell =
          exampleName === 'PtyView'
            ? ' POSIX only |'
            : ` [Open](playground.md?example=${exampleName}.qml) |`
        return `${prefixCols}${pgCell}${recordingCol}`
      },
      'examples.md table rows'
    )
    return out
  }

  if (relPath === 'getting-started.md') {
    let out = replaceExpected(
      content,
      /https:\/\/qmltui\.github\.io\/(?:website\/)?playground\.html/g,
      'playground.md',
      'getting-started.md playground URLs'
    )
    out = replaceExpected(
      out,
      'and showcase apps in [qmltui/apps](https://github.com/qmltui/apps).',
      'and 13 full-scale apps on the [Application Showcase](showcase.md) page (source in [qmltui/apps](https://github.com/qmltui/apps)).',
      'getting-started.md showcase link'
    )
    return out
  }

  return content
}

function copyDocsMarkdown(srcRoot, dstRoot, repoMeta, portalRepos, relDir = '') {
  const entries = fs.readdirSync(path.join(srcRoot, relDir), { withFileTypes: true })
  for (const entry of entries) {
    const relPath = relDir ? path.posix.join(relDir, entry.name) : entry.name
    if (
      (repoMeta.isCore && (relPath === 'contributing' || relPath.startsWith('contributing/'))) ||
      relPath === '.vitepress' ||
      relPath === 'node_modules' ||
      relPath === 'public' ||
      relPath === 'assets' ||
      relPath === 'nav.json' ||
      relPath === 'package.json' ||
      relPath === 'package-lock.json'
    ) {
      continue
    }

    const srcPath = path.join(srcRoot, relPath)
    const dstPath = path.join(dstRoot, relPath)

    if (entry.isDirectory()) {
      fs.mkdirSync(dstPath, { recursive: true })
      copyDocsMarkdown(srcRoot, dstRoot, repoMeta, portalRepos, relPath)
    } else if (entry.isFile() && entry.name.endsWith('.md')) {
      let content = fs.readFileSync(srcPath, 'utf8')
      content = rewriteRepoRelativeLinks(content, relDir || '.', repoMeta, portalRepos)
      if (repoMeta.isCore) {
        content = injectPortalPlaygroundLinks(content, relPath)
      }
      fs.mkdirSync(path.dirname(dstPath), { recursive: true })
      fs.writeFileSync(dstPath, content, 'utf8')
    }
  }
}

function mountNavItems(items, mountPath) {
  const prefix = `/${mountPath}`
  return items.map((item) => {
    const mapped = { text: item.text }
    if (item.link) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(item.link)) {
        mapped.link = item.link
      } else if (item.link === '/' || item.link === '') {
        mapped.link = `${prefix}/`
      } else {
        const normalized = item.link.startsWith('/') ? item.link : `/${item.link}`
        mapped.link = `${prefix}${normalized}`
      }
    }
    if (item.target) mapped.target = item.target
    if (typeof item.collapsed === 'boolean') mapped.collapsed = item.collapsed
    if (Array.isArray(item.items)) {
      mapped.items = mountNavItems(item.items, mountPath)
    }
    return mapped
  })
}

function readExternalRepoNavNode(repoInfo) {
  const navPath = path.join(repoInfo.repoDir, 'docs', 'nav.json')
  if (fs.existsSync(navPath)) {
    const parsed = JSON.parse(fs.readFileSync(navPath, 'utf8'))
    const items = Array.isArray(parsed.items)
      ? mountNavItems(parsed.items, repoInfo.mountPath)
      : [{ text: 'Overview', link: `/${repoInfo.mountPath}/` }]
    return {
      text: parsed.title || repoInfo.title,
      collapsed: typeof parsed.collapsed === 'boolean' ? parsed.collapsed : true,
      items
    }
  }
  return {
    text: repoInfo.title,
    collapsed: true,
    items: [{ text: 'Overview', link: `/${repoInfo.mountPath}/` }]
  }
}

function stageExternalDocRepo(repoInfo, portalRepos) {
  const srcDocsDir = path.join(repoInfo.repoDir, 'docs')
  const dstRoot = path.join(stagedDocsDir, ...repoInfo.mountPath.split('/'))
  fs.mkdirSync(dstRoot, { recursive: true })

  const repoMeta = {
    isCore: false,
    repoDir: repoInfo.repoDir,
    repoUrl: repoInfo.repoUrl,
    commit: repoInfo.commit
  }

  if (fs.existsSync(path.join(srcDocsDir, 'index.md'))) {
    copyDocsMarkdown(srcDocsDir, dstRoot, repoMeta, portalRepos)
  } else if (fs.existsSync(path.join(repoInfo.repoDir, 'README.md'))) {
    let readme = fs.readFileSync(path.join(repoInfo.repoDir, 'README.md'), 'utf8')
    readme = readme.replace(/(\[[^\]]*\]\()docs\/assets\//g, '$1assets/')
    readme = rewriteRepoRelativeLinks(readme, '.', repoMeta, portalRepos)
    fs.writeFileSync(path.join(dstRoot, 'index.md'), readme, 'utf8')
  }

  const assetsSrc = path.join(srcDocsDir, 'assets')
  if (fs.existsSync(assetsSrc)) {
    const assetsDst = path.join(dstRoot, 'assets')
    fs.cpSync(assetsSrc, assetsDst, {
      recursive: true,
      filter: (src) => fs.statSync(src).isDirectory() || ASSET_EXT_RE.test(src)
    })
  }

  return readExternalRepoNavNode(repoInfo)
}

function mergeSidebarNav(coreNav, stagedAddonsNav, stagedStandaloneNav) {
  const sidebar = Array.isArray(coreNav?.sidebar) ? structuredClone(coreNav.sidebar) : []

  if (stagedAddonsNav.length > 0) {
    let addonsGroup = sidebar.find((group) => group.text === 'Official Add-ons')
    if (!addonsGroup) {
      addonsGroup = {
        text: 'Official Add-ons',
        collapsed: false,
        items: [{ text: 'Overview', link: '/addons' }]
      }
      const releaseIdx = sidebar.findIndex((group) => group.text === 'Release Notes')
      if (releaseIdx >= 0) {
        sidebar.splice(releaseIdx, 0, addonsGroup)
      } else {
        sidebar.push(addonsGroup)
      }
    }
    addonsGroup.items = [...(addonsGroup.items || []), ...stagedAddonsNav]
  }

  if (stagedStandaloneNav.length > 0) {
    const releaseIdx = sidebar.findIndex((group) => group.text === 'Release Notes')
    if (releaseIdx >= 0) {
      sidebar.splice(releaseIdx, 0, ...stagedStandaloneNav)
    } else {
      sidebar.push(...stagedStandaloneNav)
    }
  }

  return { sidebar }
}

function upgradeHomeReadme(rawReadmePath, homeFrontmatter, meta) {
  if (!fs.existsSync(rawReadmePath)) return
  let readmeBody = fs.readFileSync(rawReadmePath, 'utf8')
  readmeBody = readmeBody.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n*/, '')
  readmeBody = readmeBody.replace(/^#\s+[^\r\n]+\r?\n+/, '')
  // Strip the static lead paragraph that duplicates the VitePress hero tagline
  readmeBody = readmeBody.replace(/^\*\*QmlTui\*\* is a retained-mode[\s\S]*?\r?\n\r?\n/, '')

  // Inject a live Hello, World! QML block read directly from examples/helloworld/Main.qml
  // so homepage visitors see real QML (with an automatic "▶ Try in Playground" button)
  // between <HomeShowcase /> and the Interactive Component Gallery GIF.
  if (!readmeBody.includes('## Hello, World!')) {
    const helloQmlPath = path.join(meta.qmltuiDir, 'examples', 'helloworld', 'Main.qml')
    if (fs.existsSync(helloQmlPath)) {
      const helloQml = fs.readFileSync(helloQmlPath, 'utf8').trimEnd()
      const helloUrl = `${meta.repoUrl}/blob/${meta.commit}/examples/helloworld/Main.qml`
      const helloSection =
        `## Hello, World!\n\n` +
        `Every QmlTui application starts with a root [\`Terminal\`](qml-types/terminal.md) item. ` +
        `Click **▶ Try in Playground** on [\`examples/helloworld/Main.qml\`](${helloUrl}) below to edit and run it in your browser, ` +
        `or follow the [Getting Started Tutorial](getting-started.md) to build a native CMake binary:\n\n` +
        `\`\`\`qml\n${helloQml}\n\`\`\`\n\n`
      readmeBody = replaceExpected(
        readmeBody,
        '## Interactive Component Gallery',
        `${helloSection}## Interactive Component Gallery`,
        'README.md Hello, World! injection anchor'
      )
    }
  }

  readmeBody = replaceExpected(
    readmeBody,
    /(Browse [^\n]+ in `qmltui_gallery`):\r?\n\r?\n!\[QmlTui Interactive Component Gallery\]\(assets\/casts\/gallery-tour\.gif\)/,
    '$1. **[▶ Try the Component Gallery live in your browser](playground.md?mode=gallery)** or open the **[Try It Yourself Playground](playground.md)** to edit and run QML directly via WebAssembly:\n\n[![QmlTui Interactive Component Gallery](assets/casts/gallery-tour.gif)](playground.md?mode=gallery)',
    'README.md gallery section'
  )

  readmeBody = replaceExpected(
    readmeBody,
    /(\d+(?: complete)?) showcase applications(?: \([^)\n]+\))? in \[qmltui\/apps\]\(https:\/\/github\.com\/qmltui\/apps\)\./,
    '$1 applications on the [Application Showcase](showcase.md) page (source in [qmltui/apps](https://github.com/qmltui/apps)).',
    'README.md showcase link'
  )

  fs.writeFileSync(rawReadmePath, `${homeFrontmatter}\n\n${readmeBody.trimStart()}`, 'utf8')
}

function enhanceAddonsPage(addonsPath, stagedDocsDir, externalRepos) {
  if (!fs.existsSync(addonsPath)) return
  let content = fs.readFileSync(addonsPath, 'utf8')

  const repoById = new Map(externalRepos.map((repo) => [repo.id, repo]))

  const previews = [
    {
      id: 'tvision',
      heading: '## QmlTui TVision',
      gif: 'hello_tvision.gif',
      alt: 'QmlTui.TVision example app (tvision_hello)',
      exampleDir: 'examples/hello_tvision',
      target: 'tvision_hello'
    },
    {
      id: 'markdown',
      heading: '## QmlTui Markdown',
      gif: 'hello_markdown.gif',
      alt: 'QmlTui.Markdown example app (markdown_hello)',
      exampleDir: 'examples/hello_markdown',
      target: 'markdown_hello'
    },
    {
      id: 'charts',
      heading: '## QmlTui Charts',
      gif: 'hello_charts.gif',
      alt: 'QmlTui.Charts example app (charts_hello)',
      exampleDir: 'examples/hello_charts',
      target: 'charts_hello'
    },
    {
      id: 'ptyview',
      heading: '## QmlTui PtyView',
      gif: 'hello_ptyview.gif',
      alt: 'QmlTui.PtyView example app (ptyview_hello)',
      exampleDir: 'examples/hello_ptyview',
      target: 'ptyview_hello'
    },
    {
      id: 'image',
      heading: '## QmlTui Image',
      gif: 'hello_image.gif',
      alt: 'QmlTui.Image example app (image_hello)',
      exampleDir: 'examples/hello_image',
      target: 'image_hello'
    }
  ]

  for (const item of previews) {
    const repo = repoById.get(item.id)
    const relGifPath = `addons/${item.id}/assets/casts/${item.gif}`
    const gifPath = path.join(stagedDocsDir, ...relGifPath.split('/'))
    if (!fs.existsSync(gifPath)) {
      if (repo?.staged) {
        const msg = `Missing staged add-on example GIF: ${relGifPath}`
        if (process.env.QMLTUI_STRICT_SYNC === '1') {
          throw new Error(`[sync-docs] ${msg}`)
        }
        console.warn(`[sync-docs] WARNING: ${msg}`)
      }
      continue
    }
    const repoUrl = repo?.repoUrl || `https://github.com/qmltui/${item.id}`
    const ref = repo?.commit || 'main'
    const exampleUrl = `${repoUrl}/tree/${ref}/${item.exampleDir}`
    content = replaceExpected(
      content,
      `${item.heading}\n`,
      `${item.heading}\n\n![${item.alt}](${relGifPath})\n\n*Recorded from [\`${item.exampleDir}/\`](${exampleUrl}) (\`${item.target}\`).*\n`,
      `addons.md ${item.heading} preview`
    )
  }

  // Link brief showcase app mentions directly to the in-portal Application Showcase sections.
  content = content.replace(
    /(\[`([a-z0-9_]+)`\]\()https:\/\/github\.com\/qmltui\/apps\/tree\/[^/]+\/apps\/([a-z0-9_]+)(\))/g,
    (_full, prefix, _label, appId, suffix) => `${prefix}showcase.md#${appId.replaceAll('_', '-')}${suffix}`
  )

  fs.writeFileSync(addonsPath, content, 'utf8')
}

function stageDocs() {
  const qmltuiDir = resolveQmlTuiRepo()
  const appsDir = resolveQmlTuiAppsRepo()
  const srcDocsDir = path.join(qmltuiDir, 'docs')
  const meta = readQmlTuiMeta(qmltuiDir, appsDir)

  // Resolve external documentation repos (5 official add-ons + meta-qmltui) up front
  // so cross-repo links inside core and add-on docs rewrite to internal portal routes.
  const externalRepos = EXTERNAL_DOC_REPOS.map((spec) => {
    const repoDir = resolveExternalDocRepo(spec)
    const repoUrl = (
      process.env[spec.envGithubUrl] || `https://github.com/${spec.defaultRepo}`
    ).replace(/\/+$/, '')
    const { commit, commitShort } = readGitCommit(repoDir, 'main')
    return {
      ...spec,
      repoDir,
      repoUrl,
      commit,
      commitShort,
      staged: Boolean(repoDir)
    }
  })

  const portalRepos = [
    {
      id: 'qmltui',
      mountPath: '',
      repoUrl: meta.repoUrl,
      staged: true
    },
    ...externalRepos
  ]

  // Clean and recreate staged ./docs directory
  fs.rmSync(stagedDocsDir, { recursive: true, force: true })
  fs.mkdirSync(stagedDocsDir, { recursive: true })

  // 1. Copy Markdown docs from qmltui/docs/
  const coreRepoMeta = {
    isCore: true,
    repoDir: meta.qmltuiDir,
    repoUrl: meta.repoUrl,
    commit: meta.commit
  }
  copyDocsMarkdown(srcDocsDir, stagedDocsDir, coreRepoMeta, portalRepos)

  // 1b. Stage aggregated docs from official add-ons and meta-qmltui
  const stagedAddonsNav = []
  const stagedStandaloneNav = []
  for (const repoInfo of externalRepos) {
    if (!repoInfo.staged) continue
    const navNode = stageExternalDocRepo(repoInfo, portalRepos)
    if (repoInfo.section === 'addons') {
      stagedAddonsNav.push(navNode)
    } else {
      stagedStandaloneNav.push(navNode)
    }
  }

  // 2. Stage showcase GIFs from qmltui-apps if available
  let showcaseGifsCount = 0
  if (appsDir) {
    const appsCastsSrc = path.join(appsDir, 'docs', 'assets', 'casts')
    if (fs.existsSync(appsCastsSrc)) {
      const gifFiles = fs.readdirSync(appsCastsSrc).filter((f) => f.endsWith('.gif')).sort()
      for (const dst of [
        path.join(stagedDocsDir, 'assets', 'showcase'),
        path.join(stagedDocsDir, 'public', 'assets', 'showcase')
      ]) {
        fs.mkdirSync(dst, { recursive: true })
        for (const gif of gifFiles) {
          fs.copyFileSync(path.join(appsCastsSrc, gif), path.join(dst, gif))
        }
      }
      showcaseGifsCount = gifFiles.length
    }
  }

  // 3. Construct README.md / index.md with VitePress home hero frontmatter,
  //    and enrich addons.md with staged add-on example GIF recordings when available.
  const homeFrontmatter = fs.readFileSync(path.join(siteDir, 'home-frontmatter.md'), 'utf8').trim()
  upgradeHomeReadme(path.join(stagedDocsDir, 'README.md'), homeFrontmatter, meta)
  enhanceAddonsPage(path.join(stagedDocsDir, 'addons.md'), stagedDocsDir, externalRepos)

  // 4. Copy site/playground.md, site/showcase.md, site/.vitepress/, and merged nav.json
  fs.copyFileSync(path.join(siteDir, 'playground.md'), path.join(stagedDocsDir, 'playground.md'))

  const showcaseTemplate = fs.readFileSync(path.join(siteDir, 'showcase.md'), 'utf8')
  const renderedShowcase = showcaseTemplate
    .replaceAll('{{APPS_REPO_URL}}', meta.appsRepoUrl)
    .replaceAll('{{APPS_COMMIT}}', meta.appsCommit)
  fs.writeFileSync(path.join(stagedDocsDir, 'showcase.md'), renderedShowcase, 'utf8')

  fs.cpSync(path.join(siteDir, '.vitepress'), path.join(stagedDocsDir, '.vitepress'), {
    recursive: true
  })

  const navJsonSrc = path.join(srcDocsDir, 'nav.json')
  if (fs.existsSync(navJsonSrc)) {
    const coreNav = JSON.parse(fs.readFileSync(navJsonSrc, 'utf8'))
    const mergedNav = mergeSidebarNav(coreNav, stagedAddonsNav, stagedStandaloneNav)
    fs.writeFileSync(
      path.join(stagedDocsDir, '.vitepress', 'nav.json'),
      JSON.stringify(mergedNav, null, 2) + '\n',
      'utf8'
    )
  }

  // 5. Stage recorded GIFs and branding SVGs into ./docs/assets/ and ./docs/public/assets/
  const castsSrc = path.join(srcDocsDir, 'assets', 'casts')
  if (fs.existsSync(castsSrc)) {
    for (const dst of [
      path.join(stagedDocsDir, 'assets', 'casts'),
      path.join(stagedDocsDir, 'public', 'assets', 'casts')
    ]) {
      fs.cpSync(castsSrc, dst, {
        recursive: true,
        filter: (src) => fs.statSync(src).isDirectory() || src.endsWith('.gif')
      })
    }
  }

  const brandingSrc = path.join(srcDocsDir, 'assets', 'branding')
  if (fs.existsSync(brandingSrc)) {
    for (const dst of [
      path.join(stagedDocsDir, 'assets', 'branding'),
      path.join(stagedDocsDir, 'public', 'assets', 'branding')
    ]) {
      fs.cpSync(brandingSrc, dst, {
        recursive: true,
        filter: (src) =>
          fs.statSync(src).isDirectory() || src.endsWith('.svg') || src.endsWith('.png')
      })
    }
  }

  const benchmarksSrc = path.join(srcDocsDir, 'assets', 'benchmarks')
  if (fs.existsSync(benchmarksSrc)) {
    for (const dst of [
      path.join(stagedDocsDir, 'assets', 'benchmarks'),
      path.join(stagedDocsDir, 'public', 'assets', 'benchmarks')
    ]) {
      fs.cpSync(benchmarksSrc, dst, {
        recursive: true,
        filter: (src) =>
          fs.statSync(src).isDirectory() || src.endsWith('.svg') || src.endsWith('.png')
      })
    }
  }

  // 6. Stage WebAssembly playground HTML/JS/types + gallery QML files
  const playgroundOut = path.join(stagedDocsDir, 'public', 'playground')
  const examplesOut = path.join(playgroundOut, 'examples')
  fs.mkdirSync(examplesOut, { recursive: true })

  for (const file of ['index.html', 'qmltui-playground.js', 'qmltui-completion.js', 'types.json']) {
    const src = path.join(wasmWwwDir, file)
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, path.join(playgroundOut, file))
    }
  }

  const galleryDir = path.join(qmltuiDir, 'examples', 'gallery')
  if (fs.existsSync(galleryDir)) {
    const mainQml = path.join(galleryDir, 'Main.qml')
    if (fs.existsSync(mainQml)) {
      fs.copyFileSync(mainQml, path.join(playgroundOut, 'gallery.qml'))
    }
    const galleryExamplesDir = path.join(galleryDir, 'examples')
    if (fs.existsSync(galleryExamplesDir)) {
      const qmlFiles = fs
        .readdirSync(galleryExamplesDir)
        .filter((f) => f.endsWith('.qml') && f !== 'PtyView.qml')
        .sort()
      for (const file of qmlFiles) {
        fs.copyFileSync(path.join(galleryExamplesDir, file), path.join(examplesOut, file))
      }
      fs.writeFileSync(path.join(examplesOut, 'index.json'), JSON.stringify(qmlFiles))
    }
  }

  // 7. Stage prebuilt Qt for WebAssembly playground binary if available
  if (process.env.QMLTUI_WASM_DIR) {
    const customWasmDir = path.resolve(process.env.QMLTUI_WASM_DIR)
    const hasCustomWasm =
      fs.existsSync(path.join(customWasmDir, 'qmltui_playground.js')) &&
      fs.existsSync(path.join(customWasmDir, 'qmltui_playground.wasm'))
    if (!hasCustomWasm) {
      const hint =
        customWasmDir === wasmWwwDir
          ? ' (wasm/www holds static HTML/JS sources; compiled Wasm binaries are output to build-wasm/www)'
          : ''
      const msg = `QMLTUI_WASM_DIR does not contain compiled qmltui_playground.js/.wasm: ${customWasmDir}${hint}`
      if (process.env.QMLTUI_REQUIRE_WASM === '1') {
        throw new Error(msg)
      }
      console.warn(`[sync-docs] WARNING: ${msg}`)
    }
  }

  const wasmCandidates = [
    process.env.QMLTUI_WASM_DIR && path.resolve(process.env.QMLTUI_WASM_DIR),
    path.join(websiteRoot, 'build-wasm', 'www'),
    path.join(websiteRoot, 'build-wasm', 'playground'),
    path.join(websiteRoot, 'build-wasm'),
    path.join(qmltuiDir, 'build-wasm', 'www')
  ].filter(Boolean)

  let wasmFound = false
  for (const cand of wasmCandidates) {
    if (
      fs.existsSync(path.join(cand, 'qmltui_playground.js')) &&
      fs.existsSync(path.join(cand, 'qmltui_playground.wasm'))
    ) {
      for (const art of [
        'qmltui_playground.js',
        'qmltui_playground.wasm',
        'qtloader.js',
        'wasm-meta.json'
      ]) {
        const artPath = path.join(cand, art)
        if (fs.existsSync(artPath)) {
          fs.copyFileSync(artPath, path.join(playgroundOut, art))
        }
      }
      const wasmMetaPath = path.join(cand, 'wasm-meta.json')
      if (fs.existsSync(wasmMetaPath)) {
        try {
          const wasmMeta = JSON.parse(fs.readFileSync(wasmMetaPath, 'utf8'))
          const treeMismatch =
            wasmMeta.sourceTreeHash && meta.sourceTreeHash
              ? wasmMeta.sourceTreeHash !== meta.sourceTreeHash
              : Boolean(wasmMeta.commit && meta.commit && wasmMeta.commit !== meta.commit)
          if (treeMismatch) {
            const detail =
              wasmMeta.commit && meta.commit && wasmMeta.commit === meta.commit
                ? `uncommitted worktree changes on ${meta.commitShort}`
                : `wasm=${wasmMeta.commitShort || 'unknown'} vs qmltui=${meta.commitShort}`
            const msg = `Wasm binary inputs differ from current QmlTui sources (${detail}). Rebuild build-wasm.`
            if (process.env.QMLTUI_REQUIRE_WASM === '1') {
              throw new Error(msg)
            }
            console.warn(`[sync-docs] WARNING: ${msg}`)
          }
        } catch (err) {
          if (process.env.QMLTUI_REQUIRE_WASM === '1') throw err
        }
      }
      wasmFound = true
      break
    }
  }

  if (process.env.QMLTUI_REQUIRE_WASM === '1' && !wasmFound) {
    throw new Error(
      'QMLTUI_REQUIRE_WASM=1 is set, but compiled qmltui_playground.js/.wasm was not found in build-wasm/www. Build it first with qt-cmake -S wasm -B build-wasm && cmake --build build-wasm --parallel (or omit QMLTUI_REQUIRE_WASM=1 for GIF preview mode).'
    )
  }

  // 8. Write build-meta.json into staged docs/.vitepress/
  const buildMeta = {
    version: meta.version,
    commit: meta.commit,
    commitShort: meta.commitShort,
    repoUrl: meta.repoUrl,
    appsRepoUrl: meta.appsRepoUrl,
    appsCommit: meta.appsCommit,
    showcaseStaged: showcaseGifsCount > 0,
    wasmStaged: wasmFound,
    externalRepos: externalRepos.map((repo) => ({
      id: repo.id,
      title: repo.title,
      section: repo.section,
      mountPath: repo.mountPath,
      repoUrl: repo.repoUrl,
      commit: repo.commit,
      commitShort: repo.commitShort,
      staged: repo.staged
    }))
  }
  fs.writeFileSync(
    path.join(stagedDocsDir, '.vitepress', 'build-meta.json'),
    JSON.stringify(buildMeta, null, 2) + '\n',
    'utf8'
  )

  const stagedExternalSummary = externalRepos
    .filter((r) => r.staged)
    .map((r) => `${r.id}@${r.commitShort}`)
    .join(', ')

  console.log(
    `[sync-docs] Synced docs from ${qmltuiDir} (v${meta.version} @ ${meta.commitShort}, external=[${stagedExternalSummary}], showcaseGifs=${showcaseGifsCount}, wasm=${wasmFound ? 'yes' : 'fallback-gif'})`
  )
}

stageDocs()
