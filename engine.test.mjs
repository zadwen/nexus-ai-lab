import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runTeam, parseResult, requestCompletion } from '../dist/engine.js';
const agents=[{id:'a',name:'Alpha',model:'test/a',role:'Planner'},{id:'b',name:'Beta',model:'test/b',role:'Reviewer'}];
const completion=(content)=>({content,usage:{total_tokens:12},model:'test/model'});
test('collaboration runs contributors together and shares both drafts with the synthesizer',async()=>{
  const calls=[],events=[];
  let active=0,max=0;
  const result=await runTeam({agents,mode:'collaborate',depth:'fast',prompt:'Design a plan',onEvent:e=>events.push(e),request:async args=>{
    calls.push(args);active++;max=Math.max(max,active);await new Promise(r=>setTimeout(r,5));active--;
    return completion(calls.length>2?JSON.stringify({answer:'Together',tasks:[{title:'Build a draft',assignee:'Alpha',priority:'high'}]}):args.model+' contribution');
  }});
  assert.equal(max,2);assert.equal(calls.length,3);assert.match(calls[2].messages.at(-1).content,/test\/a contribution/);assert.match(calls[2].messages.at(-1).content,/test\/b contribution/);
  assert.equal(result.answer,'Together');assert.equal(result.tasks[0].title,'Build a draft');assert.equal(events.filter(e=>e.type==='response').length,3);
});
test('deep review sends all drafts to both reviewers before the final answer',async()=>{
  const calls=[];
  await runTeam({agents,mode:'collaborate',depth:'deep',prompt:'Test',request:async args=>{calls.push(args);return completion('Response from '+args.model);}});
  assert.equal(calls.length,5);
  for(const call of calls.slice(2,4)){assert.match(call.messages.at(-1).content,/Alpha/);assert.match(call.messages.at(-1).content,/Beta/);assert.match(call.messages.at(-1).content,/Review the other contributions/);}
  assert.match(calls.at(-1).messages.at(-1).content,/Peer review/);
});
test('roundtable supplies the previous model response to the next model',async()=>{
  const calls=[];
  await runTeam({agents,mode:'roundtable',depth:'fast',prompt:'Question',request:async args=>{calls.push(args);return completion('Earlier useful idea from '+args.model);}});
  assert.match(calls[1].messages.at(-1).content,/Earlier useful idea from test\/a/);
});
test('a failed contributor is reported and the successful contributor can synthesize',async()=>{
  const events=[],calls=[];
  const result=await runTeam({agents,mode:'collaborate',depth:'fast',prompt:'Q',onEvent:e=>events.push(e),request:async args=>{calls.push(args);if(args.model==='test/a')throw Error('Unavailable');return completion('Useful result');}});
  assert.equal(result.answer,'Useful result');assert.equal(calls.at(-1).model,'test/b');assert.equal(events.filter(e=>e.type==='error').length,1);
});
test('all-model failure does not produce a fabricated final answer',async()=>{
  await assert.rejects(runTeam({agents,mode:'collaborate',depth:'fast',prompt:'Q',request:async()=>{throw Error('No credits');}}),/No models could respond/);
});
test('cancellation prevents later roundtable calls and synthesis',async()=>{
  const controller=new AbortController();let calls=0;
  await assert.rejects(runTeam({agents,mode:'roundtable',depth:'fast',prompt:'Q',signal:controller.signal,request:async()=>{calls++;controller.abort();return completion('Partial');}}),e=>e.name==='AbortError');
  assert.equal(calls,1);
});
test('solo calls only the selected lead',async()=>{
  let calls=0;
  const result=await runTeam({agents,mode:'solo',depth:'deep',prompt:'Q',request:async()=>{calls++;return completion('Solo answer');}});
  assert.equal(calls,1);assert.equal(result.answer,'Solo answer');
});
test('result parsing tolerates plain text and filters malformed proposed tasks',()=>{
  assert.deepEqual(parseResult('A helpful answer'),{answer:'A helpful answer',tasks:[]});
  const data=parseResult('```json\n'+JSON.stringify({answer:'Done',tasks:[null,{title:''},{title:'Valid',priority:'urgent'},{title:7}]})+'\n```');
  assert.equal(data.tasks.length,1);assert.equal(data.tasks[0].priority,'medium');
});
test('API errors are surfaced with a useful billing message',async()=>{
  const previous=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({error:{message:'Billing'}}),{status:402});
  try{await assert.rejects(requestCompletion({key:'test',model:'test/a',messages:[]}),/needs credits/);}finally{globalThis.fetch=previous;}
});
