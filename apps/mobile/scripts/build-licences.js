/**
 * Gathers the licences of what goes into the app (its JavaScript libraries, the
 * native code, the fonts, the image model) in src/features/about/softwareLicences.ts,
 * which the page « Licences » shows. Run it again when a library changes:
 *
 *   node scripts/build-licences.js
 *
 * Only the libraries found in the bundle count: most of node_modules builds the
 * app and never leaves this machine.
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const TEXTS = path.join(__dirname, 'licences');
const OUTPUT = path.join(ROOT, 'src/features/about/softwareLicences.ts');
const LICENCE_FILE = /^(licen[sc]e|copying)(\.(md|txt))?$/i;

// Libraries that ship without their licence: the file that gives it, from the
// same repository.
const ELSEWHERE = {
  'expo-router': 'node_modules/expo/LICENSE',
  'metro-runtime': 'scripts/licences/metro.txt',
  'onnxruntime-common': 'ios/Pods/onnxruntime-c/LICENSE',
  'onnxruntime-react-native': 'ios/Pods/onnxruntime-c/LICENSE',
  'standard-navigation': 'scripts/licences/standard-navigation.txt',
};
const REACT_NATIVE = 'node_modules/react-native/LICENSE';

// What the native frameworks carry (React Native, expo-image-manipulator,
// expo-camera), and the image model. The texts come from their repositories.
const NATIVE = [
  { name: 'boost' },
  { name: 'double-conversion' },
  { name: 'fast_float' },
  { name: 'fmt' },
  { name: 'folly', copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.' },
  { name: 'glog' },
  { name: 'libwebp' },
  { name: 'SDWebImage' },
  { name: 'SDWebImageWebPCoder' },
  { name: 'SocketRocket' },
  { name: 'ZXingObjC', copyright: 'Copyright 2012 ZXing authors' },
  {
    name: 'DINOv2',
    label: 'DINOv2 (converti au format ONNX, en 8 bits)',
    copyright: 'Copyright (c) Meta Platforms, Inc. and affiliates.',
  },
];

const NAMES = [
  [/apache license/i, 'Apache License 2.0'],
  [/sil open font license/i, 'SIL Open Font License 1.1'],
  [/boost software license/i, 'Boost Software License 1.0'],
  [/redistribution and use (of this software )?in source/i, 'BSD'],
  [/without restriction, including/i, 'MIT'],
  [/provided that the above copyright notice/i, 'ISC'],
  [/for any purpose with or without fee/i, '0BSD'],
];

function bundledPackages() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'licences-'));
  try {
    execFileSync(
      'npx',
      ['expo', 'export', '-p', 'ios', '--source-maps', '--output-dir', folder],
      { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] },
    );
    const scripts = path.join(folder, '_expo/static/js/ios');
    const map = fs.readdirSync(scripts).find((file) => file.endsWith('.map'));
    const { sources } = JSON.parse(fs.readFileSync(path.join(scripts, map), 'utf8'));
    const folders = new Set();
    for (const source of sources) {
      const found = /^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(source);
      if (found) {
        folders.add(path.join(ROOT, found[1].replace(ROOT, '')));
      }
    }
    return [...folders];
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

/** The licence files of a package: the fonts have two, of their code and of the letters. */
function licencesOf(folder) {
  const { name } = JSON.parse(fs.readFileSync(path.join(folder, 'package.json'), 'utf8'));
  const own = fs
    .readdirSync(folder)
    .filter((file) => LICENCE_FILE.test(file) || file === 'LICENSE_FONT')
    .map((file) => path.join(folder, file));
  if (own.length > 0) {
    // « @expo-google-fonts/inter » is the code around the letters, « Inter » the letters.
    const letters = path.basename(name).replace(/^./, (first) => first.toUpperCase());
    return own.map((file) => (file.endsWith('_FONT') ? { name: letters, file } : { name, file }));
  }
  const other = ELSEWHERE[name] ?? (name.startsWith('@react-native/') ? REACT_NATIVE : undefined);
  if (other === undefined) {
    throw new Error(`${name} has no licence file: say in ELSEWHERE where it is.`);
  }
  return [{ name, file: path.join(ROOT, other) }];
}

const COPYRIGHT = /^\s*(copyright\b(?! (notice|holder|owner|license|statement)).*|\(c\) .*|©.*)$/i;

function read({ name, file, label = name, copyright }) {
  const lines = fs.readFileSync(file, 'utf8').replaceAll('\r', '').split('\n');
  // The Apache licence ends with a model of notice: its copyright is nobody's.
  const isApache = /apache license/i.test(lines.slice(0, 5).join(' '));
  const isRule = (line) => /^\s*[-=]{4,}\s*$/.test(line);
  const isNotice = (line) => !isApache && COPYRIGHT.test(line) && !/^\s*copyright notice/i.test(line);
  const notices = copyright === undefined ? lines.filter(isNotice) : [copyright];
  const kept = lines.filter((line) => !isNotice(line) && !isRule(line)).join('\n');
  const text = kept
    // The paragraphs are set again by the phone, over its own width.
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.replace(/^#+ /, '').replace(/\s+/g, ' ').trim())
    .filter((paragraph) => paragraph && !/^(the )?(mit|isc) licen[sc]e( \(mit\))?$/i.test(paragraph))
    .join('\n\n');
  return {
    label,
    copyright: notices.map((line) => line.trim()).join('\n'),
    text,
    licence: NAMES.find(([pattern]) => pattern.test(kept.replace(/\s+/g, ' ')))?.[1],
  };
}

const found = [
  ...bundledPackages().flatMap(licencesOf),
  ...NATIVE.map((one) => ({ ...one, file: path.join(TEXTS, `${one.name}.txt`) })),
].map(read);

// One text for all that share it, whatever its line breaks and its quotes. The
// Apache licence and that of the fonts are the same everywhere, but for a link.
const groups = new Map();
for (const { label, copyright, text, licence } of found) {
  if (licence === undefined) {
    throw new Error(`The licence of ${label} is not one of NAMES.`);
  }
  const key = /Apache|SIL/.test(licence) ? licence : text.toLowerCase().replace(/[^a-z0-9]/g, '');
  const group = groups.get(key) ?? { licence, text, holders: new Map() };
  const names = group.holders.get(copyright) ?? new Set();
  group.holders.set(copyright, names.add(label));
  groups.set(key, group);
}
const licences = [...groups.values()]
  .map(({ licence, text, holders }) => ({
    licence,
    works: [...holders]
      .map(([copyright, names]) => ({ names: [...names].sort().join(', '), copyright }))
      .sort((a, b) => a.names.localeCompare(b.names)),
    text,
  }))
  .sort((a, b) => a.licence.localeCompare(b.licence) || b.works.length - a.works.length);

fs.writeFileSync(
  OUTPUT,
  `// Written by scripts/build-licences.js: do not edit.

export type Licence = {
  licence: string;
  /** What is under it, by holder of the rights. */
  works: readonly { names: string; copyright: string }[];
  text: string;
};

export const LICENCES: readonly Licence[] = ${JSON.stringify(licences, null, 2)};
`,
);
console.log(`${found.length} licences, ${licences.length} texts.`);
