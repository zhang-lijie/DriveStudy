import fs from 'node:fs';
import path from 'node:path';
import {
  buildImportReport,
  normalizeLicenseTypes,
  selectQuestionsWithAnswers,
  UNRESOLVED_LICENSE_TYPE,
} from './bank-tools.mjs';

const projectRoot = process.cwd();
const csvPath = path.join(projectRoot, 'question_bank.csv');
const imageMapPath = path.join(projectRoot, 'imgmap.csv');
const outputPath = path.join(projectRoot, 'src', 'data', 'questions.json');
const onlyValidate = process.argv.includes('--validate-only');

function parseCsv(input) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (char === '"') {
      if (quoted && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(field);
      field = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && input[index + 1] === '\n') index += 1;
      row.push(field);
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  row.push(field);
  if (row.some((value) => value !== '')) rows.push(row);

  const headers = rows.shift().map((header) => header.replace(/^\uFEFF/, '').trim());
  return rows.map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? '').trim()])),
  );
}

function findImage(questionId, imageMap, imageFiles) {
  const mapped = imageMap.find((row) => row.question_ids.split(/\s+/).includes(questionId));
  if (!mapped) {
    const direct = imageFiles.find((file) =>
      path.basename(file, path.extname(file)).toLowerCase().replace(/^new_/, '') === questionId,
    );
    return direct ? `/${direct.replaceAll(path.sep, '/')}` : undefined;
  }

  const mappedName = mapped.imgname.replace(/^NEW_/i, '').toLowerCase();
  const direct = imageFiles.find((file) => {
    const name = path.basename(file, path.extname(file)).toLowerCase().replace(/^new_/, '');
    return name === mappedName;
  });
  return direct ? `/${direct.replaceAll(path.sep, '/')}` : undefined;
}

function scanFiles(directory) {
  if (!fs.existsSync(directory)) return [];
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return scanFiles(absolute);
    return [absolute];
  });
}

function inferQuestionType(row) {
  const options = ['A', 'B', 'C', 'D']
    .map((key) => row[key])
    .filter((option) => option !== '');
  if (options.length === 0 && ['对', '错'].includes(row['答案'])) return 'judgment';
  if (/[，,]/.test(row['答案']) || /^[A-D]{2,4}$/.test(row['答案'])) return 'multiple';
  return 'single';
}

function inferAnswers(row) {
  const value = row['答案'].trim();
  if (['对', '错'].includes(value)) return [value];
  if (/^[A-D]{2,4}$/.test(value)) {
    return value.split('');
  }
  return value
    .split(/[,，]/)
    .map((answer) => answer.trim())
    .filter((answer) => ['A', 'B', 'C', 'D'].includes(answer));
}

if (!fs.existsSync(csvPath)) {
  throw new Error(`找不到题库: ${csvPath}`);
}

const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
const imageMap = fs.existsSync(imageMapPath)
  ? parseCsv(fs.readFileSync(imageMapPath, 'utf8'))
  : [];
const imageFiles = scanFiles(path.join(projectRoot, 'img')).map((file) => path.relative(projectRoot, file));
const audioFiles = new Set(
  scanFiles(path.join(projectRoot, 'public', 'audio')).map((file) => path.basename(file, path.extname(file))),
);
const generatedAudioIdPattern = /^\d+(?:-exp)?$/;
const generatedAudioIds = new Set(
  [...audioFiles].filter((name) => generatedAudioIdPattern.test(name)),
);

const importedQuestions = rows.map((row) => {
  const options = ['A', 'B', 'C', 'D']
    .filter((key) => row[key])
    .map((key) => ({ id: key, text: row[key].replace(new RegExp(`^${key}:\\s*`), '') }));
  const stemImage = findImage(row['id'], imageMap, imageFiles);
  const narrationAudio = audioFiles.has(row['id'])
    ? `/audio/${row['id']}.mp3`
    : undefined;
  const explanationAudio = generatedAudioIds.has(`${row['id']}-exp`)
    ? `/audio/${row['id']}-exp.mp3`
    : undefined;
  const { licenseTypes, unknownCategories } = normalizeLicenseTypes(row['分类标记']);

  return {
    id: row['id'],
    sourceType: row['题型'],
    type: inferQuestionType(row),
    stem: row['题干'],
    options,
    answers: inferAnswers(row),
    explanation: row['解析'].replace(/^解释：/, '').trim(),
    chapter: Number(row['章节'] || 0),
    categories: row['分类标记']
      .split(',')
      .map((category) => category.trim())
      .filter(Boolean),
    licenseTypes: licenseTypes.length > 0 ? licenseTypes : [UNRESOLVED_LICENSE_TYPE],
    licenseTypesPending: licenseTypes.length === 0,
    unknownCategories,
    media: {
      stemImage,
      narrationAudio,
      explanationAudio,
    },
  };
});

const importReport = buildImportReport(importedQuestions);
const questions = selectQuestionsWithAnswers(importedQuestions).map(
  ({ licenseTypesPending: _licenseTypesPending, unknownCategories: _unknownCategories, ...question }) => question,
);

console.log(JSON.stringify({
  sourceRows: rows.length,
  imported: questions.length,
  skippedRows: importedQuestions.length - questions.length,
  withImages: questions.filter((question) => question.media.stemImage).length,
  withNarration: questions.filter((question) => question.media.narrationAudio).length,
  ...importReport,
  unknownCategories: [...new Set(importedQuestions.flatMap((question) => question.unknownCategories))],
  pendingLicenseTypes: questions.filter((question) =>
    question.licenseTypes.length === 1 && question.licenseTypes[0] === UNRESOLVED_LICENSE_TYPE,
  ).length,
}, null, 2));

if (importReport.duplicateIds.length > 0 || importReport.conflictingAnswers.length > 0) {
  throw new Error('题库导入检查失败，现有题库未写入，请查看导入报告');
}

if (onlyValidate) {
  console.log('验证模式完成，未写入题库文件');
  process.exit(0);
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
if (fs.existsSync(outputPath)) {
  const backupPath = `${outputPath}.backup`;
  fs.copyFileSync(outputPath, backupPath);
  console.log(`Backup: ${path.relative(projectRoot, backupPath)}`);
}
fs.writeFileSync(outputPath, `${JSON.stringify(questions, null, 2)}\n`);
console.log(` Wrote ${path.relative(projectRoot, outputPath)}`);
