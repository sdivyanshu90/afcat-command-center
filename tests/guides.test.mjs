import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';

const json=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const syllabus=json('data/curriculum.json');
const prompts=new Set();
for(const [id,topics] of Object.entries(syllabus)) {
  test(id+' guides cover the entire subject with distinct worked and recall prompts',()=>{
    const guides=json('src/guides/'+id+'.json');
    assert.deepEqual(Object.keys(guides).sort(),topics.map(([name])=>name).sort());
    for(const [topic,guide] of Object.entries(guides)) {
      for(const field of ['prerequisite','idea','example','steps','watch','prompt','answer']){
        assert.ok(guide[field]?.trim().length>=12,topic+' missing '+field);
      }
      for(const text of [guide.example,guide.prompt]){
        assert.ok(!prompts.has(text),topic+' repeats '+text);
        prompts.add(text);
      }
      if(id==='ga')assert.equal(new URL(guide.url).protocol,'https:');
    }
  });
}
