import { scenario, assert, By, until } from './support.js';
import { Key } from 'selenium-webdriver';
async function login(p,path='/'){
 await p.open(path);await p.fill('#loginEmail','qa@example.test');await p.fill('#loginPassword','SenhaQA123!');
 await p.click('#btnLogin');await p.waitText('#sideUserName','qa@example.test');
 await p.waitText('#kpiGrid','Total de itens');
}
async function nav(p,page){await p.click('.nav-item[onclick="nav(\''+page+'\',this)"]');}
async function movement(p,quantity,type='entrada',product='Produto QA'){
 await p.click('button[onclick="openMov()"]');
 await p.select('#mItem',product);await p.fill('#mQtd',quantity);await p.fill('#mMotivo','Movimento QA');
 if(type==='saida')await p.click('#btnSaida');
 await p.click('button[onclick="confirmarMov()"]');
}
scenario('login invalido mostra mensagem e libera botao',async p=>{
 await p.open();await p.fill('#loginEmail','qa@example.test');await p.fill('#loginPassword','Errada');
 await p.click('#btnLogin');await p.waitText('#loginError','E-mail ou senha incorretos.');
 assert.equal(await (await p.element('#btnLogin')).isEnabled(),true);
});
scenario('dashboard representa itens ok critico e zerado',async p=>{
 await login(p);
 const values=await p.driver.findElements(By.css('#kpiGrid .kpi-val'));
 assert.deepEqual(await Promise.all(values.map(v=>v.getText())),['3','1','1','1']);
});
scenario('cadastro adiciona produto e grava alteracao',async p=>{
 await login(p);await nav(p,'cadastro');
 await p.fill('#cNome','Novo QA');await p.select('#cCat','Papelaria');await p.fill('#cQtd',4);await p.fill('#cMin',1);
 await p.click('button[onclick="addItem()"]');await p.waitText('#cadTable','Novo QA');
 const data=await p.driver.executeScript('return window.__qaData()');
 assert.equal(data.items.find(i=>i.nome==='Novo QA').qtd,4);
});
scenario('cadastro rejeita nome duplicado sem gravar',async p=>{
 await login(p);await nav(p,'cadastro');
 await p.fill('#cNome','PRODUTO QA');await p.select('#cCat','Papelaria');
 await p.click('button[onclick="addItem()"]');await p.alert(/ja cadastrado/);
 assert.equal(await p.driver.executeScript('return window.__qaWrites.length'),0);
});
scenario('entrada soma saldo e grava historico',async p=>{
 await login(p);await movement(p,5);
 const d=await p.driver.executeScript('return window.__qaData()');
 assert.equal(d.items.find(i=>i.nome==='Produto QA').qtd,15);
 assert.equal(d.hist[0].tipo,'entrada');assert.equal(d.hist[0].qtd,5);
});
scenario('saida subtrai saldo e grava historico',async p=>{
 await login(p);await movement(p,3,'saida');
 const d=await p.driver.executeScript('return window.__qaData()');
 assert.equal(d.items.find(i=>i.nome==='Produto QA').qtd,7);
 assert.equal(d.hist[0].tipo,'saida');
});
scenario('saida superior ao saldo nao altera estoque',async p=>{
 await login(p);await movement(p,11,'saida');await p.alert(/Estoque insuficiente/);
 const d=await p.driver.executeScript('return window.__qaData()');
 assert.equal(d.items.find(i=>i.nome==='Produto QA').qtd,10);
 assert.equal(d.hist.length,0);assert.equal(await p.driver.executeScript('return window.__qaWrites.length'),0);
});
scenario('movimentacao zero exige quantidade positiva',async p=>{
 await login(p);await movement(p,0);await p.alert(/maior que zero/);
 assert.equal(await p.driver.executeScript('return window.__qaWrites.length'),0);
});
scenario('busca de estoque filtra itens',async p=>{
 await login(p);await nav(p,'estoque');await p.fill('#eSearch','Zerado QA');
 const table=await p.text('#estoqueTable');
 assert.match(table,/Zerado QA/);assert.doesNotMatch(table,/Produto QA/);
});

async function rows(p,table){
 const elements=await p.driver.findElements(By.css(table+' tbody tr'));
 return Promise.all(elements.map(e=>e.getText()));
}
async function productNames(p,table,column=1){
 const elements=await p.driver.findElements(By.css(`${table} tbody tr td:nth-child(${column})`));
 return Promise.all(elements.map(e=>e.getText()));
}
async function filterState(p){
 return p.driver.executeScript('return {saved:window.__qaData(),items:window.items,hist:window.hist,writes:window.__qaWrites.length}');
}
async function clearSearch(p,selector){
 // WebDriver.clear() pode não disparar input; apagar por teclas percorre o fluxo do usuário.
 const field=await p.element(selector);
 await field.sendKeys(Key.HOME,Key.chord(Key.SHIFT,Key.END),Key.BACK_SPACE);
 assert.equal(await field.getAttribute('value'),'');
}
scenario('filtros de estoque combinam busca categoria e status sem gravar',async p=>{
 await login(p);await nav(p,'estoque');
 const before=await filterState(p);
 const all=['Produto QA','Critico QA','Zerado QA'];
 await p.select('#eCat','Papelaria');
 assert.deepEqual(await productNames(p,'#estoqueTable'),all.slice(0,2));
 await p.select('#eStatus','repor');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Critico QA']);
 await p.fill('#eSearch','PRODUTO');
 assert.deepEqual(await rows(p,'#estoqueTable'),[]);
 await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 await p.select('#eStatus','ok');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Produto QA']);
 await clearSearch(p,'#eSearch');
 await p.select('#eCat','Producao');
 assert.deepEqual(await rows(p,'#estoqueTable'),[]);
 await p.select('#eStatus','zerado');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Zerado QA']);
 await p.select('#eCat','');await p.select('#eStatus','');
 assert.deepEqual(await productNames(p,'#estoqueTable'),all);
 assert.deepEqual(await filterState(p),before,'filtros não alteram saldos, histórico ou persistência');
});

scenario('historico combina busca e tipo e restaura movimentacoes sem gravar',async p=>{
 await login(p);
 await movement(p,5);await committed(p,1);
 await movement(p,3,'saida');await committed(p,2);
 await movement(p,2,'entrada','Zerado QA');await committed(p,3);
 await nav(p,'movimentacoes');
 const before=await filterState(p);
 const all=await rows(p,'#histTable');
 assert.equal(all.length,3);
 await p.select('#hTipo','saida');
 assert.deepEqual(await productNames(p,'#histTable',2),['Produto QA']);
 assert.match((await rows(p,'#histTable'))[0],/Saida\s+-3/);
 await p.fill('#hSearch','ZERADO');
 assert.deepEqual(await rows(p,'#histTable'),[]);
 await p.waitText('#histTable','Nenhuma movimentacao encontrada.');
 await p.select('#hTipo','entrada');
 assert.deepEqual(await productNames(p,'#histTable',2),['Zerado QA']);
 assert.match((await rows(p,'#histTable'))[0],/Entrada\s+\+2/);
 await clearSearch(p,'#hSearch');
 assert.deepEqual(await productNames(p,'#histTable',2),['Zerado QA','Produto QA']);
 await p.select('#hTipo','');
 assert.deepEqual(await rows(p,'#histTable'),all);
 assert.deepEqual(await filterState(p),before,'consultar histórico não altera dados ou gravações');
});

async function committed(p,count){
 await p.driver.wait(()=>p.driver.executeScript(
  'return window.__qaWrites.length===arguments[0]&&document.getElementById("modalOverlay").style.display==="none"',count),
 10000,'movimentação concluída com uma única gravação');
}
async function kpis(p,expected){
 await p.driver.wait(async()=>JSON.stringify(await p.driver.executeScript(
  'return Array.from(document.querySelectorAll("#kpiGrid .kpi-val"),e=>e.textContent)'))===JSON.stringify(expected),
 10000,'KPIs devem refletir o saldo: '+expected.join(','));
}
scenario('retirada exata e reposicao atravessam estados zerado minimo e ok',async p=>{
 await login(p);
 const original=await p.driver.executeScript('return window.__qaData()');
 await movement(p,10,'saida');await committed(p,1);
 const depleted=await p.driver.executeScript('return window.__qaData()');
 assert.equal(depleted.items.find(i=>i.nome==='Produto QA').qtd,0);
 assert.deepEqual(depleted.hist.map(h=>[h.tipo,h.nome,h.qtd]),[['saida','Produto QA',10]]);
 await kpis(p,['3','0','1','2']);
 await movement(p,2);await committed(p,2);
 assert.equal(await p.driver.executeScript('return window.__qaData().items.find(i=>i.nome==="Produto QA").qtd'),2);
 await kpis(p,['3','0','2','1']);
 await movement(p,0.01);await committed(p,3);
 const restored=await p.driver.executeScript('return window.__qaData()');
 assert.equal(restored.items.find(i=>i.nome==='Produto QA').qtd,2.01);
 assert.deepEqual(restored.hist.map(h=>[h.tipo,h.nome,h.qtd]),[
  ['entrada','Produto QA',0.01],['entrada','Produto QA',2],['saida','Produto QA',10]
 ]);
 assert.deepEqual(restored.items.filter(i=>i.nome!=='Produto QA'),
  original.items.filter(i=>i.nome!=='Produto QA'),'movimentações não devem alterar outros produtos');
 await kpis(p,['3','1','1','1']);
});
scenario('movimentacoes fracionarias conservam saldo e ordem do historico',async p=>{
 await login(p);
 const original=await p.driver.executeScript('return window.__qaData()');
 let writes=0;
 for(const [quantity,type] of [[0.1,'entrada'],[0.2,'entrada'],[0.3,'saida']]){
  await movement(p,quantity,type);await committed(p,++writes);
 }
 const saved=await p.driver.executeScript('return window.__qaData()');
 assert.deepEqual(saved.items,original.items,'0,1 + 0,2 - 0,3 deve preservar o saldo exato');
 assert.deepEqual(saved.hist.map(h=>[h.tipo,h.nome,h.qtd,h.motivo]),[
  ['saida','Produto QA',0.3,'Movimento QA'],
  ['entrada','Produto QA',0.2,'Movimento QA'],
  ['entrada','Produto QA',0.1,'Movimento QA']
 ]);
 await kpis(p,['3','1','1','1']);
});

async function period(p,start,end){
 // Valores ISO do controle nativo, sem depender do formato regional do Chrome.
 await p.driver.executeScript(`for(const [id,value] of Object.entries(arguments[0])){
  const field=document.getElementById(id);field.value=value;
  field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));
 }`,{hInicio:start,hFim:end});
}
async function historyDates(p){
 const cells=await p.driver.findElements(By.css('#histTable tbody tr td:first-child'));
 return Promise.all(cells.map(e=>e.getText()));
}
scenario('periodo do historico inclui bordas e permite limites independentes',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');
 const before=await filterState(p),all=await rows(p,'#histTable');assert.equal(all.length,6);
 await period(p,'2026-01-01','2026-01-31');
 assert.deepEqual(await historyDates(p),['31/01/2026','15/01/2026','01/01/2026']);
 await period(p,'2026-01-15','2026-01-15');assert.deepEqual(await historyDates(p),['15/01/2026']);
 await period(p,'2026-01-31','');assert.deepEqual(await historyDates(p),['01/02/2026','31/01/2026']);
 await period(p,'','2026-01-01');assert.deepEqual(await historyDates(p),['01/01/2026','31/12/2025']);
 await period(p,'','');assert.deepEqual(await rows(p,'#histTable'),all);
 assert.deepEqual(await filterState(p),before,'consultar datas não grava nem descarta o histórico legado');
});
scenario('periodo combina nome e tipo sem alterar saldos ou historico',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');const before=await filterState(p);
 await period(p,'2026-01-01','2026-01-31');await p.fill('#hSearch','PRODUTO');
 assert.deepEqual(await historyDates(p),['31/01/2026','15/01/2026']);
 await p.select('#hTipo','saida');assert.deepEqual(await historyDates(p),['15/01/2026']);
 await period(p,'2026-02-01','2026-02-01');
 assert.deepEqual(await historyDates(p),[]);await p.waitText('#histTable','Nenhuma movimentacao encontrada.');
 await p.fill('#hSearch','Zerado');assert.deepEqual(await historyDates(p),['01/02/2026']);
 await clearSearch(p,'#hSearch');await p.select('#hTipo','');await period(p,'','');
 assert.equal((await rows(p,'#histTable')).length,6);assert.deepEqual(await filterState(p),before);
});
scenario('periodo invertido informa erro e recupera a consulta apos corrigir',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');const before=await filterState(p);
 await period(p,'2026-02-01','2026-01-01');
 await p.waitText('#histTable [role="alert"]','A data inicial deve ser anterior ou igual a data final.');
 assert.deepEqual(await historyDates(p),[]);
 await period(p,'2026-02-01','2026-02-01');assert.deepEqual(await historyDates(p),['01/02/2026']);
 await period(p,'2030-01-01','2030-12-31');await p.waitText('#histTable','Nenhuma movimentacao encontrada.');
 await period(p,'','');assert.equal((await rows(p,'#histTable')).length,6);
 assert.deepEqual(await filterState(p),before,'corrigir período não modifica dados ou gravações');
});

async function cadastro(p,nome='Cadastro validacao QA'){
 await login(p);await nav(p,'cadastro');
 await p.fill('#cNome',nome);await p.select('#cCat','Papelaria');
}
async function cadastroState(p){
 return p.driver.executeScript(`return {
  ...{saved:window.__qaData(),items:window.items,hist:window.hist,writes:window.__qaWrites.length},
  fields:['cNome','cCat','cQtd','cMin'].map(id=>document.getElementById(id).value)
 }`);
}
scenario('cadastro rejeita quantidades e minimos negativos sem alterar dados ou formulario',async p=>{
 await cadastro(p);
 for(const [qtd,min,message] of [['-2','1',/quantidade inicial valida/],['4','-3',/estoque minimo valido/]]){
  await p.fill('#cQtd',qtd);await p.fill('#cMin',min);
  const before=await cadastroState(p);
  await p.click('button[onclick="addItem()"]');await p.alert(message);
  assert.deepEqual(await cadastroState(p),before,'rejeicao preserva formulario, saldos, historico e gravacoes');
 }
});
scenario('cadastro rejeita campos numericos vazios ou incompletos e permite corrigir',async p=>{
 await cadastro(p);
 for(const [field,value,message] of [['#cQtd','',/quantidade inicial valida/],['#cMin','',/estoque minimo valido/],
  ['#cQtd','e',/quantidade inicial valida/],['#cMin','e',/estoque minimo valido/]]){
  await p.fill('#cQtd','4');await p.fill('#cMin','1');await p.fill(field,value);
  const before=await cadastroState(p);
  await p.click('button[onclick="addItem()"]');await p.alert(message);
  assert.deepEqual(await cadastroState(p),before);
 }
 await p.fill('#cQtd','4');await p.fill('#cMin','1');
 await p.click('button[onclick="addItem()"]');await p.waitText('#cadTable','Cadastro validacao QA');
 assert.equal(await p.driver.executeScript('return window.__qaWrites.length'),1);
});
scenario('cadastro aceita zero e fracionarios preservando itens e historico anteriores',async p=>{
 await cadastro(p,'Zero cadastro QA');const before=await filterState(p);
 for(const [nome,qtd,min] of [['Zero cadastro QA','0','0'],['Fracionario cadastro QA','0.25','0.5']]){
  await p.fill('#cNome',nome);await p.fill('#cQtd',qtd);await p.fill('#cMin',min);
  await p.click('button[onclick="addItem()"]');await p.waitText('#cadTable',nome);
 }
 const after=await filterState(p);
 assert.deepEqual(after.saved.items.slice(0,3),before.saved.items);
 assert.deepEqual(after.saved.items.slice(3),[
  {nome:'Zero cadastro QA',cat:'Papelaria',qtd:0,min:0},
  {nome:'Fracionario cadastro QA',cat:'Papelaria',qtd:0.25,min:0.5}
 ]);
 assert.deepEqual(after.saved.hist,before.saved.hist);
 assert.deepEqual(after.saved.extraCats,before.saved.extraCats);assert.equal(after.writes,2);
 await kpis(p,['5','1','2','2']);
});

