import { presentProgramMajors } from '../public/program-majors.js';
import { buildQualificationCatalog } from '../public/qualification-matrix.js';
import { buildAcademicScoreCatalog } from '../public/academic-score-catalog.js';
import { isListedProgram } from '../public/catalog-offerings.js';

function summarize(p) {
  const { id, version, year, school, code, name, englishName, direction, channel,
    mergedProgramIds, majors, majorsInferred, catalogOffering } = p;
  return { id, version, year, school, code, name, englishName, direction, channel,
    mergedProgramIds, majors, majorsInferred, catalogOffering, languageCount: p.language.length,
    tuition: p.tuition && { status: p.tuition.status, amount: p.tuition.amount, currency: p.tuition.currency, period: p.tuition.period },
    rounds: p.rounds.map(({ intake, period, applyStart, applyEnd }) => ({ intake, period, applyStart, applyEnd })) };
}

function catalogView(rows) {
  const records = rows.map(row => row.program).filter(p => !p.mergedInto);
  const programs = records.filter(isListedProgram);
  const unlistedPrograms = records.filter(p => !isListedProgram(p)).map(presentProgramMajors);
  const presented = programs.map(presentProgramMajors);
  const summaries = presented.map(summarize);
  let references;
  return {
    programs,
    forPage(view, target = '') {
      if (view === 'full') return { programs: presented, unlistedPrograms };
      if (view === 'selection') return { programs: summaries, catalogView: view };
      const fields = summaries.map((p, i) => {
        const selected = view === 'school' ? p.school === target : p.id === target || p.mergedProgramIds?.includes(target);
        return selected ? presented[i] : p;
      });
      // Detail matrices also list qualifications and score types found at other schools.
      references ??= { qualifications: buildQualificationCatalog(programs), scores: buildAcademicScoreCatalog(programs) };
      const unlisted = view === 'program' ? unlistedPrograms.filter(p => p.id === target || p.mergedProgramIds?.includes(target)) : [];
      return { programs: fields, ...(unlisted.length ? { unlistedPrograms: unlisted } : {}), catalogView: view, catalogTarget: target, catalogReferences: references };
    },
  };
}

export const postgresProgramChanges = `
  SELECT p.id, p.xmin::text AS stamp,
         CASE WHEN (?::jsonb ->> p.id) = p.xmin::text THEN NULL ELSE p.data END AS data
  FROM programs p ORDER BY p.id`;

export function createSelectionCatalog(db) {
  let previous = new Map();
  let lastView;
  const read = db.prepare(db.kind === 'postgres' ? postgresProgramChanges : 'SELECT id, data FROM programs ORDER BY id');
  function snapshot() {
    // The row stamps and any changed payloads come from one PostgreSQL snapshot.
    // A merge can change a row without incrementing its business version.
    const base = previous;
    const view = lastView;
    const stamps = Object.fromEntries(Array.from(base, ([id, entry]) => [id, entry.stamp]));
    return {
      stamps: JSON.stringify(stamps),
      resolve(rows) {
        if (view && rows.length === base.size && rows.every(row => row.data === null)) return view;
        const next = new Map(rows.map(row => [row.id, row.data === null ? base.get(row.id) :
          { stamp: row.stamp, program: JSON.parse(row.data) }]));
        const nextView = catalogView([...next.values()]);
        previous = next;
        lastView = nextView;
        return nextView;
      },
    };
  }
  async function load() {
    if (db.kind !== 'postgres') return catalogView((await read.all()).map(row => ({ program: JSON.parse(row.data) })));
    const current = snapshot();
    return current.resolve(await read.all(current.stamps));
  }
  return { load, snapshot };
}
