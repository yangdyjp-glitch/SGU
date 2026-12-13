export function handoff(snapshot, index) {
  const r = snapshot.results[index];
  const p = snapshot.programs.find(p=>p.id===r?.programId);
  if(!r || !p) return null;
  const round = p.rounds?.find(row=>row.id===r.roundId);
  const source=round?.source;
  const todo = [...new Set([...(r.missing||[]),...(r.conditions||[])].map(s=>typeof s==='string'?s:s?.reason||s?.label).filter(Boolean))];
  const lines=[
    (snapshot.simulation?'【模拟成绩，非实际成绩】':'【实际成绩匹配】')+'仅供选校筹备，尚未确认递交',
    '选校档案 '+snapshot.student.name+' · v'+snapshot.student.revision,
    [p.school,p.code,p.name,p.year+' 年度'].filter(Boolean).join(' · '),
    r.intake+' 入学 · 第'+r.round+'轮 · '+r.label,
    '申请截止 '+(round?.applyEnd || '待核实')+' '+[round?.endTime,round?.timezone].filter(Boolean).join(' '),
    '待核实条件 '+(todo.join('、')||'请复核材料与原文'),
    '规则 v'+r.version+' · '+[source?.sourceId||p.sourceIds?.join('、'),source?.page?'第 '+source.page+' 页':'',source?.ruleId].filter(Boolean).join(' · '),
    '匹配时间 '+snapshot.createdAt+' · 快照 '+snapshot.id
  ];
  return {name:snapshot.student.name,simulation:!!snapshot.simulation,body:lines.join('\n')};
}