scenario('cadastro com falha conserva rascunho e dados e permite repetir uma unica inclusao',async p=>{
 await cadastro(p,'Rascunho persistencia QA');await p.fill('#cQtd','4');await p.fill('#cMin','1');
 const before=await cadastroState(p);await p.driver.executeScript('window.__qaFailNextWrite=true');
 await p.click('button[onclick="addItem()"]');await p.alert(/Erro ao salvar dados/);
 assert.deepEqual(await cadastroState(p),before);
 await p.waitText('#syncLabel','falha ao salvar');assert.equal(await (await p.element('#cNome')).isEnabled(),true);
 assert.equal(await (await p.element('button[onclick="addItem()"]')).isEnabled(),true);
 await p.click('button[onclick="addItem()"]');await p.waitText('#cadTable','Rascunho persistencia QA');
 const after=await cadastroState(p);assert.equal(after.writes,1);assert.equal(after.saved.items.length,4);
 assert.deepEqual(after.saved.items.slice(0,3),before.saved.items);assert.deepEqual(after.saved.hist,before.saved.hist);
 assert.deepEqual(after.saved.extraCats,before.saved.extraCats);
 assert.deepEqual(after.saved.items[3],{nome:'Rascunho persistencia QA',cat:'Papelaria',qtd:4,min:1});
 assert.deepEqual(after.items,after.saved.items);assert.equal(after.fields[0],'');await p.waitText('#syncLabel','sincronizado');
});
scenario('cadastro pendente bloqueia repeticao e outras alteracoes locais ate confirmar',async p=>{
 await cadastro(p,'Inclusao em espera QA');await p.fill('#cQtd','4');await p.fill('#cMin','1');
 const before=await cadastroState(p);await p.driver.executeScript('window.__qaHoldNextWrite=true');
 await p.click('button[onclick="addItem()"]');await p.waitText('button[onclick="addItem()"]','Adicionando...');
 for(const id of ['cNome','cCat','cQtd','cMin'])assert.equal(await (await p.element('#'+id)).isEnabled(),false);
 assert.equal(await (await p.element('button[onclick="addItem()"]')).isEnabled(),false);
 assert.deepEqual(await cadastroState(p),before,'antes da confirmacao nao publica item na memoria nem no armazenamento');
 await p.fill('#cCatNova','Categoria bloqueada QA');await p.click('button[onclick="addCat()"]');
 await nav(p,'estoque');await p.click('button[onclick="window.removeItem(0)"]');
 assert.equal(await p.driver.executeScript('return window.__qaWrites.length'),0);
 assert.deepEqual(await p.driver.executeScript('return window.extraCats'),[]);
 await p.driver.executeScript('window.__qaReleaseWrite()');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items.length===4'),10000);
 await nav(p,'cadastro');await p.waitText('#cadTable','Inclusao em espera QA');
 const after=await cadastroState(p);assert.equal(after.writes,1);assert.deepEqual(after.saved.items.slice(0,3),before.saved.items);
 assert.deepEqual(after.saved.extraCats,before.saved.extraCats);assert.deepEqual(after.saved.hist,before.saved.hist);
 assert.equal(await (await p.element('#cNome')).isEnabled(),true);
});

async function movementDraft(p,type,quantity){
 await p.click('button[onclick="openMov()"]');await p.select('#mItem','Produto QA');
 await p.fill('#mQtd',quantity);await p.fill('#mMotivo','Rascunho movimentacao QA');
 if(type==='saida')await p.click('#btnSaida');
}
async function movementState(p){
 return p.driver.executeScript(`return {saved:window.__qaData(),items:window.items,hist:window.hist,cats:window.extraCats,writes:window.__qaWrites.length,
 fields:['mItem','mQtd','mMotivo'].map(id=>document.getElementById(id).value),
 type:document.getElementById('btnSaida').className,modal:document.getElementById('modalOverlay').style.display}`);
}
for(const [type,quantity,expected] of [['entrada',3.5,13.5],['saida',2.5,7.5]]){
 scenario('falha na '+type+' preserva saldo historico e rascunho e retry grava uma vez',async p=>{
  await login(p);await movementDraft(p,type,quantity);const before=await movementState(p);
  await p.driver.executeScript('window.__qaFailNextWrite=true');await p.click('button[onclick="confirmarMov()"]');await p.alert(/Erro ao salvar dados/);
  await p.driver.wait(()=>p.driver.executeScript('return !document.getElementById("mQtd").disabled'),10000);
  assert.deepEqual(await movementState(p),before);await p.waitText('#syncLabel','falha ao salvar');
  assert.equal(await (await p.element('button[onclick="confirmarMov()"]')).isEnabled(),true);
  await p.click('button[onclick="confirmarMov()"]');
  await p.driver.wait(()=>p.driver.executeScript('return document.getElementById("modalOverlay").style.display==="none"'),10000);
  const after=await filterState(p);assert.equal(after.writes,1);assert.equal(after.items[0].qtd,expected);
  assert.deepEqual(after.items,after.saved.items);assert.deepEqual(after.hist,after.saved.hist);
  assert.deepEqual(after.items.slice(1),before.items.slice(1));assert.deepEqual(after.saved.extraCats,before.saved.extraCats);
  assert.equal(after.hist.length,before.hist.length+1);assert.deepEqual(after.hist.slice(1),before.hist);
  assert.equal(after.hist[0].tipo,type);assert.equal(after.hist[0].qtd,quantity);assert.equal(after.hist[0].nome,'Produto QA');
  assert.equal(after.hist[0].motivo,'Rascunho movimentacao QA');assert.equal(after.hist[0].cat,'Papelaria');await p.waitText('#syncLabel','sincronizado');
 });
}
scenario('movimentacao em espera bloqueia formulario e repeticao sem publicar saldo antes da confirmacao',async p=>{
 await login(p);await movementDraft(p,'saida',2.5);const before=await movementState(p);
 await p.driver.executeScript('window.__qaHoldNextWrite=true');await p.click('button[onclick="confirmarMov()"]');await p.waitText('button[onclick="confirmarMov()"]','Gravando...');
 for(const selector of ['#mItem','#mQtd','#mMotivo','#btnEntrada','#btnSaida','button[onclick="closeModal()"]','button[onclick="confirmarMov()"]']){
  assert.equal(await (await p.element(selector)).isEnabled(),false);
 }
 assert.deepEqual(await movementState(p),before);
 // Chamadas aos mesmos handlers públicos exercitam os guards durante a espera controlada.
 await p.driver.executeScript('window.closeModal();window.openMov();window.setTipo("entrada");window.confirmarMov();');
 assert.deepEqual(await movementState(p),before);
 await p.driver.executeScript('window.__qaReleaseWrite()');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&document.getElementById("modalOverlay").style.display==="none"'),10000);
 const after=await filterState(p);assert.equal(after.writes,1);assert.equal(after.items[0].qtd,7.5);assert.equal(after.hist.length,1);assert.equal(after.hist[0].tipo,'saida');
 assert.deepEqual(after.items,after.saved.items);assert.deepEqual(after.hist,after.saved.hist);assert.deepEqual(after.items.slice(1),before.items.slice(1));
 await p.click('button[onclick="openMov()"]');assert.equal(await (await p.element('#mQtd')).isEnabled(),true);
 assert.equal(await (await p.element('button[onclick="confirmarMov()"]')).isEnabled(),true);
 assert.equal(await (await p.element('#mQtd')).getAttribute('value'),'1');assert.equal(await (await p.element('#mMotivo')).getAttribute('value'),'');
});

scenario('remocao filtrada cancelada ou rejeitada preserva produto historico e permite retry',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'estoque');await p.fill('#eSearch','Zerado QA');
 const button='#estoqueTable button[onclick="window.removeItem(2)"]',before=await filterState(p);
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Zerado QA']);
 await p.click(button);const cancel=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await cancel.getText(),/Remover "Zerado QA"/);await cancel.dismiss();
 assert.deepEqual(await filterState(p),before);
 await p.driver.executeScript('window.__qaFailNextWrite=true');await p.click(button);await p.alert(/Remover "Zerado QA"/);await p.alert(/Erro ao salvar dados/);
 await p.driver.wait(async()=>(await p.element(button)).isEnabled(),10000);
 assert.deepEqual(await filterState(p),before);assert.deepEqual(await productNames(p,'#estoqueTable'),['Zerado QA']);await p.waitText('#syncLabel','falha ao salvar');
 await p.click(button);await p.alert(/Remover "Zerado QA"/);
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items.length===2'),10000);
 const after=await filterState(p);assert.deepEqual(after.items,before.items.slice(0,2));assert.deepEqual(after.items,after.saved.items);
 assert.deepEqual(after.hist,before.hist);assert.deepEqual(after.saved.hist,before.saved.hist);assert.deepEqual(after.saved.extraCats,before.saved.extraCats);
 assert.equal(after.writes,1);assert.deepEqual(await rows(p,'#estoqueTable'),[]);await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 await clearSearch(p,'#eSearch');assert.deepEqual(await productNames(p,'#estoqueTable'),['Produto QA','Critico QA']);await kpis(p,['2','1','1','0']);
});
scenario('remocao no cadastro aguarda gravacao sem sumir da memoria e bloqueia interferencia',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'cadastro');await p.fill('#cNome','Rascunho mantido QA');await p.fill('#cQtd','4');await p.fill('#cMin','1');
 const before=await cadastroState(p),button='#cadTable button[onclick="window.removeItem(0)"]';
 await p.driver.executeScript('window.__qaHoldNextWrite=true');await p.click(button);await p.alert(/Remover "Produto QA"/);await p.waitText(button,'Removendo...');
 const controls=await p.driver.findElements(By.css('#cadTable button[onclick^="window.removeItem("]'));
 for(const control of controls)assert.equal(await control.isEnabled(),false);
 assert.deepEqual(await cadastroState(p),before);
 // Guards públicos locais durante a espera; não é concorrência real do Firestore.
 await p.driver.executeScript('window.removeItem(1);window.addItem();window.addCat();window.openMov();');
 assert.deepEqual(await cadastroState(p),before);assert.equal(await p.driver.executeScript('return document.getElementById("modalOverlay").style.display'), 'none');
 await p.driver.executeScript('window.__qaReleaseWrite()');await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items.length===2'),10000);
 const after=await cadastroState(p);assert.deepEqual(after.items,before.items.slice(1));assert.deepEqual(after.items,after.saved.items);
 assert.deepEqual(after.saved.hist,before.saved.hist);assert.deepEqual(after.hist,before.hist);assert.deepEqual(after.saved.extraCats,before.saved.extraCats);
 assert.deepEqual(after.fields,before.fields);assert.equal(after.writes,1);assert.deepEqual(await productNames(p,'#cadTable'),['Critico QA','Zerado QA']);
 assert.equal(await (await p.element('#cadTable button[onclick="window.removeItem(0)"]')).isEnabled(),true);
 await kpis(p,['2','0','1','1']);await nav(p,'estoque');assert.deepEqual(await productNames(p,'#estoqueTable'),['Critico QA','Zerado QA']);
});

async function categoryState(p){
 return {...await cadastroState(p),...await p.driver.executeScript(`return {cats:window.extraCats,category:document.getElementById('cCatNova').value,
 options:['cCat','eCat'].map(id=>[...document.getElementById(id).options].map(o=>o.value))}`)};
}
scenario('categoria rejeitada preserva rascunhos e opcoes e retry cria uma unica categoria',async p=>{
 await cadastro(p,'Produto rascunho categoria QA');await p.fill('#cQtd','4');await p.fill('#cMin','2');await p.fill('#cCatNova','Categoria retry QA');
 const before=await categoryState(p),button='button[onclick="addCat()"]';
 await p.driver.executeScript('window.__qaFailNextWrite=true');await p.click(button);await p.alert(/Erro ao salvar dados/);
 await p.driver.wait(async()=>(await p.element(button)).isEnabled(),10000);
 assert.deepEqual(await categoryState(p),before);assert.equal(await (await p.element('#cCatNova')).isEnabled(),true);await p.waitText('#syncLabel','falha ao salvar');
 await p.click(button);await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&!document.getElementById("cCatNova").disabled'),10000);
 const saved=await categoryState(p);assert.deepEqual(saved.cats,['Categoria retry QA']);assert.deepEqual(saved.saved.extraCats,saved.cats);
 assert.deepEqual(saved.items,before.items);assert.deepEqual(saved.hist,before.hist);assert.deepEqual(saved.saved.items,before.saved.items);assert.deepEqual(saved.saved.hist,before.saved.hist);
 assert.deepEqual(saved.fields,before.fields);assert.equal(saved.category,'');assert.equal(saved.writes,1);
 for(const options of saved.options)assert.equal(options.filter(c=>c==='Categoria retry QA').length,1);
 await p.fill('#cCatNova','Categoria retry QA');const duplicate=await categoryState(p);await p.click(button);await p.alert(/Categoria ja existe/);
 assert.deepEqual(await categoryState(p),duplicate);await p.waitText(button,'Criar categoria');
});
scenario('categoria em espera bloqueia repeticao e nao publica antes da confirmacao',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'cadastro');await p.fill('#cNome','Produto aguardando categoria QA');await p.select('#cCat','Papelaria');
 await p.fill('#cQtd','4');await p.fill('#cMin','2');await p.fill('#cCatNova','Categoria espera QA');
 const before=await categoryState(p),button='button[onclick="addCat()"]';
 await p.driver.executeScript('window.__qaHoldNextWrite=true');await p.click(button);await p.waitText(button,'Criando...');
 assert.equal(await (await p.element(button)).isEnabled(),false);assert.equal(await (await p.element('#cCatNova')).isEnabled(),false);
 assert.deepEqual(await categoryState(p),before);
 // Exercita somente guards públicos locais durante a espera do adaptador.
 await p.driver.executeScript('window.addCat();window.addItem();window.removeItem(0);window.openMov();');
 assert.deepEqual(await categoryState(p),before);assert.equal(await p.driver.executeScript('return document.getElementById("modalOverlay").style.display'),'none');
 await p.driver.executeScript('window.__qaReleaseWrite()');await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&!document.getElementById("cCatNova").disabled'),10000);
 const saved=await categoryState(p);assert.deepEqual(saved.cats,['Categoria espera QA']);assert.deepEqual(saved.saved.extraCats,saved.cats);
 assert.deepEqual(saved.items,before.items);assert.deepEqual(saved.hist,before.hist);assert.deepEqual(saved.saved.items,before.saved.items);assert.deepEqual(saved.saved.hist,before.saved.hist);
 assert.deepEqual(saved.fields,before.fields);assert.equal(saved.category,'');assert.equal(saved.writes,1);await p.waitText(button,'Criar categoria');
 await p.select('#cCat','Categoria espera QA');assert.equal(await (await p.element('#cCat')).getAttribute('value'),'Categoria espera QA');
 await nav(p,'estoque');await p.select('#eCat','Categoria espera QA');await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 assert.deepEqual((await filterState(p)).saved,saved.saved);assert.equal((await filterState(p)).writes,1);
});

