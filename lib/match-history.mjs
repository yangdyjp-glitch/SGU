export async function matchHistory(db, params) {
  const student = params.get('studentId');
  const page = Number(params.get('page') || 1);
  const size = params.has('page') ? 30 : 200;
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000) return [];
  const pg = db.kind === 'postgres';
  const statuses = ['pass','conditional','unknown','fail'];
  const name = pg ? "data::jsonb#>>'{student,name}'" : "json_extract(data,'$.student.name')";
  const simulation = pg ? "data::jsonb->>'simulation'" : "json_extract(data,'$.simulation')";
  const states = pg
    ? "(SELECT json_agg(value->>'state')::text FROM jsonb_array_elements(data::jsonb->'results'))"
    : "(SELECT json_group_array(json_extract(value,'$.state')) FROM json_each(data,'$.results'))";
  const where = student ? 'WHERE student_id=?' : '';
  const rows = await db.prepare(`SELECT id,student_id,actor,created_at,${name} AS name,
    ${simulation} AS simulation,${states} AS states FROM matches ${where}
    ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?`).all(...(student ? [student] : []),size,(page-1)*size);
  return rows.map(row=>{
    const values=JSON.parse(row.states || '[]');
    return {id:row.id,studentId:row.student_id,name:row.name,actor:row.actor,createdAt:row.created_at,
      counts:Object.fromEntries(statuses.map(state=>[state,values.filter(v=>v===state).length])),
      simulation:row.simulation==='true'||row.simulation===1};
  });
}
