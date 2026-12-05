import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const sourceCandidates = [
  path.join(rootDir, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco', 'gltf'),
  path.join(rootDir, 'node_modules', 'three', 'examples', 'jsm', 'libs', 'draco'),
];

const targetDir = path.join(rootDir, 'public', 'draco');
const filesToCopy = [
  'draco_decoder.js',
  'draco_decoder.wasm',
  'draco_wasm_wrapper.js',
];

const sourceDir = sourceCandidates.find((dir) =>
  filesToCopy.every((file) => fs.existsSync(path.join(dir, file)))
);

if (!sourceDir) {
  console.error('[copy-draco] 找不到 Three.js 內建的 Draco 解碼器檔案，請先執行 npm install。');
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });

let copiedCount = 0;
for (const file of filesToCopy) {
  const src = path.join(sourceDir, file);
  const dst = path.join(targetDir, file);
  const srcStat = fs.statSync(src);
  const needsCopy =
    !fs.existsSync(dst) ||
    fs.statSync(dst).size !== srcStat.size;

  if (needsCopy) {
    fs.copyFileSync(src, dst);
    copiedCount += 1;
  }
}

console.log(`[copy-draco] Draco 解碼器已就緒（來源：${path.relative(rootDir, sourceDir)}，更新 ${copiedCount} 檔）`);
