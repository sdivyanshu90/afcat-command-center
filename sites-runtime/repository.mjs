// A repository is local to one request. Reads plan a write, then D1 checks
// the version and applies the entire batch atomically. Independent learners
// can commit concurrently. The shared version guards publication changes.
export function repository(database) {
  const db=database.withSession('first-primary');
  const prepare=(sql,...args)=>db.prepare(sql).bind(...args);
  let staged=null;
  const get=async(sql,...args)=>(await prepare(sql,...args).first())??undefined;
  const all=async(sql,...args)=>(await prepare(sql,...args).all()).results;
  async function readMany(queries) {
    // One consistent D1 snapshot and one round trip for the dashboard.
    const entries=Object.entries(queries);
    const rows=await db.batch(entries.map(([,query])=>prepare(...query)));
    return Object.fromEntries(entries.map(([key],i)=>[key,rows[i].results]));
  }
  function run(sql,...args) {
    if(!staged) throw Error('Expected a batched mutation');
    staged.push(prepare(sql,...args));
  }
  const revision=userId=>get(`SELECT revision AS catalog,
    COALESCE((SELECT revision FROM learner_revisions WHERE user_id=?),0) AS learner
    FROM worker_revision WHERE id=1`,userId);
  async function commit(userId,work) {
    for(let attempt=0;attempt<5;attempt++) {
      const base=await revision(userId);
      staged=[];
      let value, statements;
      try { value=await work(); statements=staged; }
      finally { staged=null; }
      if(!statements.length) return value;
      // worker_revision has CHECK(id=1). A stale read aborts the whole
      // batch, including a submit and its associated recall schedule.
      const guard=prepare(`INSERT INTO worker_revision(id,revision)
        SELECT 0,0 WHERE (SELECT revision FROM worker_revision WHERE id=1)<>?
        OR COALESCE((SELECT revision FROM learner_revisions WHERE user_id=?),0)<>?`,
        base.catalog,userId,base.learner);
      const advance=userId===null
        ? prepare('UPDATE worker_revision SET revision=revision+1 WHERE id=1')
        : prepare(`INSERT INTO learner_revisions VALUES(?,1)
            ON CONFLICT(user_id) DO UPDATE SET revision=revision+1`,userId);
      try {
        await db.batch([guard,...statements,advance]);
        return value;
      } catch(error) {
        if(!/CHECK constraint failed/i.test(String(error))) throw error;
        const current=await revision(userId);
        if(current.catalog===base.catalog && current.learner===base.learner) throw error;
      }
    }
    throw Object.assign(Error('The session changed in another request. Please retry.'),{status:409});
  }
  return {get,all,run,readMany,tx:work=>commit(null,work),learnerTx:commit};
}
