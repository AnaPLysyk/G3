import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import handler from '../api/editor-login.js';

const invoke=(method,body)=> {
  const r={code:0,headers:{},value:null,setHeader(k,v){this.headers[k]=v;return this},status(n){this.code=n;return this},json(v){this.value=v;return this}};
  handler({method,body},r);return r;
};

test('editor authentication: local password, private reset and public deny by default',()=>{
  const previous={
    password:process.env.ADMIN_PASSWORD,
    nodeEnv:process.env.NODE_ENV,
    render:process.env.RENDER,
    vercel:process.env.VERCEL,
  };
  try {
    delete process.env.ADMIN_PASSWORD;
    process.env.NODE_ENV='development';
    delete process.env.RENDER;
    delete process.env.VERCEL;

    assert.equal(invoke('GET',{}).code,405);
    assert.equal(invoke('POST',{}).code,400);
    assert.equal(invoke('POST',{password:'errada'}).code,401);
    assert.equal(invoke('POST',{password:'dev123'}).code,200);

    process.env.NODE_ENV='production';
    process.env.RENDER='true';
    assert.equal(invoke('POST',{password:'dev123'}).code,503);

    process.env.ADMIN_PASSWORD='fixture-only-strong-password';
    const configured=invoke('POST',{password:'fixture-only-strong-password'});
    assert.equal(configured.code,200);
    assert.deepEqual(configured.value,{authenticated:true});
    assert.equal(configured.headers['Cache-Control'],'no-store');

    process.env.ADMIN_PASSWORD='redefined-fixture-strong-password';
    assert.equal(invoke('POST',{password:'fixture-only-strong-password'}).code,401);
    assert.equal(invoke('POST',{password:'redefined-fixture-strong-password'}).code,200);
  } finally {
    for(const [key,value] of Object.entries({
      ADMIN_PASSWORD:previous.password,
      NODE_ENV:previous.nodeEnv,
      RENDER:previous.render,
      VERCEL:previous.vercel,
    })) {
      if(value===undefined) delete process.env[key]; else process.env[key]=value;
    }
  }
});

