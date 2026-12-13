'use strict';
const $=x=>document.getElementById(x), sb=window.supabase?.createClient('https://xnqhbicvmjzqxzqnatqp.supabase.co','sb_publishable_mVvI7bFqNltSEXdX_qjPGw_zyK8v6Q4',{auth:{storageKey:'bolso-auth-v1'}}), today=()=>{let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}, uid=()=>crypto.randomUUID(), esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])), money=x=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format((x||0)/100), cents=x=>Math.round(Number(x)*100), sum=(a,f)=>a.reduce((s,x)=>s+f(x),0), shift=(m,n)=>{let [y,k]=m.split('-').map(Number),d=new Date(y,k-1+n,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')}, dateOf=(m,d)=>{let [y,k]=m.split('-').map(Number);return m+'-'+String(Math.min(+d,new Date(y,k,0).getDate())).padStart(2,'0')}, initial=()=>({version:1,banks:[{id:'nubank',name:'Nubank'},{id:'c6',name:'C6 Bank'}],accounts:[],cards:[],tx:[],boxes:[],goals:[],budget:[],rec:[],categories:['Alimentação','Mercado','Transporte','Roupas','Moradia','Saúde','Lazer','Assinaturas','Educação','Beleza e cuidados','Viagens','Presentes','Outros']});
let state=initial(),user=null,revision=null,tab='home',month=today().slice(0,7),busy=false,filter='',filterBank='',search='',searchAll=false;
const status=(s)=>$('status').textContent=s;
const get=(k,id)=>state[k].find(x=>x.id===id),name=(k,id)=>get(k,id)?.name||'Não cadastrado',full=(k,id)=>{let a=get(k,id);return a?name('banks',a.bank)+' · '+a.name:'Não cadastrado'}, valid=(s)=>s?.version===1&&Object.keys(initial()).every(k=>k==='version'||Array.isArray(s[k]))&&['banks','accounts','cards','tx','boxes','goals','budget','rec'].every(k=>s[k].every(o=>o&&typeof o.id==='string'&&/^[a-zA-Z0-9_-]+$/.test(o.id)))&&s.categories.every(x=>typeof x==='string')&&s.tx.every(t=>/^\d{4}-\d{2}-\d{2}$/.test(t.date)&&Number.isSafeInteger(t.amount)&&t.amount>0&&(!t.firstMonth||/^\d{4}-(0[1-9]|1[0-2])$/.test(t.firstMonth))&&(!t.billMonth||/^\d{4}-(0[1-9]|1[0-2])$/.test(t.billMonth))&&(!t.card||/^[a-zA-Z0-9_-]+$/.test(t.card))&&(!t.installments||Number.isInteger(t.installments)&&t.installments>=1&&t.installments<=120));
async function load(u){user=u;revision=null;state=initial();$('login').hidden=true;$('app').hidden=true;let {data,error}=await sb.from('bolso_state').select('data,updated_at').eq('user_id',u.id).maybeSingle();if(error){$('login').hidden=false;$('loginmsg').textContent='Erro ao carregar: '+error.message;return}if(data){if(!valid(data.data)){ $('login').hidden=false;$('loginmsg').textContent='Dados incompatíveis. Nenhum dado foi substituído.';return}state=data.data;revision=data.updated_at}$('app').hidden=false;status('✓ Dados carregados da nuvem');render()}
async function persist(next){if(!user||busy)throw Error('Aguarde a operação anterior.');busy=true;status('Salvando…');try{let updated_at=new Date().toISOString();let q=revision?sb.from('bolso_state').update({data:next,updated_at}).eq('user_id',user.id).eq('updated_at',revision):sb.from('bolso_state').insert({user_id:user.id,data:next,updated_at});let {data,error}=await q.select('updated_at').maybeSingle();if(error)throw error;if(!data)throw Error('Os dados mudaram em outro aparelho. Recarregue antes de editar.');state=next;revision=data.updated_at;status('✓ Salvo na nuvem · '+new Date().toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}));render()}catch(e){status('⚠ Alteração não salva');throw e}finally{busy=false}}
async function modify(fn){let next=structuredClone(state);fn(next);await persist(next)}
$('loginform').onsubmit=async e=>{e.preventDefault();$('loginmsg').textContent='Entrando…';try{let {data,error}=await sb.auth.signInWithPassword({email:$('email').value,password:$('password').value});if(error)throw error;await load(data.user)}catch(e){$('loginmsg').textContent=e.message}};
$('signup').onclick=async()=>{try{let {data,error}=await sb.auth.signUp({email:$('email').value,password:$('password').value,options:{emailRedirectTo:location.origin+location.pathname}});if(error)throw error;if(data.session)await load(data.user);else $('loginmsg').textContent='Confira seu e-mail para confirmar a conta.'}catch(e){$('loginmsg').textContent=e.message}};
$('google').onclick=async()=>{try{let {error}=await sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error)throw error}catch(e){$('loginmsg').textContent=e.message}};
$('logout').onclick=async()=>{if(busy)return;let {error}=await sb.auth.signOut();if(error){status(error.message);return}user=null;state=initial();revision=null;$('app').hidden=true;$('login').hidden=false;$('password').value='';$('loginmsg').textContent=''};
function parseMonth(v){v=String(v||'').trim().toLowerCase();let a=v.match(/^(\d{4})-(\d{1,2})$/),b=v.match(/^(\d{1,2})[\/.\- ]+(\d{2}|\d{4})$/),c=v.match(/^([a-zç]{3})[a-zç]*\.?[\/.\- ]*(?:de )?(\d{2}|\d{4})$/),y,k;if(a){y=a[1];k=+a[2]}else if(b){y=b[2];k=+b[1]}else if(c){y=c[2];k=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'].indexOf(c[1])+1}else return null;y=y.length===2?2000+ +y:+y;return y>=2000&&y<=2100&&k>=1&&k<=12?y+'-'+String(k).padStart(2,'0'):null}
function setMonth(m){if(!m)return;month=m;if($('month').value!==m)$('month').value=m;render()}
$('month').value=month;$('month').onchange=e=>{let m=parseMonth(e.target.value);if(m)setMonth(m);else if(!e.target.value)setMonth(today().slice(0,7))};$('month').onblur=e=>{if(!parseMonth(e.target.value))e.target.value=month};$('prevm').onclick=()=>setMonth(shift(month,-1));$('nextm').onclick=()=>setMonth(shift(month,1));
const methods=[['pix','Pix'],['debit','Débito'],['credit','Crédito'],['cash','Dinheiro'],['boleto','Boleto'],['benefit','Vale-alimentação'],['other','Outro']], kinds=[['expense','Despesa'],['income','Receita'],['bill','Pagamento de fatura'],['transfer','Transferência'],['deposit','Aporte em caixinha'],['withdraw','Retirada de caixinha']];
function firstMonth(t){let c=get('cards',t.card);return t.firstMonth||shift(t.date.slice(0,7),c?(+t.date.slice(8)>+c.close?1:0)+(+c.due<=+c.close?1:0):0)}
function parts(t){if(t.kind!=='expense'||t.method!=='credit')return [];let n=Number(t.installments)||1,q=Math.floor(t.amount/n),r=t.amount%n;return Array.from({length:n},(_,i)=>({t,month:shift(firstMonth(t),i),amount:q+(i<r?1:0),i:i+1,n}))}
const allParts=()=>state.tx.flatMap(parts), bill=(id,m)=>sum(allParts().filter(p=>p.t.card===id&&p.month===m),p=>p.amount), paid=(id,m)=>sum(state.tx.filter(t=>t.kind==='bill'&&t.card===id&&t.billMonth===m),t=>t.amount), due=(id,m)=>Math.max(0,bill(id,m)-paid(id,m));
function balance(a){return a.opening+sum(state.tx.filter(t=>t.date<=today()),t=>{if(t.kind==='income'&&t.account===a.id)return t.amount;if(t.kind==='expense'&&t.method!=='credit'&&t.account===a.id)return -t.amount;if(t.kind==='bill'&&t.account===a.id)return -t.amount;if(t.kind==='transfer')return (t.to===a.id?t.amount:0)-(t.account===a.id?t.amount:0);if(t.kind==='deposit'&&t.account===a.id)return -t.amount;if(t.kind==='withdraw'&&t.account===a.id)return t.amount;return 0})}
function boxBalance(b){return b.opening+sum(state.tx.filter(t=>t.box===b.id&&t.date<=today()),t=>t.kind==='deposit'?t.amount:t.kind==='withdraw'?-t.amount:0)}
function recurring(m){return state.rec.filter(r=>r.start<=m&&(!r.end||r.end>=m)).map(r=>({...r,date:dateOf(m,r.day),done:state.tx.some(t=>t.recKey===r.id+':'+m)}))}
function spending(m){return [...state.tx.filter(t=>t.kind==='expense'&&t.method!=='credit'&&t.date.slice(0,7)===m).map(t=>({t,amount:t.amount})),...allParts().filter(p=>p.month===m)]}
function outstanding(m){let keys=[...new Set(allParts().filter(p=>p.month<=m).map(p=>p.t.card+'|'+p.month))];return keys.map(k=>{let [card,mo]=k.split('|');return {card,month:mo,amount:due(card,mo)}}).filter(x=>x.amount>0)}
const tabs=[['home','Resumo'],['tx','Lançamentos'],['banks','Bancos e cartões'],['rec','Recorrências'],['boxes','Caixinhas'],['budget','Orçamento'],['goals','Metas'],['report','Relatórios'],['settings','Ajustes']];
const b=(label,fn,cls='')=>'<button class="'+cls+'" onclick="'+fn+'">'+esc(label)+'</button>', edit=(k,id)=>b('Editar',"editor('"+k+"','"+id+"')"), add=(k,label)=>b('＋ '+label,"editor('"+k+"')",'primary'), panel=h=>'<div class="card">'+h+'</div>', heading=(t,a='')=>'<div class="row section"><h3>'+esc(t)+'</h3>'+a+'</div>', empty=t=>'<p class="muted">'+esc(t)+'</p>', entry=(title,sub,val,actions='')=>'<div class="entry"><div><b>'+esc(title)+'</b><p class="muted">'+esc(sub)+'</p></div><div class="right"><b>'+esc(val)+'</b><div class="actions">'+actions+'</div></div></div>', tile=(t,v)=>'<div class="tile"><small>'+esc(t)+'</small><strong>'+esc(v)+'</strong></div>', bar=(u,t)=>'<div class="bar '+(u>t?'over':'')+'"><i style="width:'+Math.max(0,Math.min(100,t?u/t*100:0))+'%"></i></div>';
function budgetRows(m){let sp=spending(m);return state.budget.filter(x=>x.month===m).map(x=>{let used=sum(sp.filter(p=>p.t.category===x.category),p=>p.amount);return '<div class="entry"><div><div class="row"><b>'+esc(x.category)+'</b><small>'+money(used)+' / '+money(x.limit)+'</small></div>'+bar(used,x.limit)+'<small>'+esc(used>x.limit?'Excedeu '+money(used-x.limit):'Restam '+money(x.limit-used))+'</small></div>'+edit('budget',x.id)+'</div>'}).join('')||empty('Defina limites de gasto por categoria.')}
function render(){if(!user)return;$('nav').innerHTML=tabs.map(x=>b(x[1],"tab='"+x[0]+"';render()",tab===x[0]?'on':'')).join('');$('heading').textContent=tabs.find(x=>x[0]===tab)[1];let h='',sp=spending(month),expense=sum(sp,p=>p.amount),income=sum(state.tx.filter(t=>t.kind==='income'&&t.date.slice(0,7)===month),t=>t.amount),obs=outstanding(month),bills=sum(obs,x=>x.amount),forecast=sum(recurring(month).filter(r=>!r.done&&r.kind==='expense'),r=>r.amount),cash=sum(state.accounts.filter(a=>a.type==='cash'),balance),benefit=sum(state.accounts.filter(a=>a.type==='benefit'),balance),reserve=sum(state.boxes.filter(x=>x.owner==='own'),boxBalance),third=sum(state.boxes.filter(x=>x.owner==='third'),boxBalance)+sum(state.accounts.filter(a=>a.type==='third'),balance);
if(tab==='home'){h='<div class="card hero"><small>Saldo livre estimado até o mês selecionado</small><h2>'+money(cash-bills-forecast)+'</h2><small>Saldo de hoje menos faturas pendentes e recorrências não lançadas.</small></div><div class="grid">'+tile('Saldo em contas',money(cash))+tile('Faturas pendentes até o mês',money(bills))+tile('Caixinhas próprias',money(reserve))+tile('Benefícios separados',money(benefit))+tile('Dinheiro de terceiros',money(third))+tile('Recorrências a lançar',money(forecast))+tile('Receitas do mês',money(income))+tile('Despesas do mês',money(expense))+'</div>'+heading('Orçamento do mês')+panel(budgetRows(month))+heading('Faturas a pagar')+panel(obs.map(x=>entry(full('cards',x.card),x.month,money(x.amount),b('Pagar',"pay('"+x.card+"','"+x.month+"')"))).join('')||empty('Nenhuma fatura pendente.'))}
if(tab==='tx'){h='<div class="grid"><select onchange="filter=this.value;render()">'+opts([['','Todos os tipos'],...kinds],filter)+'</select><select onchange="filterBank=this.value;render()">'+opts([['','Todos os bancos'],...state.banks.map(x=>[x.id,x.name])],filterBank)+'</select></div><div class="search"><input type="search" id="q" placeholder="Buscar por descrição, categoria, conta ou valor" value="'+esc(search)+'" oninput="search=this.value;$(\'txlist\').innerHTML=txList()" aria-label="Buscar lançamentos"><label class="inline"><input type="checkbox" '+(searchAll?'checked':'')+' onchange="searchAll=this.checked;$(\'txlist\').innerHTML=txList()"> Buscar em todos os meses</label></div><div id="txlist">'+txList()+'</div>'}
if(tab==='banks'){h=heading('Instituições',add('banks','Banco'))+panel(state.banks.map(x=>entry(x.name,'Instituição','',edit('banks',x.id))).join('')||empty('Nenhum banco.'))+heading('Contas',add('accounts','Conta'))+panel(state.accounts.map(x=>entry(full('accounts',x.id),({cash:'Saldo livre',benefit:'Benefício',third:'Terceiros'})[x.type],money(balance(x)),edit('accounts',x.id))).join('')||empty('Cadastre suas contas e saldos iniciais.'))+heading('Cartões de crédito',add('cards','Cartão'))+state.cards.map(c=>{let used=sum([...new Set(allParts().filter(p=>p.t.card===c.id).map(p=>p.month))],m=>due(c.id,m));return panel(entry(full('cards',c.id),'Fecha dia '+c.close+' · vence dia '+c.due,money(bill(c.id,month)),edit('cards',c.id))+'<p class="muted">Fatura '+month+' · pago '+money(paid(c.id,month))+' · falta '+money(due(c.id,month))+'</p>'+bar(used,c.limit)+'<p class="muted">Limite disponível estimado: '+money(c.limit-used)+'</p>'+ (due(c.id,month)>0?b('Registrar pagamento',"pay('"+c.id+"','"+month+"')"):'') )}).join('')}
if(tab==='rec'){h=heading('Previstas para '+month,add('rec','Recorrência'))+panel(recurring(month).map(r=>entry(r.name,r.date+' · '+(r.done?'Registrada':'Pendente')+' · '+(r.method==='credit'?full('cards',r.card):full('accounts',r.account)),money(r.amount),r.done?'':b('Registrar',"recordRec('"+r.id+"')"))).join('')||empty('Nenhuma recorrência neste mês.'))+heading('Regras cadastradas')+panel(state.rec.map(r=>entry(r.name,'Dia '+r.day+' · '+r.start+(r.end?' até '+r.end:''),money(r.amount),edit('rec',r.id))).join('')||empty('Cadastre assinaturas e contas fixas.'))}
if(tab==='boxes'){h=heading('Suas caixinhas',add('boxes','Caixinha'))+state.boxes.map(x=>panel(entry(full('boxes',x.id),(x.owner==='third'?'Terceiros':'Próprio')+' · '+(x.purpose||''),money(boxBalance(x)),edit('boxes',x.id))+b('Aportar',"editor('tx',null,{kind:'deposit',box:'"+x.id+"'})")+' '+b('Retirar',"editor('tx',null,{kind:'withdraw',box:'"+x.id+"'})"))).join('')}
if(tab==='budget'){h=heading('Limites de '+month,add('budget','Limite'))+panel(budgetRows(month))+b('Copiar limites do mês anterior','copyBudget()')+'<p class="note">Compras à vista entram na data do lançamento; compras no crédito entram no mês da fatura. Pagamentos de fatura e transferências não são gastos novos.</p>'}
if(tab==='goals'){h=heading('Metas financeiras',add('goals','Meta'))+state.goals.map(x=>{let v=x.box?boxBalance(get('boxes',x.box)||{id:'',opening:0}):x.saved;return panel(entry(x.name,(x.deadline?'Até '+x.deadline:'Sem prazo')+(x.box?' · '+full('boxes',x.box):''),money(v)+' / '+money(x.target),edit('goals',x.id))+bar(v,x.target)+'<small>'+esc(v>=x.target?'Meta alcançada':'Faltam '+money(x.target-v))+'</small>')}).join('')}
if(tab==='report'){h=heading('Para onde foi sua renda')+panel('<div id="flow">'+flowChart(month)+'</div>')+heading('Gastos por categoria','<small>vs. '+monthLabel(shift(month,-1))+'</small>')+panel(categoryCompare(month))+heading('Projeção de 12 meses')+panel(Array.from({length:12},(_,i)=>{let m=shift(month,i),v=sum(state.cards,c=>due(c.id,m)),r=sum(recurring(m).filter(r=>!r.done&&r.kind==='expense'),r=>r.amount);return entry(m,'Faturas '+money(v)+' · recorrências '+money(r),money(v+r))}).join(''))+heading('Gastos por banco')+panel(state.banks.map(bank=>entry(bank.name,'Despesas de referência',money(sum(sp.filter(p=>(get('cards',p.t.card)||get('accounts',p.t.account))?.bank===bank.id),p=>p.amount)))).join(''))}
if(tab==='settings'){h=heading('Categorias',b('＋ Categoria','newCategory()'))+panel(state.categories.map(esc).join(' · '))+heading('Backup privado')+panel(b('Exportar JSON','exportData()')+' '+b('Exportar planilha (CSV)','exportCSV(true)')+' <label>Importar backup Bolso/Lastro</label><input type="file" accept=".json" onchange="importData(this.files[0])"><p class="note">Os registros são privados no Supabase. Não cadastre senhas bancárias ou números completos de cartão. O backup é um arquivo financeiro sensível.</p>')}
$('content').innerHTML=h||panel(empty('Ainda não há registros.'))}
const opts=(a,v)=>a.map(([id,label])=>'<option value="'+esc(id)+'" '+(String(v??'')===String(id)?'selected':'')+'>'+esc(label)+'</option>').join(''), input=(n,l,v='',type='text',extra='')=>'<label>'+esc(l)+'</label><input name="'+n+'" type="'+type+'" value="'+esc(v??'')+'" '+extra+'>', select=(n,l,a,v='',req=true)=>'<label>'+esc(l)+'</label><select name="'+n+'" '+(req?'required':'')+'>'+opts(a,v)+'</select>', num=(n,l,v=0,extra='min="0.01" required')=>input(n,l,((v||0)/100).toFixed(2),'number','step="0.01" '+extra), refs=(k,blank=true)=>[...(blank?[['','Selecione']]:[]),...state[k].map(x=>[x.id,k==='banks'?x.name:full(k,x.id)])], cats=()=>state.categories.map(x=>[x,x]), required='required', check=(v,msg)=>{if(!v)throw Error(msg);return v}, pos=v=>{let n=cents(v);if(!Number.isSafeInteger(n)||n<=0)throw Error('Informe um valor positivo.');return n}, opening=v=>{let n=cents(v);if(!Number.isSafeInteger(n))throw Error('Valor inválido.');return n}, int=(v,min,max)=>{let n=Number(v);if(!Number.isInteger(n)||n<min||n>max)throw Error('Número fora do intervalo.');return n};
function txFields(x,rec=false){let kind=x.kind||'expense',method=x.method||'pix';let h=select('kind','Tipo',rec?kinds.slice(0,2):kinds,kind)+input(rec?'name':'desc','Descrição',rec?x.name:x.desc,'text',required)+num('amount','Valor total',x.amount);if(rec)h+=input('start','Primeiro mês',x.start||month,'month',required)+input('end','Último mês (opcional)',x.end,'month')+input('day','Dia da cobrança',x.day||1,'number','min="1" max="31" required');else h+=input('date','Data',x.date||(month===today().slice(0,7)?today():month+'-01'),'date',required);
h+='<div id="dynamic"></div>';return h}
function dynamic(x,rec){let f=$('editor'),k=f.elements.kind.value,m=x.method||'pix',h='';if(k==='expense'){h+=select('method','Forma de pagamento',methods,m)+select('category','Categoria',cats(),x.category);if(m==='credit'){h+=select('card','Cartão',refs('cards'),x.card);if(!rec)h+=input('installments','Número de parcelas',x.installments||1,'number','min="1" max="120" required')+input('firstMonth','Primeira fatura (opcional)',x.firstMonth,'month');if(!rec&&!x.id&&!x.recKey)h+='<label class="check" style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" name="repeat" style="width:auto" '+(x.repeat?'checked':'')+'> Recorrente: repetir todo mês neste cartão</label>'+input('repeatEnd','Último mês da recorrência (opcional)',x.repeatEnd,'month')}else h+=select('account','Conta de origem',refs('accounts'),x.account)}
if(k==='income')h+=select('account','Conta de destino',refs('accounts'),x.account)+select('category','Tipo de receita',[['Salário','Salário'],['13º salário','13º salário'],['Reembolso','Reembolso'],['Benefício','Benefício'],['Outros','Outros']],x.category||'Salário');
if(k==='bill')h+=select('account','Conta usada para pagar',refs('accounts'),x.account)+select('card','Cartão',refs('cards'),x.card)+input('billMonth','Mês da fatura',x.billMonth||month,'month',required);
if(k==='transfer')h+=select('account','Conta de origem',refs('accounts'),x.account)+select('to','Conta de destino',refs('accounts'),x.to);
if(k==='deposit'||k==='withdraw')h+=select('account',k==='deposit'?'Conta de origem':'Conta de destino',refs('accounts'),x.account)+select('box','Caixinha',refs('boxes'),x.box);
$('dynamic').innerHTML=h;$('dynamic').querySelectorAll('select').forEach(s=>{if(!s.value&&s.options.length===2&&!s.options[0].value)s.selectedIndex=1});let method=f.elements.method;if(method)method.onchange=()=>dynamic({...x,...Object.fromEntries(new FormData(f)),method:method.value},rec)}
function parseTx(f,x,rec){let y={kind:f.kind,amount:pos(f.amount),method:f.method||'',category:f.category||'',account:f.account||'',card:f.card||'',box:f.box||'',to:f.to||'',installments:1};if(rec){y.name=check(f.name.trim(),'Descrição obrigatória');y.start=f.start;y.end=f.end;y.day=int(f.day,1,31);if(y.end&&y.end<y.start)throw Error('Último mês anterior ao início.')}else{y.desc=check(f.desc.trim(),'Descrição obrigatória');y.date=f.date;y.recKey=x.recKey||''}
if(y.kind==='expense'&&y.method==='credit'){check(get('cards',y.card),'Selecione um cartão.');if(!rec){y.installments=int(f.installments,1,120);y.firstMonth=f.firstMonth||firstMonth(y);if(f.repeat){if(y.installments>1)throw Error('Compra recorrente não pode ser parcelada. Deixe 1 parcela.');if(f.repeatEnd&&f.repeatEnd<y.date.slice(0,7))throw Error('Último mês anterior à data do lançamento.');y._repeat={end:f.repeatEnd||''}}if(y.firstMonth<y.date.slice(0,7))throw Error('A primeira fatura não pode anteceder a compra.')}}else{check(get('accounts',y.account),'Selecione uma conta.')}
if(y.kind==='bill'){check(get('cards',y.card),'Selecione o cartão.');y.billMonth=f.billMonth;let remaining=due(y.card,y.billMonth)+(x.kind==='bill'&&x.card===y.card&&x.billMonth===y.billMonth?x.amount:0);if(y.amount>remaining)throw Error('Pagamento excede o saldo pendente desta fatura.')}
if(y.kind==='transfer'&&(!get('accounts',y.to)||y.to===y.account))throw Error('Selecione duas contas diferentes.');if(['deposit','withdraw'].includes(y.kind))check(get('boxes',y.box),'Selecione uma caixinha.');return y}
function editor(k,id=null,preset={}){if(busy)return;let x={...(id?get(k,id):{}),...preset},h='',parse,label=({banks:'Banco',accounts:'Conta',cards:'Cartão',boxes:'Caixinha',goals:'Meta',budget:'Limite',rec:'Recorrência',tx:'Lançamento'})[k];if(!label)return;
if(k==='banks'){h=input('name','Nome',x.name,'text',required);parse=f=>({name:check(f.name.trim(),'Nome obrigatório')})}
if(k==='accounts'){h=select('bank','Banco',refs('banks'),x.bank)+input('name','Nome da conta',x.name,'text',required)+select('type','Tipo',[['cash','Saldo livre'],['benefit','Benefício / vale'],['third','Dinheiro de terceiros']],x.type||'cash')+num('opening','Saldo inicial antes dos lançamentos',x.opening,'required');parse=f=>({bank:f.bank,name:check(f.name.trim(),'Nome obrigatório'),type:f.type,opening:opening(f.opening)})}
if(k==='cards'){h=select('bank','Banco',refs('banks'),x.bank)+input('name','Nome do cartão',x.name,'text',required)+num('limit','Limite total',x.limit)+input('close','Dia de fechamento',x.close||1,'number','min="1" max="31" required')+input('due','Dia de vencimento',x.due||10,'number','min="1" max="31" required');parse=f=>({bank:f.bank,name:check(f.name.trim(),'Nome obrigatório'),limit:pos(f.limit),close:int(f.close,1,31),due:int(f.due,1,31)})}
if(k==='boxes'){h=select('bank','Banco',refs('banks'),x.bank)+input('name','Nome',x.name,'text',required)+select('owner','Titularidade',[['own','Meu dinheiro'],['third','Dinheiro de terceiros']],x.owner||'own')+input('purpose','Finalidade / titular',x.purpose)+num('opening','Saldo inicial',x.opening,'min="0" required');parse=f=>({bank:f.bank,name:check(f.name.trim(),'Nome obrigatório'),owner:f.owner,purpose:f.purpose,opening:opening(f.opening)})}
if(k==='goals'){h=input('name','Objetivo',x.name,'text',required)+num('target','Valor desejado',x.target)+input('deadline','Prazo',x.deadline,'date')+select('box','Caixinha vinculada',refs('boxes'),x.box,false)+num('saved','Valor acumulado (se sem caixinha)',x.saved,'min="0" required');parse=f=>({name:check(f.name.trim(),'Nome obrigatório'),target:pos(f.target),deadline:f.deadline,box:f.box,saved:opening(f.saved)})}
if(k==='budget'){h=input('month','Mês',x.month||month,'month',required)+select('category','Categoria',cats(),x.category)+num('limit','Limite mensal',x.limit);parse=f=>{if(state.budget.some(z=>z.id!==id&&z.month===f.month&&z.category===f.category))throw Error('Já existe limite para esta categoria no mês.');return {month:f.month,category:f.category,limit:pos(f.limit)}}}
if(k==='tx'||k==='rec'){h=txFields(x,k==='rec');parse=f=>parseTx(f,x,k==='rec')}
$('dt').textContent=(id?'Editar ':'Novo: ')+label;$('fields').innerHTML=h;$('err').textContent='';$('delete').hidden=!id;let form=$('editor');if(k==='tx'||k==='rec'){dynamic(x,k==='rec');form.elements.kind.onchange=()=>dynamic({...x,...Object.fromEntries(new FormData(form))},k==='rec')}
$('delete').onclick=async()=>{if(!id||busy||!confirm('Excluir este registro?'))return;try{if(k==='banks'&&[...state.accounts,...state.cards,...state.boxes].some(a=>a.bank===id)||k==='accounts'&&[...state.tx,...state.rec].some(t=>t.account===id||t.to===id)||k==='cards'&&[...state.tx,...state.rec].some(t=>t.card===id)||k==='boxes'&&[...state.tx,...state.goals].some(t=>t.box===id))throw Error('Há registros vinculados; remova os vínculos primeiro.');await modify(s=>s[k]=s[k].filter(z=>z.id!==id));$('dlg').close()}catch(e){$('err').textContent=e.message}};
if(!form._inv){form._inv=1;form.addEventListener('invalid',e=>{let el=e.target,l=el.previousElementSibling;$('err').textContent='Preencha o campo '+(l&&l.tagName==='LABEL'?'"'+l.textContent+'"':'obrigatório')+'.'},true);}form.onsubmit=async e=>{e.preventDefault();if(busy)return;$('save').disabled=true;try{let data=parse(Object.fromEntries(new FormData(form)));if(k==='tx'&&data.recKey&&state.tx.some(t=>t.id!==id&&t.recKey===data.recKey))throw Error('Esta recorrência já foi registrada.');let rep=data._repeat;delete data._repeat;let item={...data,id:id||uid()},rule=null;if(rep&&k==='tx'){let start=item.date.slice(0,7);rule={id:uid(),kind:item.kind,name:item.desc,amount:item.amount,method:item.method,category:item.category,account:'',card:item.card,box:'',to:'',installments:1,start,end:rep.end,day:+item.date.slice(8)};item.recKey=rule.id+':'+start}await modify(s=>{s[k]=s[k].filter(z=>z.id!==id);s[k].push(item);if(rule)s.rec.push(rule)});$('dlg').close()}catch(e){$('err').textContent=e.message}finally{$('save').disabled=false}};if(!$('dlg').open)$('dlg').showModal()}
function pay(card,m){editor('tx',null,{kind:'bill',desc:'Pagamento '+full('cards',card),card,billMonth:m,amount:due(card,m)})}
function recordRec(id){let r=get('rec',id);if(!r||state.tx.some(t=>t.recKey===id+':'+month))return;editor('tx',null,{...r,desc:r.name,date:dateOf(month,r.day),recKey:id+':'+month})}
async function copyBudget(){try{await modify(s=>{for(let b of s.budget.filter(b=>b.month===shift(month,-1)))if(!s.budget.some(x=>x.month===month&&x.category===b.category))s.budget.push({...b,id:uid(),month})})}catch(e){alert(e.message)}}
async function newCategory(){let c=prompt('Nome da categoria')?.trim();if(c&&!state.categories.includes(c))try{await modify(s=>s.categories.push(c))}catch(e){alert(e.message)}}
function exportData(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download='bolso-backup-'+today()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function importData(file){if(!file)return;try{let x=JSON.parse(await file.text());if(!valid(x))throw Error('Backup incompatível.');if(confirm('Substituir todos os registros atuais por este backup?'))await persist(x)}catch(e){alert(e.message)}}
// ---- Busca, CSV, comparação mensal e fluxo da renda ----
const MONTHS=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'],
monthLabel=m=>{let [y,k]=m.split('-');return MONTHS[+k-1]+'/'+y},
norm=x=>String(x??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(),
kindName=k=>kinds.find(x=>x[0]===k)?.[1]||'',
where=t=>t.method==='credit'?full('cards',t.card):full('accounts',t.account),
moneyShort=x=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:0,maximumFractionDigits:0}).format(Math.round((x||0)/100)),
pct=(v,t)=>t?Math.round(v/t*100)+'%':'—',
terms=()=>norm(search).trim().split(/\s+/).filter(Boolean),
matches=(t,q)=>{let hay=norm([t.desc,t.category,kindName(t.kind),where(t),t.to?full('accounts',t.to):'',t.box?full('boxes',t.box):'',money(t.amount),(t.amount/100).toFixed(2)].join(' '));return q.every(w=>hay.includes(w))},
byBank=t=>!filterBank||get('accounts',t.account)?.bank===filterBank||get('cards',t.card)?.bank===filterBank||get('boxes',t.box)?.bank===filterBank;

function txFiltered(){let q=terms(),all=searchAll&&q.length>0;return state.tx.filter(t=>(all||t.date.slice(0,7)===month)&&(!filter||t.kind===filter)&&byBank(t)&&matches(t,q)).sort((a,b)=>b.date.localeCompare(a.date))}

function txList(){
  let q=terms(),list=txFiltered(),out=sum(list.filter(t=>t.kind==='expense'),t=>t.amount),inc=sum(list.filter(t=>t.kind==='income'),t=>t.amount),
  scope=searchAll&&q.length?'em todos os meses':'em '+monthLabel(month),
  summary='<div class="row sumline"><small>'+list.length+(list.length===1?' lançamento ':' lançamentos ')+esc(scope)+(out?' · despesas '+money(out):'')+(inc?' · receitas '+money(inc):'')+'</small>'+(list.length?b('Exportar CSV','exportCSV()'):'')+'</div>',
  rows=list.map(t=>entry(t.desc,t.date+' · '+kindName(t.kind)+' · '+where(t)+(t.installments>1?' · '+t.installments+'x':'')+(t.category?' · '+t.category:''),money(t.amount),edit('tx',t.id))).join('')||empty(q.length?'Nada encontrado para “'+search.trim()+'”.':'Nenhum lançamento neste mês.'),
  ps=allParts().filter(p=>p.month===month&&byBank(p.t)&&matches(p.t,q));
  return summary+panel(rows)+heading('Parcelas de crédito neste mês')+panel(ps.map(p=>entry(p.t.desc,full('cards',p.t.card)+' · '+p.i+'/'+p.n+(p.t.category?' · '+p.t.category:''),money(p.amount),edit('tx',p.t.id))).join('')||empty(q.length?'Nenhuma parcela encontrada.':'Nenhuma parcela.'))
}

function exportCSV(all=false){
  let list=all?[...state.tx].sort((a,b)=>a.date.localeCompare(b.date)):txFiltered(),
  cell=v=>{v=String(v??'');if(/^[=+\-@\t\r]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'},
  rows=[['Data','Tipo','Descrição','Categoria','Forma de pagamento','Conta ou cartão','Destino','Parcelas','Primeira fatura','Valor (R$)']].concat(list.map(t=>[t.date,kindName(t.kind),t.desc,t.category,methods.find(m=>m[0]===t.method)?.[1]||'',where(t),t.to?full('accounts',t.to):t.box?full('boxes',t.box):'',t.installments>1?t.installments:'',t.method==='credit'?firstMonth(t):'',(t.amount/100).toFixed(2).replace('.',',')]));
  let a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
  a.download='bolso-lancamentos-'+(all?'completo-'+today():month)+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

function byCategory(m){let r={};for(let p of spending(m)){let c=p.t.category||'Outros';r[c]=(r[c]||0)+p.amount}return r}

function delta(cur,prev){
  if(!prev&&!cur)return '';
  if(!prev)return '<span class="up">novo neste mês</span>';
  if(!cur)return '<span class="down">▼ zerou</span> · antes '+money(prev);
  let d=cur-prev,p=Math.round(d/prev*100);
  if(!d)return 'igual ao mês anterior';
  return '<span class="'+(d>0?'up':'down')+'">'+(d>0?'▲ ':'▼ ')+Math.abs(p)+'% ('+(d>0?'+':'−')+money(Math.abs(d))+')</span> · antes '+money(prev)
}

function categoryCompare(m){
  let cur=byCategory(m),prev=byCategory(shift(m,-1)),total=sum(Object.values(cur),x=>x),ptotal=sum(Object.values(prev),x=>x),
  cats=[...new Set([...Object.keys(cur),...Object.keys(prev)])].sort((a,b)=>(cur[b]||0)-(cur[a]||0)||(prev[b]||0)-(prev[a]||0));
  if(!cats.length)return empty('Sem gastos neste mês nem no anterior.');
  let row=(name,c,p,strong)=>'<div class="entry"><div><b>'+esc(name)+'</b><p class="muted">'+delta(c,p)+'</p></div><div class="right"><b>'+money(c)+'</b>'+(strong?'':'<p class="muted">'+pct(c,total)+'</p>')+'</div></div>';
  return row('Total de gastos',total,ptotal,true)+cats.map(c=>row(c,cur[c]||0,prev[c]||0)+bar(cur[c]||0,total)).join('')
}

function fitHeights(vals,H,gap,minH){
  let n=vals.length,fixed=vals.map(()=>false),h=[];
  for(let it=0;it<=n;it++){
    let avail=H-gap*(n-1)-minH*fixed.filter(Boolean).length,free=sum(vals.filter((v,i)=>!fixed[i]),v=>v),k=free?Math.max(0,avail)/free:0,changed=false;
    h=vals.map((v,i)=>fixed[i]?minH:v*k);
    h.forEach((x,i)=>{if(!fixed[i]&&x<minH){fixed[i]=true;changed=true}});
    if(!changed)break
  }
  return h
}

function mix(a,b,t){let A=a.match(/\w\w/g).map(x=>parseInt(x,16)),B=b.match(/\w\w/g).map(x=>parseInt(x,16));return '#'+A.map((x,i)=>Math.round(x+(B[i]-x)*t).toString(16).padStart(2,'0')).join('')}

function openCat(c){search=c;searchAll=false;filter='';filterBank='';tab='tx';render();scrollTo(0,0)}

function flowChart(m){
  let sp=spending(m),income=sum(state.tx.filter(t=>t.kind==='income'&&t.date.slice(0,7)===m),t=>t.amount),expense=sum(sp,p=>p.amount);
  if(!income&&!expense)return empty('Sem receitas nem despesas em '+monthLabel(m)+'. Lance suas receitas e despesas para ver o fluxo do mês.');
  let cats=Object.entries(byCategory(m)).sort((a,b)=>b[1]-a[1]),MAX=7;
  if(cats.length>MAX){let rest=cats.slice(MAX-1);cats=[...cats.slice(0,MAX-1),['Outras categorias',sum(rest,x=>x[1]),true]]}
  let deficit=Math.max(0,expense-income),saved=Math.max(0,income-expense),base=income+deficit,
  W=Math.max(300,Math.min(900,(($('content')?.clientWidth)||360)-34)),NW=8,G=8,TOP=30,
  H=Math.max(W<520?300:340,cats.length*(36+G)),
  x0=0,x1=Math.round(W*.47),x2=W-NW,
  left=[],mid=[],right=[];
  if(income)left.push({id:'in',label:'Renda',v:income,color:'#8fae8b'});
  if(deficit)left.push({id:'def',label:'Saiu do saldo',v:deficit,color:'#d4a24c'});
  if(expense)mid.push({id:'exp',label:'Despesas',v:expense,color:'#b65c49'});
  if(saved)mid.push({id:'sav',label:'Sobra do mês',v:saved,color:'#6f8f7c'});
  cats.forEach(([c,v,other],i)=>right.push({id:'c'+i,label:c,v,other,color:other?'#c9b8a6':mix('7a3b2e','dcab9c',cats.length>1?i/(cats.length-1):0)}));
  let place=(nodes,minH)=>{let hs=fitHeights(nodes.map(n=>n.v),H,G,minH),y=TOP;nodes.forEach((n,i)=>{n.h=hs[i];n.y=y;n.out=y;n.in=y;y+=n.h+G})};
  place(left,22);place(mid,40);place(right,36);
  let links=[];
  for(let l of left)for(let r of mid){let v=l.id==='in'?(r.id==='exp'?Math.min(income,expense):saved):(r.id==='exp'?deficit:0);if(v>0)links.push([l,r,v,r.color,.2])}
  let exp=mid.find(n=>n.id==='exp');
  if(exp)for(let r of right)links.push([exp,r,r.v,r.color,.24]);
  let xm=(a,b)=>a+(b-a)/2,paths=links.map(([s,t,v,color,op])=>{
    let a0=s.out,a1=a0+s.h*v/s.v,b0=t.in,b1=b0+t.h*v/t.v;s.out=a1;t.in=b1;
    let xa=(s===exp||mid.includes(s)?x1:x0)+NW,xb=mid.includes(t)?x1:x2,c=xm(xa,xb);
    return '<path d="M'+xa+' '+a0+'C'+c+' '+a0+' '+c+' '+b0+' '+xb+' '+b0+'L'+xb+' '+b1+'C'+c+' '+b1+' '+c+' '+a1+' '+xa+' '+a1+'Z" fill="'+color+'" fill-opacity="'+op+'"><title>'+esc(s.label+' → '+t.label+': '+money(v))+'</title></path>'
  }).join(''),
  cut=(s,n)=>s.length>n?s.slice(0,n-1)+'…':s,
  label=(x,y,anchor,name,val,attrs='')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" '+attrs+'><tspan class="n" x="'+x+'">'+esc(name)+'</tspan><tspan class="v" x="'+x+'" dy="16">'+esc(val)+'</tspan></text>',
  rect=(x,n,x2c)=>'<rect x="'+x+'" y="'+n.y+'" width="'+NW+'" height="'+Math.max(1,n.h)+'" rx="2" fill="'+n.color+'"'+(x2c||'')+'><title>'+esc(n.label+': '+money(n.v))+'</title></rect>',
  approxW=s=>s.length*7.2,
  maxName=Math.max(12,Math.floor((W*.53-40)/7.2)),
  svg='';
  // colunas
  left.forEach(n=>svg+=rect(x0,n));mid.forEach(n=>svg+=rect(x1,n));
  right.forEach(n=>{let a=n.other?'':' data-cat="'+esc(n.label)+'" onclick="openCat(this.dataset.cat)"';svg+=rect(x2,n,a)});
  // rótulos
  let midLabels=mid.map(n=>({y:n.y+n.h/2-4,w:Math.max(approxW(n.label),approxW(moneyShort(n.v)+' · '+pct(n.v,base)))}));
  left.forEach(n=>{
    let val=moneyShort(n.v)+' · '+pct(n.v,base),w=Math.max(approxW(n.label),approxW(val)),y=n.y+20,
    hits=yy=>midLabels.some(l=>Math.abs(l.y-yy)<40&&w+l.w+24>x1);
    if(hits(y))y=n.y+n.h-22;
    if(hits(y))y=n.y+n.h/2-4;
    svg+=label(x0+NW+10,y,'start',n.label,val)
  });
  mid.forEach((n,i)=>svg+=label(x1-10,midLabels[i].y,'end',n.label,moneyShort(n.v)+' · '+pct(n.v,base)));
  right.forEach(n=>{let a=n.other?'':' data-cat="'+esc(n.label)+'" onclick="openCat(this.dataset.cat)"';svg+=label(x2-10,n.y+n.h/2-4,'end',cut(n.label,maxName),moneyShort(n.v)+' · '+pct(n.v,expense),a)});
  let scaled=exp&&saved>0,
  head='<text class="cap" x="0" y="12">Fluxo de '+monthLabel(m)+'</text>'+(scaled?'<text class="cap" x="'+W+'" y="12" text-anchor="end">categorias em escala ampliada</text>':''),
  totalH=TOP+H+8,
  note=saved?'Você gastou <b>'+pct(expense,income)+'</b> da renda e sobraram <b>'+money(saved)+'</b> em '+monthLabel(m)+'.':deficit?'As despesas passaram a renda em <b>'+money(deficit)+'</b> em '+monthLabel(m)+'; essa diferença saiu do saldo.':'Despesas e renda empataram em '+monthLabel(m)+'.';
  return '<svg class="flow" viewBox="0 0 '+W+' '+totalH+'" width="'+W+'" height="'+totalH+'" role="img" aria-label="Fluxo da renda de '+monthLabel(m)+'">'+head+paths+svg+'</svg><p class="flownote">'+note+'</p><p class="note">Toque numa categoria para ver os lançamentos. Compras no crédito contam no mês da fatura; pagamentos de fatura, transferências e aportes em caixinha não entram como despesa.</p>'
}

let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(user&&tab==='report'&&$('flow'))$('flow').innerHTML=flowChart(month)},150)});
$('cancel').onclick=()=>{if(!busy)$('dlg').close()};$('newtx').onclick=()=>editor('tx');$('dlg').addEventListener('cancel',e=>{if(busy)e.preventDefault()});
(async()=>{if(!sb){$('loginmsg').textContent='Não foi possível carregar a biblioteca de login. Verifique a conexão.';return}try{let {data,error}=await sb.auth.getSession();if(error)throw error;if(data.session)await load(data.session.user)}catch(e){$('loginmsg').textContent=e.message}})();
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});

