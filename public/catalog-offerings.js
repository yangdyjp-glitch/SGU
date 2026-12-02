// A handbook project can have several independently versioned admission records.
export const isListedProgram = program => program.catalogOffering?.listed !== false;

export function groupOfferings(programs, { acrossYears = false } = {}) {
  const groups = new Map();
  for (const p of programs) {
    if (!isListedProgram(p)) continue;
    const name = p.catalogOffering?.name;
    let key = p.id;
    if (name) key = JSON.stringify([p.school, name]);
    else if (acrossYears) key = JSON.stringify([p.school, p.code, p.name, p.channel]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(p);
  }
  return [...groups.values()];
}

export function offeringCountText(programs, options) {
  const count = groupOfferings(programs, options).length;
  return count === programs.length ? `${count} 个项目` : `${count} 个项目（${programs.length} 条招生记录）`;
}