test('public prototype: IA manager, expanded flow editor and scripts compile',async()=>{
  const html=readFileSync(new URL('../public/prototype-final.html',import.meta.url),'utf8');
  const chat=readFileSync(new URL('../public/parity/conversational-chat.js',import.meta.url),'utf8');
  assert.match(html,/id=["']editorUser["'][^>]*type=["']email["']/);
  assert.match(html,/\.editor-login \[hidden\]\s*\{display:none!important\}/);
  assert.match(html,/id=["']editorCreateAccount["']/);
  assert.match(html,/window\.__portfolioRegister\s*=/);
  assert.match(html,/window\.__portfolioPersistEditor\s*=/);
  assert.match(html,/id=["']editorChangePasswordV157["']/);
  assert.match(html,/window\.__portfolioChangePassword\s*=/);

  assert.match(html,/<button data-editor-tab=["']ai["'][^>]*>\s*<span>03<\/span> IA/s);
  assert.doesNotMatch(html,/data-editor-tab=["']assistant["']/);
  assert.match(html,/id=["']assistantManagerV163["']/);
  assert.match(html,/\.ai-flow-overlay-v163\{[^}]*z-index:13100;/);
  assert.match(html,/\.editor-confirm-backdrop-v146\{[^}]*z-index:13190;/);
  assert.match(html,/\.editor-confirm-v146\{[^}]*z-index:13200;/);
  assert.match(html,/while \(flow\.blocks\.some\(block => Math\.abs\(block\.x - x\) < 190 && Math\.abs\(block\.y - y\) < 100\)\)/);
  assert.match(html,/document\.querySelectorAll\('\.ai-flow-palette-v163 \[data-block-type\]'\)\.forEach\(button => \{/);
  assert.match(html,/id=["']aiEnabledV163["'][^>]*role=["']switch["']/);
  assert.match(html,/id=["']aiUsePortfolioKnowledgeV163["'][^>]*role=["']switch["']/);
  assert.match(html,/id=["']aiFlowSearchV163["'][^>]*type=["']search["']/);
  assert.match(html,/id=["']aiNewFlowV163["']/);
  assert.match(html,/id=["']aiFlowListV163["']/);
  assert.match(html,/id=["']aiFlowSummaryV163["']/);
  assert.match(html,/id=["']aiKnowledgeSummaryV163["']/);
  assert.doesNotMatch(html,/data-assistant-area(?:-button)?=/);
  assert.doesNotMatch(html,/assistantNameV158|assistantBlockKnowledgeV158|assistantFlowCanvasV158/);

  const palette=html.match(/<aside class="ai-flow-palette-v163"[\s\S]*?<\/aside>/)?.[0]||'';
  assert.deepEqual([...palette.matchAll(/data-block-type=["']([^"']+)["']/g)].map(match=>match[1]),['pergunta','resposta','condicao','ligacao']);
  for(const id of ['aiFlowOverlayV163','aiFlowCanvasV163','aiFlowBoardV163','aiFlowLinesV163','aiBlockTitleV163','aiBlockQuestionsV163','aiBlockContentV163','aiBlockMinMatchV163','aiBlockTargetFlowV163','aiBlockNextSimV163','aiBlockNextNaoV163','aiFlowTestPanelV163','aiTestResultScoreV163','aiRunTestsV163']) {
    assert.match(html,new RegExp(`id=["']${id}["']`));
  }
  assert.match(html,/const blockTypes = \['pergunta', 'resposta', 'condicao', 'ligacao'\]/);
  assert.doesNotMatch(html,/assistantBlockPaletteV158|recentContextId|answerFor|__anaDefaultContexts/);

  assert.match(html,/apiRequest\('\/me\/assistant', \{method:'PUT', body:assistantPayload\(\)\}\)/);
  assert.match(html,/revisaoEsperada: revision/);
  assert.match(html,/identidade: draft\.identity/);
  assert.match(html,/conhecimentos: draft\.contexts/);
  assert.match(html,/testes: draft\.testCases/);
  assert.match(html,/enabled: draft\.enabled/);
  assert.match(html,/usePortfolioKnowledge: draft\.usePortfolioKnowledge/);
  assert.match(html,/apiRequest\('\/me\/assistant\/publish'/);
  assert.match(html,/apiRequest\('\/me\/assistant\/lab\/message'/);
  assert.match(html,/apiRequest\('\/me\/assistant\/lab\/tests'/);
  assert.match(html,/await saveDraftNow\('Rascunho salvo automaticamente para o teste\.'\);/);
  assert.match(html,/recentBlockId:testRecent\.blockId/);
  assert.match(html,/flowId:testRecent\.flowId/);
  assert.match(html,/Number\.isFinite\(result\.matchScore\) \? `\$\{result\.matchScore\}%` : 'Sem pontuação'/);
  assert.match(html,/if \(result\?\.conteudo\) window\.__portfolioCurrent = result;/);
  assert.match(html,/contém um ciclo de conexões/);
  assert.match(html,/não pode se conectar a si mesmo/);
  assert.match(html,/aponta para um fluxo inexistente/);
  assert.match(html,/precisa das conexões Sim e Não/);
  assert.match(html,/questions:\[\], minMatch:70/);
  assert.match(html,/<script src=["']\/parity\/conversational-chat\.js["']><\/script>/);

  assert.match(chat,/\/portfolios\/\$\{encodeURIComponent\(portfolioAddress\(\)\)\}\/assistant\/messages/);
  assert.match(chat,/event\.target\.id !== 'chatForm'/);
  assert.match(chat,/event\.target\.closest\?\.\('#agentButton,#agentHint'\)/);
  assert.match(chat,/recentBlockId: recent\.blockId/);
  assert.match(chat,/const historyKey = `ana-portfolio-brain-history-v1:\$\{encodeURIComponent\(portfolioAddress\(\)\)\}`;/);
  const addressSource=chat.match(/  function portfolioAddress\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(addressSource,'resolução do portfólio deve continuar no chat');
  const resolveAddress=(window)=>new Function('window',`return (${addressSource})();`)(window);
  assert.equal(resolveAddress({location:{search:'?portfolio=proprio',pathname:'/p/rota'},parent:{location:{search:'?portfolio=host'}}}),'proprio');
  assert.equal(resolveAddress({location:{search:'',pathname:'/prototype-final.html'},parent:{location:{search:'?portfolio=portfolio-do-host'}}}),'portfolio-do-host');
  assert.equal(resolveAddress({location:{search:'',pathname:'/prototype-final.html'},parent:{location:{search:''}}}),'ana');
  const loaderSource=html.match(/window\.__portfolioLoadFromServer = async \(authenticated=false\) => \{[\s\S]*?\n\};/)?.[0];
  assert.ok(loaderSource,'carregamento público deve continuar no protótipo');
  const requests=[];
  const loaderWindow={parent:{location:{search:'?portfolio=portfolio-do-host'}},__portfolioApiEndpoint:path=>path,__portfolioApplyServerState:()=>{}};
  const load=new Function('window','location','sessionStorage','fetch',`${loaderSource};return window.__portfolioLoadFromServer;`)(
    loaderWindow,
    {search:'',pathname:'/prototype-final.html'},
    {getItem:()=>null},
    async path=>{requests.push(path);return{ok:true,json:async()=>({conteudo:{prototypeState:{}}})};},
  );
  await load(false);
  assert.deepEqual(requests,['/portfolios/portfolio-do-host']);
  assert.doesNotMatch(chat,/flowId:\s*recent\.flowId|recent\.flowId/);
  assert.match(chat,/assistant\?\.enabled === false/);
  assert.match(chat,/config\.identity\?\.visible === false/);
  assert.match(chat,/O assistente está temporariamente indisponível\./);
  assert.doesNotMatch(chat,/__anaRuntimeContexts|answerFromContexts|answerFor|__anaDefaultContexts|recentContextId|Quem é a Ana|assistente da Ana/i);
  new Script(chat);

  assert.doesNotMatch(html,/const (?:LOGIN|PASSWORD)(?:_V141)?\s*=\s*['"]/);
  assert.doesNotMatch(html,/dev123|ADMIN_PASSWORD|PORTFOLIO_EDITOR_PASSWORD/);
  assert.equal([...html.matchAll(/await window\.__portfolioAuthenticateEditor\(/g)].length,5);
  assert.doesNotMatch(html,/github\.com\/anaplysyk\/(?:smart-automacao|trust|gbds|cid|intelligence)\b/i);
  for(const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)){
    if(/\bsrc=|type=["'](?:module|application\/json|application\/ld\+json)["']/i.test(match[1]))continue;
    new Script(match[2]);
  }
});

test('public chat localizes its interface with the page language',()=>{
  const chat=readFileSync(new URL('../public/parity/conversational-chat.js',import.meta.url),'utf8');
  const localizationSource=chat.match(/  const chatCopy = \{[\s\S]*?\n  function chatText\(\) \{[\s\S]*?\n  \}/)?.[0];
  const applySource=chat.match(/  function applyChatLanguage\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(localizationSource,'dicionário do chat deve continuar disponível');
  assert.ok(applySource,'aplicação de idioma do chat deve continuar disponível');
  assert.match(chat,/new MutationObserver\(\(\) => \{[\s\S]*?attributeFilter: \['lang'\]\}\)/);

  const makeElement=()=>({textContent:'',attributes:{},setAttribute(name,value){this.attributes[name]=value}});
  const elements={
    '#agentButton':makeElement(),
    '#chatClose':makeElement(),
    'button[type="submit"]':makeElement(),
    '.chat-head strong':makeElement(),
    '.chat-head span':makeElement(),
    '.brain-idle strong':makeElement(),
    '#agentHint':makeElement(),
  };
  const input={...makeElement(),placeholder:''};
  const messages={querySelector:()=>null};
  const welcomeNode={...makeElement(),isConnected:true};
  const document={documentElement:{lang:'en'}};
  const chatText=new Function('document',`${localizationSource};return chatText;`)(document);
  let saved=0;
  const apply=new Function('$','$$','chat','form','input','messages','welcomeNode','publishedIdentity','saveHistory','chatText',`${applySource};applyChatLanguage();`);
  const run=()=>apply(
    selector=>elements[selector]||null,
    ()=>[],
    makeElement(),
    {},
    input,
    messages,
    welcomeNode,
    ()=>({}),
    ()=>{saved+=1},
    chatText,
  );

  run();
  assert.equal(elements['#agentButton'].attributes['aria-label'],'Open virtual assistant');
  assert.equal(input.placeholder,'Type your question...');
  assert.equal(elements['button[type="submit"]'].attributes['aria-label'],'Send');
  assert.equal(elements['.chat-head strong'].textContent,'Virtual assistant');
  assert.equal(welcomeNode.textContent,'Hi! I am this portfolio’s virtual assistant. How can I help?');

  document.documentElement.lang='pt-BR';
  run();
  assert.equal(elements['#agentButton'].attributes['aria-label'],'Abrir assistente virtual');
  assert.equal(input.placeholder,'Escreva sua pergunta...');
  assert.equal(elements['button[type="submit"]'].attributes['aria-label'],'Enviar');
  assert.equal(elements['.chat-head strong'].textContent,'Assistente virtual');
  assert.equal(welcomeNode.textContent,'Olá! Sou o assistente virtual deste portfólio. Como posso ajudar?');
  assert.equal(saved,2);
});

test('flow validation rejects cycles created by links between flows',()=>{
  const html=readFileSync(new URL('../public/prototype-final.html',import.meta.url),'utf8');
  const source=html.match(/  function validateFlows\(\) \{[\s\S]*?\n  \}/)?.[0];
  assert.ok(source,'validação de fluxos deve continuar no protótipo');
  const validate=(draft)=>new Function('draft','blockTypes','blockLabels',`return (${source});`)(
    draft,
    ['pergunta','resposta','condicao','ligacao'],
    {pergunta:'Pergunta',resposta:'Resposta',condicao:'Condição',ligacao:'Ligação'},
  )();
  const block=(id,type,extra={})=>({id,type,title:id,content:'',questions:[],minMatch:70,x:0,y:0,...extra});
  const flow=(id,blocks,connections=[])=>({id,name:id,enabled:true,blocks,connections});
  const cyclic={
    flows:[
      flow('a',[block('a-pergunta','pergunta'),block('a-ligacao','ligacao',{targetFlowId:'b'})],[{id:'a-conexao',from:'a-pergunta',to:'a-ligacao'}]),
      flow('b',[block('b-pergunta','pergunta'),block('b-ligacao','ligacao',{targetFlowId:'a'})],[{id:'b-conexao',from:'b-pergunta',to:'b-ligacao'}]),
    ],
  };
  assert.ok(validate(cyclic).includes('O conjunto de fluxos contém um ciclo de conexões ou ligações.'));

  const acyclic={
    flows:[
      flow('a',[block('a-pergunta','pergunta'),block('a-resposta','resposta')],[{id:'a-conexao',from:'a-pergunta',to:'a-resposta'}]),
      flow('b',[block('b-pergunta','pergunta'),block('b-ligacao','ligacao',{targetFlowId:'a'})],[{id:'b-conexao',from:'b-pergunta',to:'b-ligacao'}]),
    ],
  };
  assert.deepEqual(validate(acyclic),[]);
});
