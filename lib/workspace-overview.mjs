export function studentFromRow(row) {
  return { ...JSON.parse(row.data), updatedAt: row.updated_at, updatedBy: row.actor };
}

// The selection pages use a source's name when a reader opens its evidence.
// Detailed document status and review fields are loaded by their own pages.
export function createWorkspaceOverview(db) {
  if (db.kind !== 'postgres') {
    return async () => {
      const [students, documents, team, revision] = await Promise.all([
        db.prepare('SELECT data, updated_at, actor FROM students ORDER BY updated_at DESC').all(),
        db.prepare("SELECT id, json_extract(data, '$.name') AS name FROM documents").all(),
        db.prepare('SELECT id, name, login FROM users').all(),
        db.prepare("SELECT value FROM meta WHERE key='revision'").get(),
      ]);
      return { students: students.map(studentFromRow), documents, team, revision: revision?.value };
    };
  }

  // One database snapshot and one connection. Only changed source names
  // require opening a document's large JSON payload.
  const read = db.prepare(`
    SELECT (SELECT value FROM meta WHERE key='revision') AS revision,
      COALESCE((SELECT json_agg(s ORDER BY s.updated_at DESC)
                FROM (SELECT data, updated_at, actor FROM students) s), '[]'::json) AS students,
      COALESCE((SELECT json_agg(t) FROM (SELECT id, name, login FROM users) t), '[]'::json) AS team,
      COALESCE((SELECT json_agg(d) FROM (
        SELECT id, xmin::text AS stamp,
               CASE WHEN (?::jsonb ->> id) = xmin::text THEN NULL ELSE data::json->>'name' END AS name
        FROM documents
      ) d), '[]'::json) AS documents`);
  let sources = new Map();
  return async () => {
    const previous = sources;
    const stamps = Object.fromEntries(Array.from(previous, ([id, source]) => [id, source.stamp]));
    const { students, team, revision, documents } = await read.get(JSON.stringify(stamps));
    sources = new Map(documents.map(row => {
      const cached = previous.get(row.id);
      const source = cached?.stamp === row.stamp ? cached : { stamp: row.stamp, document: { id: row.id, name: row.name } };
      return [row.id, source];
    }));
    return { students: students.map(studentFromRow), team, revision,
      documents: Array.from(sources.values(), source => source.document) };
  };
}