async function emptyDashboard(p){
 await kpis(p,['0','0','0','0']);
 assert.deepEqual(await p.driver.executeScript('return [...document.querySelectorAll("#kpiGrid .kpi-bar-fill")].map(e=>e.style.width)'),['0%','0%','0%','0%']);
 assert.equal(await p.driver.executeScript('return document.getElementById("alertBar").textContent'),'');
 await p.waitText('#criticoCount','0 itens');await p.waitText('#criticoList','Nenhum item critico.');
 await p.waitText('#catChartEmpty','Nenhum produto cadastrado.');
 assert.equal(await (await p.driver.findElement(By.css('#catChartWrap'))).isDisplayed(),false);
}
scenario('remover ultimo produto zera dashboard e preserva historico anterior',async p=>{
 await login(p,'/?qaHistory=dates');const before=await filterState(p);
 await nav(p,'cadastro');
 for(const name of ['Produto QA','Critico QA','Zerado QA']){
  await p.click('#cadTable button[onclick="window.removeItem(0)"]');await p.alert(new RegExp('Remover "'+name+'"'));
  await p.driver.wait(()=>p.driver.executeScript('return window.items.length===arguments[0]',3-['Produto QA','Critico QA','Zerado QA'].indexOf(name)-1),5000);
 }
 const saved=await filterState(p);assert.deepEqual(saved.items,[]);assert.deepEqual(saved.saved.items,[]);
 assert.deepEqual(saved.hist,before.hist);assert.deepEqual(saved.saved.hist,before.saved.hist);assert.deepEqual(saved.saved.extraCats,before.saved.extraCats);assert.equal(saved.writes,3);
 await nav(p,'dashboard');await emptyDashboard(p);
 await p.waitText('#recentHist','Fevereiro QA');await p.waitText('#recentHist','Legado QA');
 for(const [page,table,message]of [['estoque','#estoqueTable','Nenhum produto encontrado.'],['reposicao','#reposTable','Nenhum item precisa de reposicao.'],['pedido','#pedidoTable','Nenhum item precisa de reposicao']]){
  await nav(p,page);await p.waitText(table,message);
 }
 await nav(p,'dashboard');await emptyDashboard(p);assert.deepEqual(await filterState(p),saved);
});
scenario('dashboard inicia vazio sem semear e volta a mostrar produto apos cadastro',async p=>{
 await p.open();
 await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,{items:[],hist:[],extraCats:['Categoria Vazia QA']})).then(()=>done(),e=>done(String(e)));`);
 await p.fill('#loginEmail','qa@example.test');await p.fill('#loginPassword','SenhaQA123!');await p.click('#btnLogin');
 await p.waitText('#sideUserName','qa@example.test');await emptyDashboard(p);await p.waitText('#recentHist','Sem movimentacoes registradas.');
 const empty=await filterState(p);assert.deepEqual(empty.items,[]);assert.deepEqual(empty.saved,{items:[],hist:[],extraCats:['Categoria Vazia QA']});assert.equal(empty.writes,1,'somente preparacao da fixture, sem seed ou escrita ao consultar');
 await nav(p,'cadastro');await p.fill('#cNome','Retorno QA');await p.select('#cCat','Categoria Vazia QA');await p.fill('#cQtd','4');await p.fill('#cMin','1');
 await p.click('button[onclick="addItem()"]');await p.waitText('#cadTable','Retorno QA');
 await nav(p,'dashboard');await kpis(p,['1','1','0','0']);
 assert.equal(await (await p.driver.findElement(By.css('#catChartEmpty'))).isDisplayed(),false);
 assert.equal(await (await p.element('#catChartWrap')).isDisplayed(),true);
 assert.deepEqual(await p.driver.executeScript('return [...document.querySelectorAll("#kpiGrid .kpi-bar-fill")].map(e=>e.style.width)'),['100%','100%','0%','0%']);
 const saved=await filterState(p);assert.deepEqual(saved.items,[{nome:'Retorno QA',cat:'Categoria Vazia QA',qtd:4,min:1}]);assert.deepEqual(saved.saved.items,saved.items);
 assert.deepEqual(saved.hist,[]);assert.deepEqual(saved.saved.extraCats,empty.saved.extraCats);assert.equal(saved.writes,2);
});

async function minimumPrompt(p,selector,value){
 await p.click(selector);await p.alert(/Estoque minimo de/,value);
}
async function expectMinimumState(p,before,index,min,writes){
 const after=await filterState(p);
 const expected=before.items.map((item,i)=>i===index?{...item,min}:item);
 assert.deepEqual(after.items,expected);assert.deepEqual(after.saved.items,expected);
 assert.deepEqual(after.hist,before.hist);assert.deepEqual(after.saved.hist,before.saved.hist);
 assert.deepEqual(after.saved.extraCats,before.saved.extraCats);assert.equal(after.writes,writes);
 return after;
}
scenario('editar minimo pelas tabelas recalcula reposicao pedido e indicadores sem movimentar saldo',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'estoque');await p.fill('#eSearch','Critico QA');await p.select('#eStatus','repor');
 const before=await filterState(p);assert.deepEqual(await productNames(p,'#estoqueTable'),['Critico QA']);
 await minimumPrompt(p,'#estoqueTable button[onclick="window.editMinimum(1)"]','0');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items[1].min===0'),10000);
 const zero=await expectMinimumState(p,before,1,0,1);await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 assert.equal(await (await p.element('#eSearch')).getAttribute('value'),'Critico QA');assert.equal(await (await p.element('#eStatus')).getAttribute('value'),'repor');
 await nav(p,'dashboard');await kpis(p,['3','2','0','1']);
 await nav(p,'reposicao');assert.deepEqual(await productNames(p,'#reposTable'),['Zerado QA']);
 await nav(p,'pedido');assert.deepEqual(await productNames(p,'#pedidoTable'),['Zerado QA']);
 await nav(p,'cadastro');await minimumPrompt(p,'#cadTable button[onclick="window.editMinimum(1)"]','1.5');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===2&&window.items[1].min===1.5'),10000);
 const fraction=await expectMinimumState(p,zero,1,1.5,2);
 await nav(p,'dashboard');await kpis(p,['3','1','1','1']);
 await nav(p,'reposicao');assert.deepEqual(await productNames(p,'#reposTable'),['Zerado QA','Critico QA']);
 const row=await p.driver.findElement(By.xpath('//*[@id="reposTable"]//tr[td[1]="Critico QA"]'));
 assert.deepEqual(await Promise.all((await row.findElements(By.css('td'))).map(e=>e.getText())),['Critico QA','Papelaria','1','1.5','0.5','Repor']);
 await nav(p,'pedido');
 const order=await p.driver.findElement(By.xpath('//*[@id="pedidoTable"]//tr[td[1]="Critico QA"]'));
 assert.deepEqual(await Promise.all((await order.findElements(By.css('td'))).map(e=>e.getText())),['Critico QA','Papelaria','1','1.5','3','Repor']);
 assert.deepEqual(await filterState(p),fraction);
});
scenario('minimo cancelado igual vazio negativo ou invalido nao grava e mantem dados',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'cadastro');const before=await filterState(p),button='#cadTable button[onclick="window.editMinimum(0)"]';
 await p.click(button);const cancel=await p.driver.wait(until.alertIsPresent(),10000);assert.match(await cancel.getText(),/Produto QA/);await cancel.dismiss();
 assert.deepEqual(await filterState(p),before);
 await p.click(button);await p.alert(/Estoque minimo de/);assert.deepEqual(await filterState(p),before);
 for(const invalid of ['','   ','-1','NaN','Infinity','1.5abc','1,5']){
  await minimumPrompt(p,button,invalid);await p.alert(/estoque minimo valido/);
  assert.deepEqual(await filterState(p),before);assert.equal(await (await p.element(button)).isEnabled(),true);
 }
 await minimumPrompt(p,button,' 12 ');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items[0].min===12'),10000);
 await expectMinimumState(p,before,0,12,1);
});
scenario('minimo rejeitado permite retry e espera bloqueia repeticao sem publicar antes de confirmar',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'estoque');const before=await filterState(p),button='#estoqueTable button[onclick="window.editMinimum(0)"]';
 await p.driver.executeScript('window.__qaFailNextWrite=true');await minimumPrompt(p,button,'12');await p.alert(/Erro ao salvar dados/);
 await p.driver.wait(async()=>(await p.element(button)).isEnabled(),10000);
 assert.deepEqual(await filterState(p),before);await p.waitText('#syncLabel','falha ao salvar');
 await p.driver.executeScript('window.__qaHoldNextWrite=true');await minimumPrompt(p,button,'12');await p.waitText(button,'Gravando...');
 assert.deepEqual(await filterState(p),before);
 assert.equal(await p.driver.executeScript('return [...document.querySelectorAll("button")].filter(e=>e.getAttribute("onclick")?.startsWith("window.editMinimum(")).every(e=>e.disabled)'),true);
 // Guards locais durante a espera do adaptador; não é concorrência Firestore real.
 await p.driver.executeScript('window.editMinimum(2);window.removeItem(0);window.addItem();window.addCat();window.openMov();');
 assert.deepEqual(await filterState(p),before);
 assert.equal(await p.driver.executeScript('return document.getElementById("modalOverlay").style.display'),'none');
 await p.driver.executeScript('window.__qaReleaseWrite()');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items[0].min===12'),10000);
 await expectMinimumState(p,before,0,12,1);await p.waitText('#syncLabel','sincronizado');
 assert.equal(await (await p.element(button)).isEnabled(),true);
});

async function accentedStockFixture(p){
 await login(p);
 const fixture={
  items:[
   {nome:'Açúcar QA',cat:'Papelaria',qtd:10,min:2,origemQA:'preservar'},
   {nome:'Ac\u0327u\u0301car Cristal QA',cat:'Producao',qtd:1,min:3},
   {nome:'Produto QA',cat:'Papelaria',qtd:0,min:2}
  ],
  hist:[
   {nome:'Açúcar QA',cat:'Papelaria',tipo:'entrada',qtd:4,motivo:'Recebimento QA',data:'31/01/2026'},
   {nome:'Ac\u0327u\u0301car Cristal QA',cat:'Producao',tipo:'saida',qtd:1,motivo:'Consumo QA',data:'15/01/2026'},
   {nome:'Produto QA',cat:'Papelaria',tipo:'entrada',qtd:1,motivo:'Fevereiro QA',data:'01/02/2026'},
   {nome:'Açúcar QA',cat:'Papelaria',tipo:'entrada',qtd:1,motivo:'Legado QA',data:'Sem data'}
  ],extraCats:[],metadataQA:'Não normalizar dados'
 };
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
 assert.equal(result,'ok');return fixture;
}
scenario('busca de produtos ignora acentos e bordas preservando grafia categoria status e dados',async p=>{
 const fixture=await accentedStockFixture(p);await nav(p,'estoque');const before=await filterState(p);
 const names=fixture.items.map(i=>i.nome);
 for(const query of ['  ACUCAR  ','açúcar','AC\u0327U\u0301CAR']){
  await p.fill('#eSearch',query);assert.deepEqual(await productNames(p,'#estoqueTable'),names.slice(0,2));
 }
 await p.select('#eCat','Producao');await p.select('#eStatus','repor');
 assert.deepEqual(await productNames(p,'#estoqueTable'),[names[1]]);
 await p.select('#eStatus','ok');assert.deepEqual(await rows(p,'#estoqueTable'),[]);
 await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 await p.select('#eCat','');await p.select('#eStatus','');await p.fill('#eSearch',' cristal ');
 assert.deepEqual(await productNames(p,'#estoqueTable'),[names[1]]);
 await p.fill('#eSearch','<b>');assert.deepEqual(await rows(p,'#estoqueTable'),[]);
 await p.fill('#eSearch','   ');assert.deepEqual(await productNames(p,'#estoqueTable'),names);
 await clearSearch(p,'#eSearch');assert.deepEqual(await productNames(p,'#estoqueTable'),names);
 assert.deepEqual(await filterState(p),before);
 assert.deepEqual(before.saved,fixture,'Consulta não normaliza grafia nem regrava metadados da fixture');
});
scenario('busca normalizada do historico combina tipo periodo e erro de intervalo sem gravar',async p=>{
 const fixture=await accentedStockFixture(p);await nav(p,'movimentacoes');const before=await filterState(p),all=await rows(p,'#histTable');
 await p.fill('#hSearch','  ACUCAR  ');
 assert.deepEqual(await productNames(p,'#histTable',2),[fixture.items[0].nome,fixture.items[1].nome,fixture.items[0].nome]);
 await period(p,'2026-01-01','2026-01-31');assert.deepEqual(await historyDates(p),['31/01/2026','15/01/2026']);
 await p.select('#hTipo','saida');await p.fill('#hSearch','açúcar');
 assert.deepEqual(await historyDates(p),['15/01/2026']);
 await p.fill('#hSearch','AC\u0327U\u0301CAR');assert.deepEqual(await historyDates(p),['15/01/2026']);
 await period(p,'2026-02-01','2026-01-01');await p.waitText('#histTable [role="alert"]','A data inicial deve ser anterior ou igual a data final.');
 await period(p,'2026-01-15','2026-01-15');assert.deepEqual(await historyDates(p),['15/01/2026']);
 await p.fill('#hSearch','sem correspondencia QA');assert.deepEqual(await rows(p,'#histTable'),[]);
 await p.select('#hTipo','');await period(p,'','');await p.fill('#hSearch','   ');
 assert.deepEqual(await rows(p,'#histTable'),all);await clearSearch(p,'#hSearch');
 assert.deepEqual(await filterState(p),before);
});

scenario('categoria do historico combina busca tipo e periodo e permanece apos remover produto',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');const before=await filterState(p),all=await rows(p,'#histTable');
 const options=()=>p.driver.executeScript('return [...document.getElementById("hCat").options].map(o=>({value:o.value,text:o.textContent}))');
 assert.deepEqual(await options(),[{value:'',text:'Todas as categorias'},{value:'Papelaria',text:'Papelaria'},{value:'Producao',text:'Producao'}]);
 await p.select('#hCat','Papelaria');assert.deepEqual(await historyDates(p),['31/01/2026','15/01/2026','01/01/2026','31/12/2025','Sem data']);
 await p.fill('#hSearch','  PRODUTO QA  ');await p.select('#hTipo','entrada');await period(p,'2026-01-01','2026-01-31');
 assert.deepEqual(await historyDates(p),['31/01/2026']);
 await period(p,'2026-02-01','2026-01-01');await p.waitText('#histTable [role="alert"]','A data inicial deve ser anterior ou igual a data final.');
 assert.equal(await (await p.element('#hCat')).getAttribute('value'),'Papelaria');
 await period(p,'','');await p.select('#hTipo','');await clearSearch(p,'#hSearch');await p.select('#hCat','Producao');
 assert.deepEqual(await historyDates(p),['01/02/2026']);assert.deepEqual(await productNames(p,'#histTable',2),['Zerado QA']);
 await nav(p,'estoque');await nav(p,'movimentacoes');assert.equal(await (await p.element('#hCat')).getAttribute('value'),'Producao');
 assert.deepEqual(await filterState(p),before,'Consultar categorias não grava ou modifica dados');
 await nav(p,'cadastro');await p.click('#cadTable button[onclick="window.removeItem(2)"]');await p.alert(/Remover "Zerado QA"/);
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items.length===2'),10000);
 await nav(p,'movimentacoes');assert.equal(await (await p.element('#hCat')).getAttribute('value'),'Producao');
 assert.deepEqual(await historyDates(p),['01/02/2026']);assert.deepEqual(await options(),[{value:'',text:'Todas as categorias'},{value:'Papelaria',text:'Papelaria'},{value:'Producao',text:'Producao'}]);
 const removed=await filterState(p);assert.deepEqual(removed.hist,before.hist);assert.deepEqual(removed.saved.hist,before.saved.hist);assert.equal(removed.writes,1);
 await p.select('#hCat','');assert.deepEqual(await rows(p,'#histTable'),all);assert.deepEqual(await filterState(p),removed);
});
scenario('categorias historicas acompanham snapshot preservam escolha valida e liberam categoria ausente',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');await p.select('#hCat','Papelaria');await p.select('#hTipo','entrada');await p.fill('#hSearch','Produto');await period(p,'2026-01-01','2026-01-31');
 const before=await filterState(p),literal='Categoria "QA" & arquivo';
 const apply=async fixture=>{
  const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
  assert.equal(result,'ok');
 };
 const fixture={...before.saved,hist:[{tipo:'entrada',nome:'Produto historico QA',cat:literal,qtd:2,motivo:'Arquivo QA',data:'20/01/2026'},...before.hist]};
 await apply(fixture);assert.equal(await (await p.element('#hCat')).getAttribute('value'),'Papelaria');assert.deepEqual(await historyDates(p),['31/01/2026']);
 const options=await p.driver.executeScript('return [...document.getElementById("hCat").options].map(o=>({value:o.value,text:o.textContent}))');
 assert.deepEqual(options.find(o=>o.value===literal),{value:literal,text:literal});
 const snap=await filterState(p);assert.deepEqual(snap.saved,fixture);assert.equal(snap.writes,before.writes+1);
 await p.select('#hCat',literal);assert.deepEqual(await historyDates(p),['20/01/2026']);assert.deepEqual(await filterState(p),snap);
 const next={...fixture,hist:fixture.hist.filter(h=>h.cat!==literal)};
 await apply(next);assert.equal(await (await p.element('#hCat')).getAttribute('value'),'');
 assert.equal(await (await p.element('#hSearch')).getAttribute('value'),'Produto');assert.equal(await (await p.element('#hTipo')).getAttribute('value'),'entrada');
 assert.equal(await (await p.element('#hInicio')).getAttribute('value'),'2026-01-01');assert.equal(await (await p.element('#hFim')).getAttribute('value'),'2026-01-31');
 assert.deepEqual(await historyDates(p),['31/01/2026']);
 assert.equal(await p.driver.executeScript('return [...document.getElementById("hCat").options].some(o=>o.value===arguments[0])',literal),false);
 const saved=await filterState(p);assert.deepEqual(saved.saved,next);assert.equal(saved.writes,before.writes+2);
 await p.select('#hCat','Producao');await p.waitText('#histTable','Nenhuma movimentacao encontrada.');assert.deepEqual(await filterState(p),saved);
});

scenario('seletores de categoria preservam texto literal e selecao valida sem gravar consulta',async p=>{
 await login(p);const initial=await filterState(p);
 const literal='Categoria <b>QA</b> & "Equipe"',extra='Extra &lt;QA&gt;';
 const fixture={...initial.saved,items:initial.items.map((item,index)=>index===0?{...item,cat:literal}:item),extraCats:[extra]};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
 assert.equal(result,'ok');const before=await filterState(p);
 const options=id=>p.driver.executeScript('return [...document.getElementById(arguments[0]).options].map(o=>({value:o.value,text:o.textContent,children:o.children.length}))',id);
 for(const id of ['eCat','cCat']){
  const values=await options(id);
  assert.deepEqual(values.find(o=>o.value===literal),{value:literal,text:literal,children:0});
  assert.deepEqual(values.find(o=>o.value===extra),{value:extra,text:extra,children:0});
 }
 await nav(p,'estoque');await p.select('#eCat',literal);
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Produto QA']);
 await nav(p,'cadastro');await p.select('#cCat',extra);
 await nav(p,'estoque');
 assert.equal(await (await p.element('#eCat')).getAttribute('value'),literal);
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Produto QA']);
 await nav(p,'cadastro');assert.equal(await (await p.element('#cCat')).getAttribute('value'),extra);
 assert.deepEqual(await filterState(p),before);
 const next={...fixture,extraCats:[]};
 const changed=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,next);
 assert.equal(changed,'ok');assert.equal(await (await p.element('#cCat')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.getElementById("eCat").value'),literal);
 const received=await filterState(p);assert.equal(received.writes,before.writes+1);assert.deepEqual(received.saved,next);
 await nav(p,'estoque');assert.deepEqual(await productNames(p,'#estoqueTable'),['Produto QA']);assert.deepEqual(await filterState(p),received);
});
scenario('produto com marcacao e entidade literal continua selecionavel e movimenta somente seu saldo',async p=>{
 await login(p);const initial=await filterState(p);
 const name='Produto <qa> & "Teste" &lt;arquivo&gt;',category='Categoria &lt;QA&gt;';
 const fixture={...initial.saved,items:initial.items.map((item,index)=>index===0?{...item,nome:name,cat:category}:item)};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
 assert.equal(result,'ok');const before=await filterState(p);
 await p.click('button[onclick="openMov()"]');await p.select('#mItem',name);
 assert.equal(await (await p.element('#mItem')).getAttribute('value'),name);
 assert.deepEqual(await p.driver.executeScript('return [...document.getElementById("mItem").options].filter(o=>o.value===arguments[0]).map(o=>({value:o.value,text:o.textContent,children:o.children.length}))',name),[{value:name,text:name,children:0}]);
 await p.waitText('#saldoInfo','Saldo atual: 10 unidades');
 await p.click('button[onclick="closeModal()"]');assert.deepEqual(await filterState(p),before);
 await movement(p,2,'entrada',name);
 await p.driver.wait(()=>p.driver.executeScript('return window.items[0].qtd===12&&document.getElementById("modalOverlay").style.display==="none"'),10000);
 const saved=await filterState(p);
 assert.deepEqual(saved.items,[{...before.items[0],qtd:12},...before.items.slice(1)]);
 assert.deepEqual(saved.saved.items,saved.items);assert.deepEqual(saved.hist.slice(1),before.hist);
 assert.equal(saved.hist[0].nome,name);assert.equal(saved.hist[0].cat,category);assert.equal(saved.hist[0].qtd,2);
 assert.equal(saved.hist[0].tipo,'entrada');assert.equal(saved.hist[0].motivo,'Movimento QA');
 assert.deepEqual(saved.saved.hist,saved.hist);assert.equal(saved.writes,before.writes+1);
 await p.click('button[onclick="openMov()"]');assert.equal(await (await p.element('#mItem')).getAttribute('value'),name);
 await p.select('#mItem','Critico QA');await p.select('#mItem',name);
 await p.waitText('#saldoInfo','Saldo atual: 12 unidades');
 await p.click('button[onclick="closeModal()"]');assert.deepEqual(await filterState(p),saved);
});

async function literalTableFixture(p){
 await login(p);const initial=await filterState(p);
 const nome='Produto <span id="qa-render-name">QA & "Texto"</span> &lt;arquivo&gt; " data-qa-injected="yes';
 const cat='<b id="qa-render-cat">Categoria & "QA"</b> &lt;legado&gt;';
 const motivo='<i id="qa-render-reason">Uso & "QA"</i> &lt;motivo&gt;';
 const data='<em id="qa-render-date">Sem data & "QA"</em>';
 const fixture={...initial.saved,items:initial.items.map((item,index)=>index===0?{...item,nome,cat,qtd:0}:item),
  hist:[{tipo:'saida',nome,cat,qtd:2,motivo,data},...initial.hist]};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
 assert.equal(result,'ok');return {nome,cat,motivo,data};
}
async function noLiteralElements(p){
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#qa-render-name,#qa-render-cat,#qa-render-reason,#qa-render-date,[data-qa-injected]").length'),0);
}
scenario('textos de produtos e historico ficam literais em dashboard e todas as tabelas sem gravar',async p=>{
 const literal=await literalTableFixture(p),before=await filterState(p);
 await p.waitText('#alertBar',literal.nome);await p.waitText('#criticoList',literal.nome);
 await p.waitText('#recentHist',literal.nome);await p.waitText('#recentHist',literal.motivo);await p.waitText('#recentHist',literal.data);
 assert.equal(await p.driver.executeScript('return document.querySelector("#criticoList td").getAttribute("title")'),literal.nome);
 await noLiteralElements(p);
 for(const [page,table]of [['estoque','#estoqueTable'],['cadastro','#cadTable'],['reposicao','#reposTable'],['pedido','#pedidoTable']]){
  await nav(p,page);await p.waitText(table,literal.nome);await p.waitText(table,literal.cat);
  assert.equal(await p.driver.executeScript('return [...document.querySelectorAll(arguments[0]+" td[title]")].find(e=>e.textContent===arguments[1]).title',table,literal.nome),literal.nome);
  await noLiteralElements(p);
 }
 await nav(p,'estoque');await p.select('#eCat',literal.cat);await p.fill('#eSearch','arquivo');
 assert.deepEqual(await productNames(p,'#estoqueTable'),[literal.nome]);
 await nav(p,'movimentacoes');assert.deepEqual(await Promise.all((await p.driver.findElements(By.css('#histTable tbody tr:first-child td'))).map(cell=>cell.getText())),[literal.data,literal.nome,literal.cat,'Saida','-2',literal.motivo]);
 await p.select('#hCat',literal.cat);assert.deepEqual(await productNames(p,'#histTable',2),[literal.nome]);await noLiteralElements(p);
 assert.deepEqual(await filterState(p),before);
});
scenario('movimentacao preserva texto original e pedido HTML escapa atributos e entidades sem imprimir',async p=>{
 const literal=await literalTableFixture(p),before=await filterState(p);
 await p.click('button[onclick="openMov()"]');await p.select('#mItem',literal.nome);await p.fill('#mQtd',1);await p.fill('#mMotivo',literal.motivo);
 await p.click('button[onclick="confirmarMov()"]');
 await p.driver.wait(()=>p.driver.executeScript('return window.items[0].qtd===1&&document.getElementById("modalOverlay").style.display==="none"'),10000);
 const saved=await filterState(p);
 assert.deepEqual(saved.items,[{...before.items[0],qtd:1},...before.items.slice(1)]);
 assert.deepEqual(saved.saved.items,saved.items);assert.deepEqual(saved.hist.slice(1),before.hist);
 assert.equal(saved.hist[0].nome,literal.nome);assert.equal(saved.hist[0].cat,literal.cat);assert.equal(saved.hist[0].motivo,literal.motivo);
 assert.equal(saved.hist[0].qtd,1);assert.equal(saved.hist[0].tipo,'entrada');assert.deepEqual(saved.saved.hist,saved.hist);assert.equal(saved.writes,before.writes+1);
 await nav(p,'movimentacoes');await p.select('#hCat',literal.cat);
 assert.deepEqual(await productNames(p,'#histTable',2),[literal.nome,literal.nome]);await noLiteralElements(p);
 await nav(p,'pedido');await p.waitText('#pedidoTable',literal.nome);
 const report=await p.driver.executeScript(`
  const original=window.open;let html='',closed=false;
  try{window.open=()=>({document:{write(value){html+=value;},close(){closed=true;}}});window.printPedido();}
  finally{window.open=original;}
  const documentReport=new DOMParser().parseFromString(html,'text/html');
  return {closed,rows:[...documentReport.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].map(td=>td.textContent)),
   injected:documentReport.querySelectorAll('#qa-render-name,#qa-render-cat,#qa-render-reason,#qa-render-date,[data-qa-injected]').length};
 `);
 assert.equal(report.closed,true);assert.equal(report.injected,0);
 const expected=saved.items.filter(i=>i.qtd<=i.min).sort((a,b)=>a.qtd-b.qtd).map(i=>[i.nome,i.cat,String(i.qtd),String(i.min),String(i.min*2),i.qtd<=0?'ZERADO':'REPOR']);
 assert.deepEqual(report.rows,expected);assert.deepEqual(await filterState(p),saved);await noLiteralElements(p);
});

scenario('entrada com saldo fora do limite numerico e recusada sem gravacao e permite correcao',async p=>{
 await login(p);const initial=await filterState(p);
 const fixture={...initial.saved,items:initial.items.map((item,index)=>index===0?{...item,qtd:1e308}:item)};
 const applied=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
 assert.equal(applied,'ok');const before=await filterState(p);
 await movement(p,'1e308');await p.alert(/saldo resultante deve ser finito/);
 assert.equal(await (await p.element('#mQtd')).getAttribute('value'),'1e308');
 assert.deepEqual(await filterState(p),before);
 assert.equal(await (await p.element('#mQtd')).isEnabled(),true);
 assert.equal(await (await p.element('#mItem')).getAttribute('value'),'Produto QA');
 assert.equal(await (await p.element('#mMotivo')).getAttribute('value'),'Movimento QA');
 await p.fill('#mQtd','1e307');await p.click('button[onclick="confirmarMov()"]');await committed(p,before.writes+1);
 const saved=await filterState(p);
 assert.deepEqual(saved.items,[{...before.items[0],qtd:1.1e308},...before.items.slice(1)]);
 assert.deepEqual(saved.saved.items,saved.items);assert.deepEqual(saved.hist.slice(1),before.hist);
 assert.deepEqual({...saved.hist[0],data:'DATA QA'},{tipo:'entrada',nome:'Produto QA',cat:'Papelaria',qtd:1e307,motivo:'Movimento QA',data:'DATA QA'});
 assert.deepEqual(saved.saved.hist,saved.hist);assert.equal(saved.writes,before.writes+1);
});
scenario('quantidades vazia negativa zero ou nao representavel nao gravam e fracao continua utilizavel',async p=>{
 await login(p);const before=await filterState(p);
 await p.click('button[onclick="openMov()"]');await p.select('#mItem','Produto QA');await p.fill('#mMotivo','Fracao QA');
 for(const quantity of ['',0,-1,'1e309']){
  await p.fill('#mQtd',quantity);await p.click('button[onclick="confirmarMov()"]');await p.alert(/finita e maior que zero/);
  assert.deepEqual(await filterState(p),before);assert.equal(await (await p.element('#mQtd')).isEnabled(),true);
 }
 await p.fill('#mQtd','1.25');await p.click('button[onclick="confirmarMov()"]');await committed(p,1);
 await movement(p,'0.25','saida');await committed(p,2);
 const saved=await filterState(p);
 assert.deepEqual(saved.items,[{...before.items[0],qtd:11},...before.items.slice(1)]);
 assert.deepEqual(saved.saved.items,saved.items);assert.deepEqual(saved.hist.slice(2),before.hist);
 assert.deepEqual(saved.hist.slice(0,2).map(h=>[h.tipo,h.nome,h.qtd,h.motivo]),[
  ['saida','Produto QA',0.25,'Movimento QA'],['entrada','Produto QA',1.25,'Fracao QA']
 ]);
 assert.deepEqual(saved.saved.hist,saved.hist);assert.equal(saved.writes,2);
});


scenario('limpar filtros do historico restaura todas as linhas e foco sem alterar outros filtros ou dados',async p=>{
 await login(p,'/?qaHistory=dates');
 await nav(p,'estoque');await p.fill('#eSearch','Critico');await p.select('#eCat','Papelaria');await p.select('#eStatus','repor');
 const products=await rows(p,'#estoqueTable');
 await nav(p,'movimentacoes');
 const before=await filterState(p),all=await rows(p,'#histTable');
 assert.equal(all.length,6);
 await p.fill('#hSearch','PRODUTO');await p.select('#hCat','Papelaria');await p.select('#hTipo','saida');
 await period(p,'2026-01-01','2026-01-31');
 assert.deepEqual(await historyDates(p),['15/01/2026']);
 await p.click('#hLimpar');
 assert.deepEqual(await p.driver.executeScript('return ["hSearch","hCat","hTipo","hInicio","hFim"].map(id=>document.getElementById(id).value)'),['','','','','']);
 assert.deepEqual(await rows(p,'#histTable'),all,'inclui registro legado sem data e mantém ordem original');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 assert.deepEqual(await filterState(p),before);
 await nav(p,'estoque');
 assert.deepEqual(await rows(p,'#estoqueTable'),products);
 assert.deepEqual(await p.driver.executeScript('return ["eSearch","eCat","eStatus"].map(id=>document.getElementById(id).value)'),['Critico','Papelaria','repor']);
 await nav(p,'movimentacoes');await p.fill('#hSearch','Zerado');
 assert.deepEqual(await productNames(p,'#histTable',2),['Zerado QA']);
 await p.click('#hLimpar');assert.deepEqual(await rows(p,'#histTable'),all);
 assert.deepEqual(await filterState(p),before);
});

scenario('limpar filtros recupera periodo invertido resultado vazio e historico inicialmente vazio',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');
 const before=await filterState(p),all=await rows(p,'#histTable');
 await p.fill('#hSearch','Produto');await p.select('#hCat','Papelaria');await p.select('#hTipo','entrada');
 await period(p,'2026-02-01','2026-01-01');
 await p.waitText('#histTable [role="alert"]','A data inicial deve ser anterior ou igual a data final.');
 await (await p.element('#hLimpar')).sendKeys(Key.ENTER);
 assert.deepEqual(await rows(p,'#histTable'),all);
 assert.equal((await p.driver.findElements(By.css('#histTable [role="alert"]'))).length,0);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 await p.fill('#hSearch','Sem correspondencia QA');await p.waitText('#histTable','Nenhuma movimentacao encontrada.');
 await p.click('#hLimpar');assert.deepEqual(await rows(p,'#histTable'),all);
 await p.click('#hLimpar');assert.deepEqual(await rows(p,'#histTable'),all);
 assert.deepEqual(await filterState(p),before);
 // Novo navegador/fixture não é necessário: abrir novamente reinicia o banco de memória.
 await login(p);await nav(p,'movimentacoes');const empty=await filterState(p);
 await p.fill('#hSearch','Qualquer QA');await period(p,'2026-02-01','2026-01-01');
 await p.click('#hLimpar');await p.waitText('#histTable','Nenhuma movimentacao encontrada.');
 assert.deepEqual(await rows(p,'#histTable'),[]);
 assert.deepEqual(await p.driver.executeScript('return ["hSearch","hCat","hTipo","hInicio","hFim"].map(id=>document.getElementById(id).value)'),['','','','','']);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 assert.deepEqual(await filterState(p),empty);
});

scenario('resumo do historico conta somente a intersecao consultada e recupera periodo invalido ao limpar',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');const before=await filterState(p);
 assert.equal(await (await p.element('#histSummary')).getAttribute('role'),'status');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 6 · Entradas: 3 · Saidas: 3');
 await p.fill('#hSearch','PRODUTO');await p.select('#hCat','Papelaria');await p.select('#hTipo','entrada');
 await period(p,'2026-01-01','2026-01-31');
 assert.deepEqual(await historyDates(p),['31/01/2026']);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 1 · Entradas: 1 · Saidas: 0');
 await p.select('#hTipo','saida');
 assert.deepEqual(await historyDates(p),['15/01/2026']);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 1 · Entradas: 0 · Saidas: 1');
 await p.fill('#hSearch','Sem correspondencia QA');await p.waitText('#histTable','Nenhuma movimentacao encontrada.');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 0 · Entradas: 0 · Saidas: 0');
 await period(p,'2026-02-01','2026-01-01');
 assert.equal(await p.text('#histSummary'),'Historico: periodo invalido.');
 await p.waitText('#histTable [role="alert"]','A data inicial deve ser anterior ou igual a data final.');
 await (await p.element('#hLimpar')).sendKeys(Key.ENTER);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 6 · Entradas: 3 · Saidas: 3');
 assert.equal((await rows(p,'#histTable')).length,6);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 await nav(p,'estoque');await nav(p,'movimentacoes');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 6 · Entradas: 3 · Saidas: 3');
 assert.deepEqual(await filterState(p),before);
});

scenario('resumo acompanha snapshot tipos legados historico vazio e movimento confirmado sem gravar consultas',async p=>{
 await login(p);await nav(p,'movimentacoes');const initial=await filterState(p);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 0 · Entradas: 0 · Saidas: 0');
 const fixture={...initial.saved,hist:[
  {tipo:'entrada',nome:'Produto QA',cat:'Papelaria',qtd:1,motivo:'Entrada QA',data:'01/01/2026'},
  {tipo:'saida',nome:'Produto QA',cat:'Papelaria',qtd:2,motivo:'Saida QA',data:'02/01/2026'},
  {tipo:'ajuste legado QA',nome:'Produto QA',cat:'Papelaria',qtd:3,motivo:'Legado QA',data:'Sem data'}
 ]};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
 assert.equal(result,'ok');const received=await filterState(p);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 3 · Entradas: 1 · Saidas: 1 · Outros tipos: 1');
 await period(p,'2026-01-01','2026-01-02');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 2 · Entradas: 1 · Saidas: 1');
 await p.select('#hTipo','saida');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 1 · Entradas: 0 · Saidas: 1');
 await p.click('#hLimpar');assert.deepEqual(await filterState(p),received);
 await movement(p,1);await committed(p,received.writes+1);
 await p.waitText('#histSummary','Movimentacoes: 4 · Entradas: 2 · Saidas: 1 · Outros tipos: 1');
 const saved=await filterState(p);
 assert.deepEqual(saved.items,[{...received.items[0],qtd:11},...received.items.slice(1)]);
 assert.deepEqual(saved.hist.slice(1),received.hist);assert.equal(saved.hist[0].qtd,1);assert.equal(saved.hist[0].tipo,'entrada');
 assert.deepEqual(saved.saved.items,saved.items);assert.deepEqual(saved.saved.hist,saved.hist);
 assert.equal(saved.writes,received.writes+1);
 await p.select('#hTipo','saida');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 1 · Entradas: 0 · Saidas: 1');
 assert.deepEqual(await filterState(p),saved);
});


async function legacyMovementFixture13(p){
 await login(p);const initial=await filterState(p),base={nome:'Produto QA',cat:'Papelaria',motivo:'Legado QA',data:'01/01/2026'};
 const literal='ajuste <span id="qa-legacy-type">QA & "literal"</span>';
 const hist=[
  {...base,tipo:'entrada',qtd:1},{...base,tipo:'saida',qtd:2},{...base,tipo:literal,qtd:3},
  {...base,tipo:null,qtd:4},{...base,tipo:'',qtd:5},{...base,tipo:7,qtd:6},{...base,qtd:7}
 ];
 const fixture={...initial.saved,hist};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);
 assert.equal(result,'ok');return {before:await filterState(p),literal};
}
async function historyTypeCells13(p){
 return p.driver.executeScript(`return [...document.querySelectorAll('#histTable tbody tr')].map(tr=>({
  type:tr.cells[3].textContent,quantity:tr.cells[4].textContent,
  knownBadge:!!tr.cells[3].querySelector('.b-ok,.b-danger')
 }));`);
}
scenario('tipos legados e ausentes nao aparecem como saida no historico ou dashboard nem viram HTML',async p=>{
 const {before,literal}=await legacyMovementFixture13(p);
 const recent=await p.driver.executeScript(`return [...document.querySelectorAll('#recentHist .hist-row')].map(row=>({
  icon:row.querySelector('.hist-icon').textContent,label:row.querySelector('.hist-icon').getAttribute('aria-label'),
  quantity:row.lastElementChild.textContent,negative:!!row.querySelector('.hist-icon.out')
 }));`);
 assert.deepEqual(recent.map(r=>r.icon),['+','-','?','?','?','?','?']);
 assert.deepEqual(recent.map(r=>r.quantity),['+1','-2','3','4','5','6','7']);
 assert.deepEqual(recent.map(r=>r.label),['Entrada','Saida','Outro tipo: '+literal,...Array(4).fill('Tipo nao informado')]);
 assert.deepEqual(recent.map(r=>r.negative),[false,true,false,false,false,false,false]);
 await nav(p,'movimentacoes');const cells=await historyTypeCells13(p);
 assert.deepEqual(cells.map(c=>c.type),recent.map(r=>r.label));
 assert.deepEqual(cells.map(c=>c.quantity),recent.map(r=>r.quantity));
 assert.deepEqual(cells.map(c=>c.knownBadge),[true,true,false,false,false,false,false]);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 7 · Entradas: 1 · Saidas: 1 · Outros tipos: 5');
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#qa-legacy-type").length'),0);
 assert.deepEqual(await filterState(p),before);
});
scenario('tipos conhecidos continuam filtraveis e snapshot e movimento recompõem apresentacao sem regravar legado',async p=>{
 const {before}=await legacyMovementFixture13(p);await nav(p,'movimentacoes');
 await p.fill('#hSearch','PRODUTO');await p.select('#hCat','Papelaria');await period(p,'2026-01-01','2026-01-01');
 for(const [type,label,quantity]of [['entrada','Entrada','+1'],['saida','Saida','-2']]){
  await p.select('#hTipo',type);assert.deepEqual(await historyTypeCells13(p),[{type:label,quantity,knownBadge:true}]);
 }
 await p.click('#hLimpar');assert.equal((await historyTypeCells13(p)).length,7);assert.deepEqual(await filterState(p),before);
 const fixture={...before.saved,hist:before.hist.map((h,index)=>index===2?{...h,tipo:'entrada'}:index===3?{...h,tipo:'   '}:h)};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);assert.equal(result,'ok');
 const received=await filterState(p);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 7 · Entradas: 2 · Saidas: 1 · Outros tipos: 4');
 assert.deepEqual((await historyTypeCells13(p)).slice(2,4),[{type:'Entrada',quantity:'+3',knownBadge:true},{type:'Tipo nao informado',quantity:'4',knownBadge:false}]);
 await nav(p,'dashboard');
 assert.deepEqual(await p.driver.executeScript('return [...document.querySelectorAll("#recentHist .hist-icon")].slice(2,4).map(e=>e.textContent)'),['+','?']);
 await nav(p,'movimentacoes');assert.deepEqual(await filterState(p),received);
 await movement(p,1);await committed(p,received.writes+1);
 const saved=await filterState(p);assert.deepEqual(saved.hist.slice(1),received.hist);
 assert.deepEqual(saved.items,[{...received.items[0],qtd:11},...received.items.slice(1)]);
 assert.equal(saved.hist[0].tipo,'entrada');assert.equal(saved.hist[0].qtd,1);
 assert.deepEqual(saved.saved.items,saved.items);assert.deepEqual(saved.saved.hist,saved.hist);assert.equal(saved.writes,received.writes+1);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 8 · Entradas: 3 · Saidas: 1 · Outros tipos: 4');
 assert.deepEqual((await historyTypeCells13(p))[0],{type:'Entrada',quantity:'+1',knownBadge:true});
});

scenario('outros tipos combina todos os filtros do historico e inclui legado sem data sem gravar',async p=>{
 const {before:initial,literal}=await legacyMovementFixture13(p);
 const fixture={...initial.saved,hist:initial.hist.map((h,i)=>i===3?{...h,cat:'Limpeza',data:'02/01/2026'}:i===4?{...h,nome:'Outro produto QA',data:'31/01/2026'}:i===5?{...h,data:'Sem data'}:i===6?{...h,data:'01/02/2026'}:h)};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);assert.equal(result,'ok');
 await nav(p,'movimentacoes');const before=await filterState(p);
 await p.select('#hTipo','outros');assert.equal((await historyTypeCells13(p)).length,5);
 assert.deepEqual((await historyTypeCells13(p)).map(c=>c.type),['Outro tipo: '+literal,...Array(4).fill('Tipo nao informado')]);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 5 · Entradas: 0 · Saidas: 0 · Outros tipos: 5');
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#qa-legacy-type").length'),0);
 await p.fill('#hSearch','PRODUTO');await p.select('#hCat','Papelaria');await period(p,'2026-01-01','2026-01-31');
 assert.deepEqual((await historyTypeCells13(p)).map(c=>c.quantity),['3','5']);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 2 · Entradas: 0 · Saidas: 0 · Outros tipos: 2');
 await p.fill('#hSearch','Outro');assert.deepEqual((await historyTypeCells13(p)).map(c=>c.quantity),['5']);
 await p.select('#hTipo','entrada');await p.waitText('#histTable','Nenhuma movimentacao encontrada.');
 await p.select('#hTipo','outros');assert.equal((await historyTypeCells13(p)).length,1);
 await period(p,'2026-02-01','2026-01-01');assert.equal(await p.text('#histSummary'),'Historico: periodo invalido.');
 await (await p.element('#hLimpar')).sendKeys(Key.ENTER);
 assert.equal(await (await p.element('#hTipo')).getAttribute('value'),'');assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 assert.equal((await historyTypeCells13(p)).length,7);assert.deepEqual(await filterState(p),before);
});
scenario('outros tipos permanece ao navegar receber snapshot e registrar entrada sem alterar legado',async p=>{
 const {before}=await legacyMovementFixture13(p);await nav(p,'movimentacoes');await p.select('#hTipo','outros');
 await nav(p,'dashboard');await nav(p,'movimentacoes');
 assert.equal(await (await p.element('#hTipo')).getAttribute('value'),'outros');assert.equal((await historyTypeCells13(p)).length,5);
 assert.deepEqual(await filterState(p),before);
 const fixture={...before.saved,hist:before.hist.map((h,i)=>i===2?{...h,tipo:'entrada'}:i===3?{...h,tipo:'   '}:h)};
 const result=await p.driver.executeAsyncScript(`const done=arguments[arguments.length-1];import('/__qa/firebase.js').then(m=>m.setDoc(null,arguments[0])).then(()=>done('ok'),e=>done(String(e)));`,fixture);assert.equal(result,'ok');
 const received=await filterState(p);
 assert.equal(await (await p.element('#hTipo')).getAttribute('value'),'outros');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 4 · Entradas: 0 · Saidas: 0 · Outros tipos: 4');
 assert.deepEqual((await historyTypeCells13(p)).map(c=>c.quantity),['4','5','6','7']);
 await movement(p,1);await committed(p,received.writes+1);
 const saved=await filterState(p);assert.deepEqual(saved.hist.slice(1),received.hist);
 assert.deepEqual(saved.items,[{...received.items[0],qtd:11},...received.items.slice(1)]);
 assert.equal(saved.hist[0].tipo,'entrada');assert.equal(saved.hist[0].qtd,1);
 assert.deepEqual(saved.saved.items,saved.items);assert.deepEqual(saved.saved.hist,saved.hist);assert.equal(saved.writes,received.writes+1);
 assert.equal(await (await p.element('#hTipo')).getAttribute('value'),'outros');
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 4 · Entradas: 0 · Saidas: 0 · Outros tipos: 4');
 await p.click('#hLimpar');assert.equal((await historyTypeCells13(p)).length,8);assert.deepEqual(await filterState(p),saved);
 await login(p);await nav(p,'movimentacoes');const empty=await filterState(p);await p.select('#hTipo','outros');
 await p.waitText('#histTable','Nenhuma movimentacao encontrada.');assert.equal(await p.text('#histSummary'),'Movimentacoes: 0 · Entradas: 0 · Saidas: 0');
 assert.deepEqual(await filterState(p),empty);
});

async function legacyQuantityFixture15(p){
 await login(p);const initial=await filterState(p),base={nome:'Produto QA',cat:'Papelaria',motivo:'Legado QA',data:'01/01/2026'};
 const hist=[
  {...base,tipo:'entrada',qtd:'3'},{...base,tipo:'saida',qtd:null},{...base,tipo:'ajuste'},
  {...base,tipo:'entrada',qtd:false},{...base,tipo:'saida',qtd:{valor:2}},
  {...base,tipo:null,qtd:-1},{...base,tipo:'entrada',qtd:2.25},{...base,tipo:'saida',qtd:0},
  {...base,tipo:'ajuste',qtd:3}
 ];
 const fixture={...initial.saved,hist};
 const result=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)));',fixture);
 assert.equal(result,'ok');return {before:await filterState(p),fixture};
}
scenario('quantidades legadas invalidas nao interrompem dashboard historico ou grafico nem sao convertidas',async p=>{
 const {before,fixture}=await legacyQuantityFixture15(p);
 assert.deepEqual(before.hist,fixture.hist);assert.deepEqual(before.saved.hist,fixture.hist);
 assert.deepEqual(await p.driver.executeScript('return [...document.querySelectorAll("#recentHist .hist-row")].map(row=>row.lastElementChild.textContent)'),[...Array(6).fill('Quantidade invalida'),'+2.3']);
 await kpis(p,['3','1','1','1']);
 assert.equal(await p.driver.executeScript('return document.getElementById("catChartWrap").hidden'),false);
 await nav(p,'movimentacoes');
 assert.deepEqual((await historyTypeCells13(p)).map(c=>c.quantity),[...Array(6).fill('Quantidade invalida'),'+2.3','-0','3']);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 9 · Entradas: 3 · Saidas: 3 · Outros tipos: 3');
 assert.deepEqual(await filterState(p),before);
 await nav(p,'estoque');assert.deepEqual(await filterState(p),before);
 await nav(p,'dashboard');assert.equal(await p.driver.executeScript('return document.querySelectorAll("#recentHist .hist-row").length'),7);
 assert.deepEqual(await filterState(p),before);
});
scenario('quantidades invalidas continuam filtraveis e snapshot e nova movimentacao preservam registros legados',async p=>{
 const {before}=await legacyQuantityFixture15(p);await nav(p,'movimentacoes');
 await p.fill('#hSearch','produto');await p.select('#hCat','Papelaria');await p.select('#hTipo','outros');await period(p,'2026-01-01','2026-01-01');
 assert.deepEqual((await historyTypeCells13(p)).map(c=>c.quantity),['Quantidade invalida','Quantidade invalida','3']);
 await period(p,'2026-02-01','2026-01-01');assert.equal(await p.text('#histSummary'),'Historico: periodo invalido.');
 await (await p.element('#hLimpar')).sendKeys(Key.ENTER);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 assert.equal((await historyTypeCells13(p)).length,9);assert.deepEqual(await filterState(p),before);
 const fixture={...before.saved,hist:before.hist.map((h,i)=>i===0?{...h,qtd:4}:h)};
 const result=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)));',fixture);
 assert.equal(result,'ok');const received=await filterState(p);
 assert.deepEqual((await historyTypeCells13(p)).slice(0,2).map(c=>c.quantity),['+4','Quantidade invalida']);
 await movement(p,1);await committed(p,received.writes+1);
 const saved=await filterState(p);
 assert.deepEqual(saved.hist.slice(1),received.hist);
 assert.deepEqual(saved.items,[{...received.items[0],qtd:11},...received.items.slice(1)]);
 assert.equal(saved.hist[0].qtd,1);assert.equal(saved.hist[0].tipo,'entrada');
 assert.deepEqual(saved.saved.hist,saved.hist);assert.deepEqual(saved.saved.items,saved.items);assert.equal(saved.writes,received.writes+1);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 10 · Entradas: 4 · Saidas: 3 · Outros tipos: 3');
 await nav(p,'dashboard');assert.equal(await p.driver.executeScript('return document.querySelector("#recentHist .hist-row").lastElementChild.textContent'),'+1');
 assert.deepEqual(await filterState(p),saved);
});


scenario('historico busca produto ou motivo sem acentos combina filtros e mostra texto literal sem gravar',async p=>{
 await login(p);const initial=await filterState(p);
 const literal='Reunião <span id="qa-history-reason">QA & "literal"</span>';
 const hist=[
  {nome:'Caneta QA',motivo:'Reposição urgente',cat:'Papelaria',tipo:'entrada',qtd:1,data:'01/01/2026'},
  {nome:'Folha QA',motivo:literal,cat:'Papelaria',tipo:'saida',qtd:2,data:'02/01/2026'},
  {nome:'Reposição QA',motivo:'Rotina QA',cat:'Producao',tipo:'saida',qtd:3,data:'Sem data'},
  {nome:'Outro QA',motivo:'Reposição extra',cat:'Limpeza',tipo:'entrada',qtd:4,data:'31/01/2026'},
  {nome:'Sem motivo QA',cat:'Papelaria',tipo:'entrada',qtd:5,data:'01/01/2026'}
 ];
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,hist}),'ok');
 const before=await filterState(p);await nav(p,'estoque');await p.fill('#eSearch','Zerado');await nav(p,'movimentacoes');
 assert.equal(await (await p.element('#hSearch')).getAttribute('aria-label'),'Buscar produto ou motivo no historico');
 await p.fill('#hSearch','  REPOSICAO  ');assert.deepEqual(await historyDates(p),['01/01/2026','Sem data','31/01/2026']);
 await p.select('#hTipo','entrada');await p.select('#hCat','Papelaria');await period(p,'2026-01-01','2026-01-01');
 assert.deepEqual(await historyDates(p),['01/01/2026']);assert.equal(await p.text('#histSummary'),'Movimentacoes: 1 · Entradas: 1 · Saidas: 0');
 await p.click('#hLimpar');await p.fill('#hSearch','REUNIA\u0303O');assert.deepEqual(await historyDates(p),['02/01/2026']);
 await p.waitText('#histTable',literal);assert.equal(await p.driver.executeScript('return document.getElementById("qa-history-reason")'),null);
 await p.fill('#hSearch','Folha');assert.deepEqual(await historyDates(p),['02/01/2026']);
 await p.fill('#hSearch','inexistente');assert.deepEqual(await historyDates(p),[]);
 await p.fill('#hSearch','   ');assert.equal((await historyDates(p)).length,5);
 await nav(p,'estoque');assert.equal(await (await p.element('#eSearch')).getAttribute('value'),'Zerado');
 assert.deepEqual(await filterState(p),before);
});
scenario('busca por motivo acompanha nova movimentacao snapshot e navegacao mantendo periodo e dados',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'movimentacoes');await p.fill('#hSearch','movimento');
 const before=await filterState(p);assert.deepEqual(await historyDates(p),[]);
 await movement(p,1);await committed(p,before.writes+1);const saved=await filterState(p);
 assert.equal((await historyDates(p)).length,1);assert.equal(saved.hist[0].motivo,'Movimento QA');
 assert.deepEqual(saved.hist.slice(1),before.hist);assert.deepEqual(saved.items,[{...before.items[0],qtd:11},...before.items.slice(1)]);
 assert.deepEqual(saved.saved.hist,saved.hist);assert.equal(saved.writes,before.writes+1);
 await nav(p,'dashboard');await nav(p,'movimentacoes');assert.equal(await (await p.element('#hSearch')).getAttribute('value'),'movimento');
 const extra={nome:'Item externo QA',cat:'Papelaria',tipo:'ajuste',qtd:2,motivo:'Movimento externo QA',data:'Sem data'};
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...saved.saved,hist:[extra,...saved.hist]}),'ok');
 const received=await filterState(p);assert.equal((await historyDates(p)).length,2);
 await p.select('#hTipo','outros');assert.deepEqual(await historyDates(p),['Sem data']);
 await period(p,'2026-01-01','2026-01-31');assert.deepEqual(await historyDates(p),[]);
 await period(p,'2026-02-01','2026-01-01');assert.equal(await p.text('#histSummary'),'Historico: periodo invalido.');
 await (await p.element('#hLimpar')).sendKeys(Key.ENTER);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');assert.equal((await historyDates(p)).length,8);
 assert.deepEqual(await filterState(p),received);
});


scenario('ordena historico por data com empates estaveis e datas invalidas no fim sem gravar',async p=>{
 await login(p);const initial=await filterState(p);
 const hist=[
  {nome:'Sem data QA',data:'Sem data',tipo:'entrada'},
  {nome:'Janeiro A QA',data:'02/01/2026',tipo:'entrada'},
  {nome:'Fevereiro QA',data:'01/02/2026',tipo:'saida'},
  {nome:'Impossivel QA',data:'31/02/2026',tipo:'entrada'},
  {nome:'Janeiro B QA',data:'02/01/2026',tipo:'entrada'}
 ].map(item=>({motivo:'Inventário QA',cat:'Papelaria',qtd:1,...item}));
 const prepared=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,hist});
 assert.equal(prepared,'ok');const before=await filterState(p);
 await nav(p,'movimentacoes');
 const names=()=>p.driver.executeScript('return [...document.querySelectorAll("#histTable tbody tr")].map(r=>r.cells[1].textContent)');
 assert.deepEqual(await names(),hist.map(row=>row.nome));
 await p.select('#hOrdem','asc');
 assert.deepEqual(await names(),['Janeiro A QA','Janeiro B QA','Fevereiro QA','Sem data QA','Impossivel QA']);
 await p.select('#hOrdem','desc');
 assert.deepEqual(await names(),['Fevereiro QA','Janeiro A QA','Janeiro B QA','Sem data QA','Impossivel QA']);
 await p.fill('#hSearch','inventario');await p.select('#hTipo','entrada');
 assert.deepEqual(await names(),['Janeiro A QA','Janeiro B QA','Sem data QA','Impossivel QA']);
 await period(p,'2026-01-01','2026-02-28');
 assert.deepEqual(await names(),['Janeiro A QA','Janeiro B QA']);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 2 · Entradas: 2 · Saidas: 0');
 await p.click('#hLimpar');
 assert.equal(await (await p.element('#hOrdem')).getAttribute('value'),'');
 assert.deepEqual(await names(),hist.map(row=>row.nome));
 assert.deepEqual(await filterState(p),before);
});


scenario('filtra validade da data no historico sem alterar movimentacoes legadas',async p=>{
 await login(p);
 const initial=await filterState(p);
 const hist=[
  {nome:'Válida QA',data:'29/02/2024',tipo:'entrada'},
  {nome:'Impossível QA',data:'29/02/2026',tipo:'saida'},
  {nome:'Ausente QA',tipo:'entrada'},
  {nome:'Formato legado QA',data:['01/01/2026'],tipo:'entrada'}
 ].map(row=>({motivo:'Inventário QA',cat:'Papelaria',qtd:1,...row}));
 const prepared=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,hist});
 assert.equal(prepared,'ok');
 const before=await filterState(p);
 await nav(p,'movimentacoes');
 const names=()=>p.driver.executeScript('return [...document.querySelectorAll("#histTable tbody tr")].map(row=>row.cells[1].textContent)');
 assert.deepEqual(await names(),hist.map(row=>row.nome));
 await p.select('#hDataStatus','invalid');
 assert.deepEqual(await names(),['Impossível QA','Ausente QA','Formato legado QA']);
 assert.equal(await p.text('#histSummary'),'Movimentacoes: 3 · Entradas: 2 · Saidas: 1');
 await p.select('#hTipo','entrada');
 assert.deepEqual(await names(),['Ausente QA','Formato legado QA']);
 await period(p,'2024-01-01','2026-12-31');
 assert.deepEqual(await names(),[]);
 await p.select('#hDataStatus','valid');
 assert.deepEqual(await names(),['Válida QA']);
 await (await p.element('#hLimpar')).sendKeys(Key.ENTER);
 assert.equal(await (await p.element('#hDataStatus')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 assert.deepEqual(await names(),hist.map(row=>row.nome));
 assert.deepEqual(await filterState(p),before);
});


scenario('exporta historico visivel em JSON na ordem da consulta sem gravar',async p=>{
 await login(p);
 const initial=await filterState(p);
 const hist=[
  {data:'01/01/2026',nome:'Primeiro QA',cat:'Papelaria',tipo:'entrada',qtd:1,motivo:'Inventário QA',interno:'fora da tabela'},
  {data:'02/02/2026',nome:'Segundo QA',cat:'Papelaria',tipo:'entrada',qtd:2,motivo:'Inventário QA'},
  {data:'03/03/2026',nome:'Terceiro QA',cat:'Papelaria',tipo:'saida',qtd:3,motivo:'Teste QA'}
 ];
 const prepared=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,hist});
 assert.equal(prepared,'ok');const before=await filterState(p);
 await nav(p,'movimentacoes');await p.select('#hTipo','entrada');await p.select('#hOrdem','desc');
 await p.driver.executeScript(`window.__qaHistoryFiles=[];
  const create=URL.createObjectURL;
  URL.createObjectURL=function(blob){window.__qaHistoryBlob=blob;return create.call(URL,blob);};
  HTMLAnchorElement.prototype.click=function(){window.__qaHistoryFiles.push({name:this.download,blob:window.__qaHistoryBlob});};`);
 await p.click('#hBaixar');await p.waitText('#histExportStatus','Download do histórico visível solicitado.');
 const file=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1],first=window.__qaHistoryFiles[0];first.blob.text().then(raw=>done({name:first.name,type:first.blob.type,rows:JSON.parse(raw)}),e=>done(String(e)))');
 const {interno,...visible}=hist[0];
 assert.deepEqual(file,{name:'historico-movimentacoes.json',type:'application/json;charset=utf-8',rows:[hist[1],visible]});
 await p.fill('#hSearch','inexistente');
 assert.equal(await (await p.element('#hBaixar')).isEnabled(),false);
 await p.fill('#hSearch','');await period(p,'2026-02-01','2026-01-01');
 assert.equal(await (await p.element('#hBaixar')).isEnabled(),false);
 assert.equal(await p.driver.executeScript('return window.__qaHistoryFiles.length'),1);
 assert.deepEqual(await filterState(p),before);
});


scenario('produtos permite ordenar por quantidade com filtros sem alterar o estoque',async p=>{
 await login(p);await nav(p,'estoque');const before=await filterState(p);
 const names=()=>productNames(p,'#estoqueTable');
 assert.deepEqual(await names(),['Produto QA','Critico QA','Zerado QA']);
 await p.select('#eOrdem','asc');
 assert.deepEqual(await names(),['Zerado QA','Critico QA','Produto QA']);
 const indices=await p.driver.executeScript(`return [...document.querySelectorAll('#estoqueTable button[title="Editar estoque minimo"]')].map(button=>button.getAttribute('onclick'))`);
 assert.deepEqual(indices,['window.editMinimum(2)','window.editMinimum(1)','window.editMinimum(0)']);
 await p.select('#eStatus','repor');assert.deepEqual(await names(),['Critico QA']);
 await p.select('#eStatus','');await p.select('#eOrdem','desc');
 assert.deepEqual(await names(),['Produto QA','Critico QA','Zerado QA']);
 await nav(p,'dashboard');await nav(p,'estoque');
 assert.equal(await (await p.element('#eOrdem')).getAttribute('value'),'desc');
 await p.select('#eOrdem','');assert.deepEqual(await names(),['Produto QA','Critico QA','Zerado QA']);
 assert.deepEqual(await filterState(p),before);
});


scenario('limpa filtros de produtos pelo teclado e mantém a ordenacao sem gravar',async p=>{
 await login(p);await nav(p,'estoque');const before=await filterState(p);
 const clear=await p.element('#eLimpar');
 await p.waitText('#estoqueResumo','Produtos: 3 de 3');
 assert.equal(await clear.isEnabled(),false);
 await p.select('#eOrdem','asc');
 await p.select('#eCat','Papelaria');
 await p.select('#eStatus','repor');
 await p.fill('#eSearch','inexistente QA');
 await p.waitText('#estoqueResumo','Produtos: 0 de 3');
 assert.deepEqual(await productNames(p,'#estoqueTable'),[]);
 assert.equal(await clear.isEnabled(),true);
 await clear.sendKeys(Key.ENTER);
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'eSearch');
 for(const id of ['eSearch','eCat','eStatus']){
  assert.equal(await (await p.element('#'+id)).getAttribute('value'),'');
 }
 assert.equal(await (await p.element('#eOrdem')).getAttribute('value'),'asc');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Zerado QA','Critico QA','Produto QA']);
 await p.waitText('#estoqueResumo','Produtos: 3 de 3');
 assert.equal(await clear.isEnabled(),false);
 assert.deepEqual(await filterState(p),before);
});


scenario('sincronizacao que remove a categoria ativa atualiza tabela resumo e botao de limpeza',async p=>{
 await login(p);await nav(p,'estoque');
 const before=await filterState(p);
 await p.select('#eCat','Papelaria');
 const selected=before.items.filter(i=>i.cat==='Papelaria').map(i=>i.nome);
 assert.ok(selected.length>0&&selected.length<before.items.length);
 assert.deepEqual(await productNames(p,'#estoqueTable'),selected);
 const items=before.items.map(i=>i.cat==='Papelaria'?{...i,cat:'Categoria nova QA'}:i);
 const extraCats=before.saved.extraCats.filter(cat=>cat!=='Papelaria');
 const prepared=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...before.saved,items,extraCats});
 assert.equal(prepared,'ok');
 assert.equal(await (await p.element('#eCat')).getAttribute('value'),'');
 assert.deepEqual(await productNames(p,'#estoqueTable'),items.map(i=>i.nome));
 await p.waitText('#estoqueResumo','Produtos: '+items.length+' de '+items.length);
 assert.equal(await (await p.element('#eLimpar')).isEnabled(),false);
 assert.equal(await (await filterState(p)).writes,before.writes+1);
 assert.deepEqual((await filterState(p)).saved.items,items);
});

scenario('ordena produtos pela falta para o minimo sem alterar saldos',async p=>{
 await login(p);const initial=await filterState(p);
 const items=[
 {nome:'Sobra QA',cat:'Papelaria',qtd:12,min:2},
 {nome:'Falta pequena QA',cat:'Papelaria',qtd:1,min:3},
 {nome:'Falta maior QA',cat:'Papelaria',qtd:2,min:10},
 {nome:'Empate QA',cat:'Papelaria',qtd:0,min:2}];
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
 const before=await filterState(p);await nav(p,'estoque');
 await p.select('#eOrdem','falta');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Falta maior QA','Falta pequena QA','Empate QA','Sobra QA']);
 await p.select('#eStatus','repor');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Falta maior QA','Falta pequena QA']);
 await p.click('#eLimpar');
 assert.equal(await (await p.element('#eOrdem')).getAttribute('value'),'falta');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Falta maior QA','Falta pequena QA','Empate QA','Sobra QA']);
 assert.deepEqual(await filterState(p),before);
});

scenario('produto exato do historico distingue nomes parecidos e combina filtros sem gravar',async p=>{
 await login(p);const initial=await filterState(p);
 const hist=[
  {data:'01/01/2026',nome:'Caneta QA',cat:'Papelaria',tipo:'entrada',qtd:2,motivo:'Reposição QA'},
  {data:'02/01/2026',nome:'Caneta QA extra',cat:'Papelaria',tipo:'entrada',qtd:3,motivo:'Reposição QA'},
  {data:'03/01/2026',nome:'Caneta QA',cat:'Papelaria',tipo:'saida',qtd:1,motivo:'Consumo QA'},
  {data:'04/01/2026',nome:'Caneta QA',cat:'Limpeza',tipo:'entrada',qtd:1,motivo:'Reposição QA'}
 ];
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,hist}),'ok');
 const before=await filterState(p);await nav(p,'movimentacoes');
 const names=()=>p.driver.executeScript('return [...document.querySelectorAll("#histTable tbody tr")].map(row=>row.cells[1].textContent)');
 await p.select('#hProduto','Caneta QA');assert.deepEqual(await names(),['Caneta QA','Caneta QA','Caneta QA']);
 await p.waitText('#histSummary','Movimentacoes: 3 · Entradas: 2 · Saidas: 1');
 await p.select('#hCat','Papelaria');await p.select('#hTipo','entrada');await p.fill('#hSearch','reposicao');
 await period(p,'2026-01-01','2026-01-02');await p.select('#hOrdem','desc');
 assert.deepEqual(await historyDates(p),['01/01/2026']);assert.deepEqual(await names(),['Caneta QA']);
 await nav(p,'dashboard');await nav(p,'movimentacoes');
 assert.equal(await (await p.element('#hProduto')).getAttribute('value'),'Caneta QA');
 await p.select('#hDataStatus','invalid');assert.deepEqual(await names(),[]);
 assert.equal(await (await p.element('#hBaixar')).isEnabled(),false);
 await (await p.element('#hLimpar')).sendKeys(Key.ENTER);
 assert.equal(await (await p.element('#hProduto')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'hSearch');
 assert.deepEqual(await names(),hist.map(row=>row.nome));assert.deepEqual(await filterState(p),before);
});

scenario('produto historico removido preserva nome literal e selecao ate desaparecer do historico',async p=>{
 await login(p);const initial=await filterState(p),name='Removido <img src=x> "QA" &amp;';
 const hist=[
  {data:'01/01/2026',nome:name,cat:'Arquivo QA',tipo:'entrada',qtd:1,motivo:'Arquivo QA'},
  {data:'02/01/2026',nome:'Outro QA',cat:'Arquivo QA',tipo:'entrada',qtd:2,motivo:'Arquivo QA'}
 ];
 const snapshot=next=>p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',next);
 assert.equal(await snapshot({...initial.saved,hist}),'ok');await nav(p,'movimentacoes');
 const before=await filterState(p);
 assert.ok(!before.items.some(item=>item.nome===name));
 await p.select('#hProduto',name);
 assert.equal(await p.driver.executeScript('return document.querySelector("#hProduto option:checked").textContent'),name);
 assert.equal(await p.driver.executeScript('return document.querySelector("#histTable tbody tr").cells[1].textContent'),name);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("#histTable img,#hProduto img").length'),0);
 assert.deepEqual(await filterState(p),before);
 assert.equal(await snapshot({...before.saved,items:before.items.slice(1)}),'ok');
 assert.equal(await (await p.element('#hProduto')).getAttribute('value'),name);
 await p.select('#hCat','Arquivo QA');await p.select('#hTipo','entrada');await p.fill('#hSearch','Arquivo QA');
 const changed=await filterState(p);
 assert.equal(await snapshot({...changed.saved,hist:[hist[1]]}),'ok');
 assert.equal(await (await p.element('#hProduto')).getAttribute('value'),'');
 assert.equal(await (await p.element('#hCat')).getAttribute('value'),'Arquivo QA');
 assert.equal(await (await p.element('#hTipo')).getAttribute('value'),'entrada');
 assert.equal(await (await p.element('#hSearch')).getAttribute('value'),'Arquivo QA');
 assert.equal(await p.driver.executeScript('return document.querySelector("#histTable tbody tr").cells[1].textContent'),'Outro QA');
 const after=await filterState(p);assert.equal(after.writes,before.writes+2);assert.deepEqual(after.saved.hist,[hist[1]]);
 assert.deepEqual(after.items,before.items.slice(1));
});

scenario('minimo rejeita hexadecimal binario e octal sem gravar e recupera com decimal',async p=>{
 await login(p,'/?qaHistory=dates');await nav(p,'estoque');
 await p.fill('#eSearch','Produto QA');await p.select('#eCat','Papelaria');await p.select('#eStatus','ok');
 const before=await filterState(p),button='#estoqueTable button[onclick="window.editMinimum(0)"]';
 for(const invalid of ['0x10','0X10','0b11','0B11','0o10','0O10']){
  await minimumPrompt(p,button,invalid);await p.alert(/estoque minimo valido/);
  assert.deepEqual(await filterState(p),before);
  assert.deepEqual(await productNames(p,'#estoqueTable'),['Produto QA']);
  assert.equal(await (await p.element(button)).isEnabled(),true);
  assert.equal(await (await p.element('#eSearch')).getAttribute('value'),'Produto QA');
  assert.equal(await (await p.element('#eCat')).getAttribute('value'),'Papelaria');
  assert.equal(await (await p.element('#eStatus')).getAttribute('value'),'ok');
 }
 await minimumPrompt(p,button,' +1.25e1 ');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1&&window.items[0].min===12.5'),10000);
 await expectMinimumState(p,before,0,12.5,1);
 await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 assert.equal(await (await p.element('#eStatus')).getAttribute('value'),'ok');
 await p.select('#eStatus','repor');assert.deepEqual(await productNames(p,'#estoqueTable'),['Produto QA']);
});

scenario('impressao bloqueada informa como recuperar sem excecao ou gravacao',async p=>{
 await login(p);await nav(p,'pedido');const before=await filterState(p);
 await p.driver.executeScript(`
  window.__qaPrintErrors=[];
  window.addEventListener('error',e=>window.__qaPrintErrors.push(e.message));
  window.__qaOriginalOpen=window.open;
  window.open=()=>null;
 `);
 await p.click('button[onclick="window.printPedido()"]');
 await p.alert(/Permita pop-ups/);
 assert.deepEqual(await p.driver.executeScript('return window.__qaPrintErrors'),[]);
 assert.deepEqual(await filterState(p),before);
 const recovered=await p.driver.executeScript(`
  let html='',closed=false;
  try{
   window.open=()=>({document:{write(value){html+=value;},close(){closed=true;}}});
   window.printPedido();
   const doc=new DOMParser().parseFromString(html,'text/html');
   return {closed,title:doc.title,names:[...doc.querySelectorAll('tbody tr')].map(row=>row.cells[0].textContent)};
  }finally{window.open=window.__qaOriginalOpen;}
 `);
 assert.equal(recovered.closed,true);
 assert.equal(recovered.title,'Pedido de Compra');
 assert.deepEqual(recovered.names,before.items.filter(i=>i.qtd<=0||i.qtd<=i.min).sort((a,b)=>a.qtd-b.qtd).map(i=>i.nome));
 assert.deepEqual(await p.driver.executeScript('return window.__qaPrintErrors'),[]);
 assert.deepEqual(await filterState(p),before);
});

scenario('movimentacao sem efeito no saldo arredondado recusa sem historico e recupera',async p=>{
 await login(p);const before=await filterState(p);
 await p.click('button[onclick="openMov()"]');await p.select('#mItem','Produto QA');
 for(const type of ['entrada','saida']){
  await p.click(type==='entrada'?'#btnEntrada':'#btnSaida');
  for(const value of ['0.001','0.0000000001']){
   await p.fill('#mQtd',value);await p.click('button[onclick="confirmarMov()"]');
   await p.alert(/nao altera o saldo/);
   assert.deepEqual(await filterState(p),before);
   assert.equal(await (await p.element('button[onclick="confirmarMov()"]')).isEnabled(),true);
  }
 }
 await p.click('#btnEntrada');await p.fill('#mQtd','1');await p.fill('#mMotivo','Recuperacao QA');
 await p.click('button[onclick="confirmarMov()"]');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===1'),10000);
 const after=await filterState(p);
 assert.deepEqual(after.items,before.items.map(i=>i.nome==='Produto QA'?{...i,qtd:i.qtd+1}:i));
 assert.equal(after.hist.length,before.hist.length+1);
 assert.equal(after.hist[0].qtd,1);assert.equal(after.hist[0].tipo,'entrada');
 assert.equal(after.hist[0].motivo,'Recuperacao QA');
 assert.deepEqual(after.hist.slice(1),before.hist);
});

scenario('ordena produtos por nome natural preserva filtros dados e identidade das acoes',async p=>{
 await login(p);const initial=await filterState(p);
 const items=[{nome:'Item 10 QA',cat:'Papelaria',qtd:5,min:1},{nome:'Item 2 QA',cat:'Papelaria',qtd:0,min:1},{nome:'Zebra QA',cat:'Limpeza',qtd:5,min:1}];
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
 const before=await filterState(p);await nav(p,'estoque');
 await p.select('#eOrdem','nome');assert.deepEqual(await productNames(p,'#estoqueTable'),['Item 2 QA','Item 10 QA','Zebra QA']);
 assert.equal(await p.driver.executeScript('return document.querySelector("#estoqueTable tbody tr button").getAttribute("onclick")'),'window.editMinimum(1)');
 await p.select('#eOrdem','nome-desc');assert.deepEqual(await productNames(p,'#estoqueTable'),['Zebra QA','Item 10 QA','Item 2 QA']);
 await p.select('#eCat','Papelaria');await p.fill('#eSearch','Item');await p.select('#eStatus','zerado');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Item 2 QA']);
 await p.click('#eLimpar');assert.equal(await (await p.element('#eOrdem')).getAttribute('value'),'nome-desc');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Zebra QA','Item 10 QA','Item 2 QA']);
 await nav(p,'dashboard');await nav(p,'estoque');assert.equal(await (await p.element('#eOrdem')).getAttribute('value'),'nome-desc');
 assert.deepEqual(await filterState(p),before);
});

scenario('filtrar minimo zero ou positivo combina consulta sem gravar e acompanha edicao confirmada',async p=>{
 await login(p,'/?qaHistory=dates');const initial=await filterState(p);
 const items=[
  {nome:'Sem minimo 10 QA',cat:'Papelaria',qtd:5,min:0},
  {nome:'Sem minimo 2 QA',cat:'Producao',qtd:0,min:0},
  {nome:'Com minimo A QA',cat:'Papelaria',qtd:1,min:2.5},
  {nome:'Com minimo B QA',cat:'Limpeza',qtd:8,min:2.5}
 ];
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
 const before=await filterState(p);await nav(p,'estoque');
 await p.select('#eOrdem','nome');await p.select('#eMinimo','zero');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Sem minimo 2 QA','Sem minimo 10 QA']);
 await p.waitText('#estoqueResumo','Produtos: 2 de 4');
 assert.equal(await p.driver.executeScript('return document.querySelector("#estoqueTable tbody tr button").getAttribute("onclick")'),'window.editMinimum(1)');
 await p.fill('#eSearch','SEM MINIMO');await p.select('#eCat','Producao');await p.select('#eStatus','zerado');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Sem minimo 2 QA']);
 await p.select('#eStatus','ok');await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 await p.waitText('#estoqueResumo','Produtos: 0 de 4');
 await (await p.element('#eLimpar')).sendKeys(Key.ENTER);
 assert.equal(await (await p.element('#eMinimo')).getAttribute('value'),'');
 assert.equal(await (await p.element('#eOrdem')).getAttribute('value'),'nome');
 assert.equal(await p.driver.executeScript('return document.activeElement.id'),'eSearch');
 assert.equal(await (await p.element('#eLimpar')).isEnabled(),false);
 assert.equal((await productNames(p,'#estoqueTable')).length,4);
 await p.select('#eMinimo','positivo');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Com minimo A QA','Com minimo B QA']);
 await nav(p,'dashboard');await nav(p,'estoque');
 assert.equal(await (await p.element('#eMinimo')).getAttribute('value'),'positivo');
 await p.select('#eStatus','repor');await p.select('#eCat','Papelaria');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Com minimo A QA']);
 assert.deepEqual(await filterState(p),before);
 await minimumPrompt(p,'#estoqueTable button[onclick="window.editMinimum(2)"]','0');
 await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===2&&window.items[2].min===0'),10000);
 const after=await expectMinimumState(p,before,2,0,2);
 await p.waitText('#estoqueTable','Nenhum produto encontrado.');
 assert.equal(await (await p.element('#eMinimo')).getAttribute('value'),'positivo');
 await p.click('#eLimpar');await p.select('#eMinimo','zero');
 assert.deepEqual(await productNames(p,'#estoqueTable'),['Com minimo A QA','Sem minimo 2 QA','Sem minimo 10 QA']);
 await p.waitText('#estoqueResumo','Produtos: 3 de 4');
 assert.deepEqual(await filterState(p),after);
});


scenario('baixa produtos visiveis com filtros ordem e valores completos sem gravar',async p=>{
 await login(p);const initial=await filterState(p);
 const items=[
  {nome:'Álcool 10 QA',cat:'Limpeza',qtd:1.25,min:2.5,interno:'nao exportar'},
  {nome:'Álcool 2 QA <teste> "aspas"',cat:'Limpeza',qtd:1.12,min:2.5},
  {nome:'Álcool zerado QA',cat:'Limpeza',qtd:0,min:0},
  {nome:'Produto fora QA',cat:'Papelaria',qtd:10,min:1}
 ];
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
 const before=await filterState(p);await nav(p,'estoque');
 await p.select('#eCat','Limpeza');await p.select('#eStatus','repor');await p.select('#eMinimo','positivo');
 await p.fill('#eSearch','ALCOOL');await p.select('#eOrdem','nome');
 assert.deepEqual(await productNames(p,'#estoqueTable'),[items[1].nome,items[0].nome]);
 await p.driver.executeScript(`window.__qaStockFiles=[];
  const create=URL.createObjectURL;
  URL.createObjectURL=function(blob){window.__qaStockBlob=blob;return create.call(URL,blob);};
  HTMLAnchorElement.prototype.click=function(){window.__qaStockFiles.push({name:this.download,blob:window.__qaStockBlob});};`);
 const read=()=>p.driver.executeAsyncScript('const done=arguments[arguments.length-1],file=window.__qaStockFiles.at(-1);file.blob.text().then(raw=>done({name:file.name,type:file.blob.type,rows:JSON.parse(raw)}),e=>done(String(e)))');
 const expected=i=>({nome:i.nome,cat:i.cat,qtd:i.qtd,min:i.min,status:'repor'});
 await p.click('#eBaixar');await p.waitText('#estoqueExportStatus','Download dos produtos visíveis solicitado.');
 assert.deepEqual(await read(),{name:'produtos-visiveis.json',type:'application/json;charset=utf-8',rows:[expected(items[1]),expected(items[0])]});
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("a[download=\\"produtos-visiveis.json\\"]").length'),0);
 await p.select('#eOrdem','desc');await p.click('#eBaixar');
 assert.deepEqual((await read()).rows,[expected(items[0]),expected(items[1])]);
 await p.fill('#eSearch','inexistente QA');
 assert.equal(await (await p.element('#eBaixar')).isEnabled(),false);
 assert.equal(await p.driver.executeScript('return document.querySelector("#estoqueExportStatus").textContent'),'');
 assert.equal(await p.driver.executeScript('return window.__qaStockFiles.length'),2);
 await p.click('#eLimpar');await p.select('#eStatus','zerado');await p.click('#eBaixar');
 assert.deepEqual((await read()).rows,[{nome:items[2].nome,cat:'Limpeza',qtd:0,min:0,status:'zerado'}]);
 assert.deepEqual(await filterState(p),before);
});

scenario('falha ao baixar produtos limpa recursos e permite nova tentativa apos snapshot',async p=>{
 await login(p);await nav(p,'estoque');await p.select('#eStatus','repor');
 const before=await filterState(p);
 await p.driver.executeScript(`window.__qaStockUrls=[];window.__qaStockRevoked=[];window.__qaStockFiles=[];
  const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
  URL.createObjectURL=function(blob){const url=create.call(URL,blob);window.__qaStockUrls.push(url);window.__qaStockBlob=blob;return url;};
  URL.revokeObjectURL=function(url){window.__qaStockRevoked.push(url);return revoke.call(URL,url);};
  HTMLAnchorElement.prototype.click=function(){throw new Error('falha de download QA');};`);
 await p.click('#eBaixar');await p.waitText('#estoqueExportStatus','Não foi possível baixar os produtos visíveis. Tente novamente.');
 assert.deepEqual(await p.driver.executeScript('return window.__qaStockRevoked'),await p.driver.executeScript('return window.__qaStockUrls'));
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("a[download=\\"produtos-visiveis.json\\"]").length'),0);
 assert.equal(await (await p.element('#eBaixar')).isEnabled(),true);
 assert.deepEqual(await filterState(p),before);
 const items=before.items.map(i=>i.nome==='Critico QA'?{...i,qtd:1.75}:i);
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...before.saved,items}),'ok');
 const after=await filterState(p);
 assert.equal(await (await p.element('#eStatus')).getAttribute('value'),'repor');
 await p.driver.executeScript('HTMLAnchorElement.prototype.click=function(){window.__qaStockFiles.push({name:this.download,blob:window.__qaStockBlob});};');
 await p.click('#eBaixar');await p.waitText('#estoqueExportStatus','Download dos produtos visíveis solicitado.');
 const rows=await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];window.__qaStockFiles[0].blob.text().then(raw=>done(JSON.parse(raw)),e=>done(String(e)))');
 assert.deepEqual(rows,[{nome:'Critico QA',cat:'Papelaria',qtd:1.75,min:3,status:'repor'}]);
 assert.equal(await p.driver.executeScript('return document.querySelectorAll("a[download=\\"produtos-visiveis.json\\"]").length'),0);
 assert.deepEqual(await filterState(p),after);
});

scenario('arredondamento nao permite entrada reduzir saldo nem saida aumentar e recupera',async p=>{
 await login(p);const initial=await filterState(p);
 for(const [type,quantity] of [['entrada',1.001],['saida',1.009]]){
  const items=initial.items.map(i=>i.nome==='Produto QA'?{...i,qtd:quantity}:i);
  assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
  const before=await filterState(p);
  await p.click('button[onclick="openMov()"]');await p.select('#mItem','Produto QA');
  await p.click(type==='entrada'?'#btnEntrada':'#btnSaida');await p.fill('#mQtd','0.001');
  await p.fill('#mMotivo','Sentido QA');await p.click('button[onclick="confirmarMov()"]');
  await p.alert(/arredondamento inverteria o sentido/);
  assert.deepEqual(await filterState(p),before);
  assert.equal(await (await p.element('#mQtd')).getAttribute('value'),'0.001');
  assert.equal(await (await p.element('button[onclick="confirmarMov()"]')).isEnabled(),true);
  await p.fill('#mQtd','1');await p.click('button[onclick="confirmarMov()"]');
  await p.driver.wait(()=>p.driver.executeScript('return window.__qaWrites.length===arguments[0]',before.writes+1),10000);
  const after=await filterState(p),expected=+(quantity+(type==='entrada'?1:-1)).toFixed(2);
  assert.deepEqual(after.items,before.items.map(i=>i.nome==='Produto QA'?{...i,qtd:expected}:i));
  assert.deepEqual(after.hist,[{tipo:type,nome:'Produto QA',cat:items.find(i=>i.nome==='Produto QA').cat,qtd:1,motivo:'Sentido QA',data:after.hist[0].data},...before.hist]);
  assert.equal(type==='entrada'?expected>quantity:expected<quantity,true);
 }
});


scenario('saldo do produto selecionado reaparece ao reabrir movimentacao e acompanha snapshot sem gravar',async p=>{
 await login(p);
 await p.click('button[onclick="openMov()"]');await p.select('#mItem','Produto QA');
 await p.waitText('#saldoInfo','Saldo atual: 10 unidades');
 await p.click('button[onclick="closeModal()"]');const initial=await filterState(p);
 await p.click('button[onclick="openMov()"]');
 assert.equal(await (await p.element('#mItem')).getAttribute('value'),'Produto QA');
 await p.waitText('#saldoInfo','Saldo atual: 10 unidades');
 await p.fill('#mQtd','2');await p.fill('#mMotivo','Saldo atualizado QA');await p.click('#btnSaida');
 const items=initial.items.map(i=>i.nome==='Produto QA'?{...i,qtd:12.5}:i);
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
 const received=await filterState(p);
 await p.waitText('#saldoInfo','Saldo atual: 12.5 unidades');
 assert.equal(await (await p.element('#mItem')).getAttribute('value'),'Produto QA');
 assert.equal(await (await p.element('#mQtd')).getAttribute('value'),'2');
 assert.equal(await (await p.element('#mMotivo')).getAttribute('value'),'Saldo atualizado QA');
 assert.match(await (await p.element('#btnSaida')).getAttribute('class'),/on-saida/);
 assert.deepEqual(await filterState(p),received);
 assert.equal(received.writes,initial.writes+1,'apenas a fixture recebida grava');
 await p.click('button[onclick="confirmarMov()"]');
 await p.driver.wait(()=>p.driver.executeScript('return window.items.find(i=>i.nome==="Produto QA").qtd===10.5&&document.getElementById("modalOverlay").style.display==="none"'),10000);
 const after=await filterState(p);
 assert.deepEqual(after.items,received.items.map(i=>i.nome==='Produto QA'?{...i,qtd:10.5}:i));
 assert.deepEqual(after.hist,[{tipo:'saida',nome:'Produto QA',cat:items.find(i=>i.nome==='Produto QA').cat,qtd:2,motivo:'Saldo atualizado QA',data:after.hist[0].data},...received.hist]);
 assert.equal(after.writes,received.writes+1);
});

scenario('produto removido por snapshot limpa saldo antigo e permite escolher outro sem perder rascunho',async p=>{
 await login(p);await p.click('button[onclick="openMov()"]');await p.select('#mItem','Produto QA');
 await p.waitText('#saldoInfo','Saldo atual: 10 unidades');await p.fill('#mQtd','0.5');await p.fill('#mMotivo','Preservar rascunho QA');
 const initial=await filterState(p),items=initial.items.filter(i=>i.nome!=='Produto QA');
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
 const received=await filterState(p);
 assert.equal(await (await p.element('#mItem')).getAttribute('value'),'');
 assert.equal(await p.driver.executeScript('return document.getElementById("saldoInfo").textContent'),'');
 assert.equal(await (await p.element('#mQtd')).getAttribute('value'),'0.5');
 assert.equal(await (await p.element('#mMotivo')).getAttribute('value'),'Preservar rascunho QA');
 await p.click('button[onclick="confirmarMov()"]');await p.alert(/Selecione um produto/);
 assert.deepEqual(await filterState(p),received);
 await p.select('#mItem','Critico QA');await p.waitText('#saldoInfo','Saldo atual: 1 unidades');
 await p.click('button[onclick="closeModal()"]');
 assert.deepEqual(await filterState(p),received);
 assert.equal(received.writes,initial.writes+1,'nenhuma gravacao de consulta alem da fixture');
});

scenario('saldo do modal preserva fracao menor que um decimo e reabre apos saida',async p=>{
 await login(p);const initial=await filterState(p);
 const items=initial.items.map(i=>i.nome==='Produto QA'?{...i,qtd:0.04}:i);
 assert.equal(await p.driver.executeAsyncScript('const done=arguments[arguments.length-1];import("/__qa/firebase.js").then(m=>m.setDoc(null,arguments[0])).then(()=>done("ok"),e=>done(String(e)))',{...initial.saved,items}),'ok');
 const before=await filterState(p);
 await p.click('button[onclick="openMov()"]');await p.select('#mItem','Produto QA');
 await p.waitText('#saldoInfo','Saldo atual: 0.04 unidades');
 assert.deepEqual(await filterState(p),before);
 await p.click('#btnSaida');await p.fill('#mQtd','0.03');await p.fill('#mMotivo','Fracao QA');
 await p.click('button[onclick="confirmarMov()"]');
 await p.driver.wait(()=>p.driver.executeScript('return window.items.find(i=>i.nome==="Produto QA").qtd===0.01&&document.getElementById("modalOverlay").style.display==="none"'),10000);
 const after=await filterState(p);
 assert.deepEqual(after.items,before.items.map(i=>i.nome==='Produto QA'?{...i,qtd:0.01}:i));
 assert.equal(after.writes,before.writes+1);
 assert.deepEqual(after.hist,[{tipo:'saida',nome:'Produto QA',cat:items.find(i=>i.nome==='Produto QA').cat,qtd:0.03,motivo:'Fracao QA',data:after.hist[0].data},...before.hist]);
 await p.click('button[onclick="openMov()"]');await p.waitText('#saldoInfo','Saldo atual: 0.01 unidades');
 await p.click('button[onclick="closeModal()"]');assert.deepEqual(await filterState(p),after);
});
