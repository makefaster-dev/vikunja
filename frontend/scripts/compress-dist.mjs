#!/usr/bin/env node
// Emits .br and .gz siblings for compressible dist assets so the server can
// serve max-compression bodies without spending CPU at request time.
// index.html is skipped: the server templates config into it at runtime.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, extname, basename } from 'node:path'
import { brotliCompressSync, gzipSync, constants } from 'node:zlib'

const root = process.argv[2] ?? 'dist'
const compressible = new Set(['.js', '.mjs', '.css', '.svg', '.json', '.webmanifest', '.txt', '.map', '.ico', '.wav'])
const minSize = 1024

let count = 0
let saved = 0

function walk(dir) {
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const path = join(dir, entry.name)
		if (entry.isDirectory()) {
			walk(path)
			continue
		}
		const ext = extname(entry.name)
		if (!compressible.has(ext) || basename(entry.name) === 'index.html') continue
		if (statSync(path).size < minSize) continue

		const raw = readFileSync(path)
		const br = brotliCompressSync(raw, {
			params: {
				[constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
				[constants.BROTLI_PARAM_SIZE_HINT]: raw.length,
			},
		})
		const gz = gzipSync(raw, { level: constants.Z_BEST_COMPRESSION })
		if (br.length < raw.length) {
			writeFileSync(path + '.br', br)
			saved += raw.length - br.length
			count++
		}
		if (gz.length < raw.length) {
			writeFileSync(path + '.gz', gz)
		}
	}
}

walk(root)
console.log(`compress-dist: wrote ${count} brotli siblings, ${(saved / 1024 / 1024).toFixed(1)}MB saved vs identity`)
