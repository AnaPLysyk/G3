import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import handler from '../api/editor-login.js';
const invoke=(method,body)=> {
  const r={code:0,headers:{},value:null,setHeader(k,v){this.headers[k]=v;return this},status(n){this.code=n;return this},json(v){this.value=v;return this}};
  handler({method,body},r);return r;
};
test('editor authentication: deny by default, validate credentials, no caching',()=>{
  const old=process.env.PORTFOLIO_EDITOR_PASSWORD, oldUser=process.env.PORTFOLIO_EDITOR_USER;
  try {
    delete process.env.PORTFOLIO_EDITOR_PASSWORD;process.env.PORTFOLIO_EDITOR_USER='test-editor';
    assert.equal(invoke('POST',{username:'test-editor',password:'anything'}).code,503);
    process.env.PORTFOLIO_EDITOR_PASSWORD='short';
    assert.equal(invoke('POST',{username:'test-editor',password:'short'}).code,503);
    process.env.PORTFOLIO_EDITOR_PASSWORD='fixture-only-strong-password';
    assert.equal(invoke('GET',{}).code,405);
    assert.equal(invoke('POST',{}).code,400);
    assert.equal(invoke('POST',{username:'test-editor',password:'wrong'}).code,401);
    assert.equal(invoke('POST',{username:'other',password:'fixture-only-strong-password'}).code,401);
    const ok=invoke('POST',{username:'test-editor',password:'fixture-only-strong-password'});
    assert.equal(ok.code,200);assert.deepEqual(ok.value,{authenticated:true});assert.equal(ok.headers['Cache-Control'],'no-store');
  } finally {
    if(old===undefined) delete process.env.PORTFOLIO_EDITOR_PASSWORD;else process.env.PORTFOLIO_EDITOR_PASSWORD=old;
    if(oldUser===undefined) delete process.env.PORTFOLIO_EDITOR_USER;else process.env.PORTFOLIO_EDITOR_USER=oldUser;
  }
});
test('public prototype: no hardcoded editor credentials, five login paths use server validation, scripts compile',()=>{
  const html=readFileSync(new URL('../public/prototype-final.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/const (?:LOGIN|PASSWORD)(?:_V141)?\s*=\s*['"]/);
  assert.doesNotMatch(html,/\(pass\?\.value\|\|''\)\.trim\(\)\s*===\s*['"]/);
  assert.equal([...html.matchAll(/await window\.__portfolioAuthenticateEditor\(/g)].length,5);
  assert.doesNotMatch(html,/github\.com\/anaplysyk\/(?:smart-automacao|trust|gbds|cid|intelligence)\b/i);
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(/\bsrc=|type=["'](?:module|application\/json|application\/ld\+json)["']/i.test(match[1]))continue;
    new Script(match[2]);
  }
});
