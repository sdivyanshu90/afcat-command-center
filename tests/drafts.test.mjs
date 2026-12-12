import {test} from 'node:test';
import assert from 'node:assert/strict';
import {draftCollections,prepareDrafts} from '../shared/drafts.mjs';
import {createStore} from '../server/store.mjs';
import {readFileSync} from 'node:fs';

const normalize=value=>value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const order=values=>[...values].reverse();
const sizes={
  'Averages and Percentages':160,'Ratio and Proportion':160,'Profit and Loss':160,'Time and Work':160,
  'Directional Reasoning':63,'Coding-Decoding':180,'Current Affairs':17,'Personalities':12,'Analogies':16
};

for(const {topic,subject,evidence} of draftCollections) {
  test('Draft set · '+topic,()=>{
    assert.ok(evidence);
    const count=sizes[topic];
    const all=prepareDrafts({topic,count},[],order,normalize);
    assert.equal(all.length,count);
    assert.equal(new Set(all.map(q=>normalize(q.prompt))).size,count);
    assert.throws(()=>prepareDrafts({topic,count:1},all,order,normalize),/Only 0 unused/);
    for(const q of all){
      assert.equal(q.subject,subject);
      assert.equal(q.classification,'ORIGINAL_AFCAT_STYLE');
      assert.equal(q.options.length,4);
      assert.equal(new Set(q.options.map(normalize)).size,4);
      assert.ok(q.explanation.length>20);
      assert.equal(new URL(q.source).protocol,'https:');
      const answer=q.options[q.answer];
      assert.ok(answer);
      if(subject==='num'||topic==='Directional Reasoning'){
        const [a,b,c]=q.prompt.match(/\d+/g).map(Number);
        const numeric=Number(answer);
        if(topic==='Averages and Percentages')assert.equal(numeric*(100+a),100*b);
        if(topic==='Ratio and Proportion')assert.equal(numeric*(a-b),c*(a+b));
        if(topic==='Time and Work')assert.equal(numeric*(a+b),a*b);
        if(topic==='Profit and Loss')assert.equal(numeric*10000,c*(100-a)*(100-b));
        if(topic==='Directional Reasoning')assert.equal(numeric**2,(a-c)**2+b**2);
      }
      if(topic==='Coding-Decoding'){
        const [from,to,word]=q.prompt.match(/[A-Z]{4,}|[A-Z]{3}/g);
        const displacement=(x,y)=>[...x].map((c,i)=>(y.charCodeAt(i)-c.charCodeAt(0)+26)%26);
        assert.equal(new Set([...displacement(from,to),...displacement(word,answer)]).size,1);
      }
    }
    if(topic==='Analogies')assert.equal(new Set(all.map(q=>q.difficulty)).size,3);
    if(topic==='Current Affairs'){
      const notes=JSON.parse(readFileSync(new URL('../data/affairs-2026-12.json',import.meta.url)));
      assert.ok(all.every(q=>notes.some(n=>q.source===n.url&&n.summary===q.explanation)));
    }
  });
}

test('generating all four subjects creates only drafts and rejects exhausted sets',t=>{
  const store=createStore(':memory:',{adminPassword:'editor test secret phrase',installPacks:false});
  t.after(()=>store.close());
  const token=store.api('login',{email:'admin@afcat.local',password:'editor test secret phrase'}).cookie;
  const editor=(name,data)=>store.api(name,data,token);
  const before=store.api('dashboard').count;
  let drafts=0;
  for(const {topic,size} of editor('inventory',{}).draftCollections){
    const count=size??10;
    const result=editor('generate',{topic,count});
    assert.equal(result.imported,count,JSON.stringify(result.errors));
    assert.equal(result.duplicates,0);
    drafts+=count;
    if(size)assert.throws(()=>editor('generate',{topic,count:1}),/Only 0 unused/);
    else {assert.equal(editor('generate',{topic,count}).imported,count);drafts+=count;}
  }
  assert.equal(editor('inventory',{state:'draft'}).count,drafts);
  assert.equal(store.api('dashboard').count,before);
});
