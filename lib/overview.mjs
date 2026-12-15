// Read only the saved records in the signed Tokyo reporting window.
export async function managementEvents(db, {start, end}) {
  const query = sql => db.prepare(sql).all(start,end);
  const [versions,matches,changes,users] = await Promise.all([
    query("SELECT id,program_id,version,data,actor,note,created_at,restored_from FROM versions WHERE created_at>=? AND created_at<? AND actor<>'初始资料导入' ORDER BY created_at DESC LIMIT 2001"),
    query("SELECT id,data,actor,created_at FROM matches WHERE created_at>=? AND created_at<? ORDER BY created_at DESC LIMIT 2001"),
    query("SELECT id,kind,subject,detail,actor,created_at FROM events WHERE created_at>=? AND created_at<? AND kind IN ('student','document','merge') ORDER BY created_at DESC LIMIT 2001"),
    db.prepare('SELECT name,login FROM users').all(),
  ]);
  const names = new Map(users.map(u=>[u.login,u.name]));
  const events = [];
  const add = (r, k, action, subject, info, etc={}) => {
    const change=k==='student'||k==='match'?'candidateChange':'materialChange';
    events.push({
      id:k+':'+r.id, at:r.created_at, k, action, subject, info, who:names.get(r.actor)||r.actor||'未记录',
      auto:r.actor==='系统', change, alert:[action+' · '+subject,info], ...etc,
    });
  };
  for(const row of versions.slice(0,2000)){
    const p=JSON.parse(row.data);
    const label=row.restored_from?'恢复项目版本':row.version===1?'新增项目':'更新项目';
    const version=(row.version>1?'V'+(row.version-1)+' → ':'')+'V'+row.version;
    add(row,'rule',label,[p.school,p.code||p.name].filter(Boolean).join(' '),[p.year&&p.year+' 年入学',version].filter(Boolean).join(' · '),{
      unique:row.program_id,school:p.school,note:row.note?.slice(0,240),
      fields:[['项目名称',p.name],['版本',version],...(row.restored_from?[['恢复自','V'+row.restored_from]]:[])],
    });
  }
  for(const row of matches.slice(0,2000)){
    const snap=JSON.parse(row.data);
    if(snap.simulation)continue;
    const rows=snap.results||[],count=state=>rows.filter(r=>r.state===state).length;
    add(row,'match','完成匹配',snap.student?.name||'学生档案',rows.length+' 个项目轮次 · '+count('pass')+' 个符合条件',{
      fields:[['符合条件',count('pass')],['有条件',count('conditional')],['待核实',count('unknown')],['不符合',count('fail')]],
    });
  }
  for(const row of changes.slice(0,2000)){
    const data=JSON.parse(row.detail);
    if(row.kind==='student'){
      const version=data.after?.revision;
      add(row,'student',data.before?'更新学生档案':'新建学生档案',row.subject,
        version?'选校档案 · V'+version:'选校档案');
    }else if(row.kind==='document'){
      const action=data.action==='上传'?'上传招生资料':data.action||'更新招生资料';
      const info=[data.school,data.year&&data.year+' 年入学',data.reviewVersion&&'核对版 V'+data.reviewVersion]
        .filter(Boolean).join(' · ');
      add(row,'document',action,row.subject,info||'招生资料');
    }else{
      add(row,'merge',data.action||'合并项目',row.subject,'项目合并');
    }
  }
  return {events,partial:[versions,matches,changes].some(rows=>rows.length>2000)};
}
