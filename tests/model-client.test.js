import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MODEL_TIMEOUT_MS, requestModel } from '../model-client.js';

test('model client uses a bounded default timeout', () => {
  assert.equal(DEFAULT_MODEL_TIMEOUT_MS,120000);
});

test('model client sends the expected chat-completion request', async () => {
  let captured;
  const message = {role:'assistant',content:'Plan complete.'};
  const result = await requestModel('http://127.0.0.1:11434/v1','qwen3.5:4b',[{role:'user',content:'Inspect this project.'}],[],{
    fetchImpl:async (url,options) => {
      captured = {url,options,body:JSON.parse(options.body)};
      return {ok:true,json:async()=>({choices:[{message}]})};
    }
  });
  assert.deepEqual(result,message);
  assert.equal(captured.url,'http://127.0.0.1:11434/v1/chat/completions');
  assert.equal(captured.body.model,'qwen3.5:4b');
  assert.equal(captured.body.tool_choice,'auto');
  assert.ok(captured.options.signal instanceof AbortSignal);
});

test('model client turns a timeout into a useful Ollama error', async () => {
  await assert.rejects(
    requestModel('http://127.0.0.1:11434/v1','qwen3.5:4b',[],[],{
      timeoutMs:10,
      fetchImpl:async (_url,options)=>{
        await new Promise(resolve=>setTimeout(resolve,25));
        if (options.signal.aborted) throw options.signal.reason;
        return {ok:true,json:async()=>({choices:[]})};
      }
    }),
    /timed out after 1 seconds/
  );
});

test('model client reports provider errors clearly', async () => {
  await assert.rejects(
    requestModel('http://127.0.0.1:11434/v1','qwen3.5:4b',[],[],{
      fetchImpl:async()=>({ok:false,status:503,json:async()=>({error:{message:'Model is loading'}})})
    }),
    /Model is loading/
  );
});

test('model client rejects empty assistant responses', async () => {
  await assert.rejects(
    requestModel('http://127.0.0.1:11434/v1','qwen3.5:4b',[],[],{
      fetchImpl:async()=>({ok:true,json:async()=>({choices:[]})})
    }),
    /no assistant message/
  );
});


test('model client timeout also covers a stalled response body', async () => {
  await assert.rejects(
    requestModel('http://127.0.0.1:11434/v1','qwen3.5:4b',[],[],{
      timeoutMs:10,
      fetchImpl:async (_url,options)=>({
        ok:true,
        json:async()=>{
          await new Promise(resolve=>setTimeout(resolve,25));
          if (options.signal.aborted) throw options.signal.reason;
          return {choices:[]};
        }
      })
    }),
    /timed out after 1 seconds/
  );
});
