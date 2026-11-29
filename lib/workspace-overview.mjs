import { postgresProgramChanges } from './selection-catalog.mjs';

export function studentFromRow(row) {
  return { ...JSON.parse(row.data), updatedAt: row.updated_at, updatedBy: row.actor };
}

// The selection pages use a source's name when a reader opens its evidence.
// Detailed document status and review fields are loaded by their own pages.
export function createWorkspaceOverview(db, catalog) {
  if (db.kind !== 'postgres') {
    async function read() {
      const [students, documents, team, revision, rules] = await Promise.all([
        db.prepare('SELECT data, updated_at, actor FROM students ORDER BY updated_at DESC').all(),
        db.prepare("SELECT id, json_extract(data, '$.name') AS name FROM documents").all(),
        db.prepare('SELECT id, name, login FROM users').all(),
        db.prepare("SELECT value FROM meta WHERE key='revision'").get(),
        catalog.load(),
      ]);
      return { students: students.map(studentFromRow), documents, team, revision: revision?.value, ...rules.forPage('selection') };
    }
    return { read };
  }

  // One database snapshot and one connection. Only changed source names
  // require opening a document's large JSON payload.
  const sourceChanges = `
    SELECT id, xmin::text AS stamp,
           CASE WHEN (?::jsonb ->> id) = xmin::text THEN NULL ELSE data::json->>'name' END AS name
    FROM documents`;
  const sourceReader = db.prepare(sourceChanges);
  const workspace = db.prepare(`
    SELECT (SELECT value FROM meta WHERE key='revision') AS revision,
      COALESCE((SELECT json_agg(s ORDER BY s.updated_at DESC)
                FROM (SELECT data, updated_at, actor FROM students) s), '[]'::json) AS students,
      COALESCE((SELECT json_agg(t) FROM (SELECT id, name, login FROM users) t), '[]'::json) AS team,
      COALESCE((SELECT json_agg(p ORDER BY p.id) FROM (${postgresProgramChanges}) p), '[]'::json) AS programs,
      COALESCE((SELECT json_agg(d) FROM (${sourceChanges}) d), '[]'::json) AS documents`);
  let sources = new Map();
  const sourceStamps = previous => JSON.stringify(Object.fromEntries(Array.from(previous, ([id, source]) => [id, source.stamp])));
  function resolveSources(previous, documents) {
    sources = new Map(documents.map(row => {
      const cached = previous.get(row.id);
      const source = cached?.stamp === row.stamp ? cached : { stamp: row.stamp, document: { id: row.id, name: row.name } };
      return [row.id, source];
    }));
    return Array.from(sources.values(), source => source.document);
  }
  return {
    async prepareSources() {
      const previous = sources;
      resolveSources(previous, await sourceReader.all(sourceStamps(previous)));
    },
    async read() {
      const previous = sources, rules = catalog.snapshot();
      const { students, team, revision, programs, documents } = await workspace.get(rules.stamps, sourceStamps(previous));
      return { students: students.map(studentFromRow), team, revision,
        documents: resolveSources(previous, documents), ...rules.resolve(programs).forPage('selection') };
    },
  };
}
