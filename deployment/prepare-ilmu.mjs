import { execFileSync } from 'node:child_process'
import { copyFile, mkdir, mkdtemp, readdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = fileURLToPath(new URL('../', import.meta.url))
const sources = [
  'api/parse.ts',
  'api/_lib/llm/ilmu.ts',
  'src/lib/documentExtraction.ts',
  'src/lib/documentPrivacy.ts',
  'src/lib/calculatorForm.ts',
  'src/lib/quoteForm.ts',
]
execFileSync('git', ['ls-files', '--error-unmatch', '--', ...sources], { cwd: repo, stdio: 'pipe' })

// Compile only the parse handler and its import graph with the project's locked compiler.
const work = await mkdtemp(path.join(tmpdir(), 'solar-ilmu-'))
const compiled = path.join(work, 'compiled')
const deploy = path.join(work, 'deploy')
const tsconfig = path.join(work, 'tsconfig.json')
await writeFile(tsconfig, JSON.stringify({
  compilerOptions: {
    rootDir: repo, outDir: compiled, module: 'NodeNext', moduleResolution: 'NodeNext',
    target: 'ES2022', lib: ['ES2022', 'DOM'], strict: true, skipLibCheck: true,
    types: ['node'], typeRoots: [path.join(repo, 'node_modules/@types')],
    noEmitOnError: true, removeComments: true, sourceMap: false, declaration: false,
  },
  files: [path.join(repo, 'api/parse.ts')],
}))
execFileSync(process.execPath, [path.join(repo, 'node_modules/typescript/bin/tsc'), '-p', tsconfig], { stdio: 'inherit' })

const scripts = sources.map(file => file.replace(/\.ts$/, '.js'))
const emitted = await readdir(compiled, { recursive: true, withFileTypes: true })
const files = emitted.filter(entry => entry.isFile())
  .map(entry => path.relative(compiled, path.join(entry.parentPath, entry.name)).split(path.sep).join('/'))
if (files.sort().join('\n') !== [...scripts].sort().join('\n')) {
  throw new Error('The parse dependency graph changed. Review its emitted files before updating the upload list.')
}
for (const file of scripts) {
  const destination = path.join(deploy, file)
  await mkdir(path.dirname(destination), { recursive: true })
  await copyFile(path.join(compiled, file), destination)
}

const json = value => JSON.stringify(value, null, 2) + '\n'
await mkdir(path.join(deploy, 'public'))
await writeFile(path.join(deploy, 'public/robots.txt'), 'User-agent: *\nDisallow: /\n')
await writeFile(path.join(deploy, 'package.json'), json({
  name: 'solar-checker-ilmu-backend', private: true, type: 'module', engines: { node: '24.x' },
}))
await writeFile(path.join(deploy, 'vercel.json'), json({
  $schema: 'https://openapi.vercel.sh/vercel.json', framework: null, outputDirectory: 'public',
  functions: { 'api/parse.js': { maxDuration: 60 } },
}))

// Keep files created by a later link or by local verification outside the upload.
const payload = [...scripts, 'package.json', 'vercel.json', 'public/robots.txt']
const dirs = ['api', 'api/_lib', 'api/_lib/llm', 'src', 'src/lib', 'public']
await writeFile(path.join(deploy, '.vercelignore'), ['**', ...dirs.map(dir => '!' + dir),
  ...payload.map(file => '!' + file), ''].join('\n'))
console.log('Prepared standalone Node 24 document function (' + payload.length + ' payload files)')
console.log(deploy)
