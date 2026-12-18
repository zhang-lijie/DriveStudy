import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const licenseConfig = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'src', 'data', 'licenseConfig.json'), 'utf8'),
);

export const UNRESOLVED_LICENSE_TYPE = licenseConfig.unresolvedLicenseType;

export const categoryLicenseMap = {
  c1: 'C1',
  c2: 'C2',
  c3: 'C3',
  c4: 'C4',
  c5: 'C5',
  a1: 'A1',
  a2: 'A2',
  a3: 'A3',
  b1: 'B1',
  b2: 'B2',
  d1: 'D',
  e1: 'E',
  f1: 'F',
  s1: 'S1',
  h1: 'B1',
  m1: 'A1',
  m2: 'A2',
  w1: 'D',
  w2: 'E',
};

export function normalizeLicenseTypes(categoryText) {
  const aliases = categoryText
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const mapped = aliases
    .map((alias) => categoryLicenseMap[alias])
    .filter((license) => Boolean(license));
  const licenseTypes = [...new Set(mapped)];
  const unknownCategories = aliases.filter((alias) => !categoryLicenseMap[alias]);

  return { licenseTypes, unknownCategories };
}

function questionContentKey(question) {
  return JSON.stringify([
    question.stem,
    question.options.map((option) => [option.id, option.text, option.image ?? '']),
    question.media?.stemImage ?? '',
  ]);
}

export function buildImportReport(questions) {
  const duplicateIds = [];
  const seenIds = new Set();
  const answerGroups = new Map();

  for (const question of questions) {
    if (seenIds.has(question.id)) duplicateIds.push(question.id);
    seenIds.add(question.id);

    const key = questionContentKey(question);
    const group = answerGroups.get(key) ?? { key, ids: [], answers: new Set() };
    group.ids.push(question.id);
    group.answers.add(JSON.stringify(question.answers));
    answerGroups.set(key, group);
  }

  const conflictingAnswers = [...answerGroups.values()]
    .filter((group) => group.answers.size > 1)
    .map((group) => ({
      key: group.key,
      ids: [...new Set(group.ids)],
      answers: [...group.answers].map((answer) => JSON.parse(answer)),
    }));

  return { duplicateIds, conflictingAnswers };
}

export function selectQuestionsWithAnswers(questions) {
  return questions.filter((question) => {
    if (!question.answers?.length) return false;
    const allowedAnswers = question.type === 'judgment'
      ? ['对', '错']
      : question.options.map((option) => option.id);
    return question.answers.every((answer) => allowedAnswers.includes(answer));
  });
}
