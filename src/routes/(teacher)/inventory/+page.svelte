<script lang="ts">
  import { onMount } from 'svelte';
  import { account, classStudents, findClass } from '#lib/account.svelte.ts';
  import { displayName } from '#lib/roster.ts';
  import { dayOf } from '#lib/pencils.ts';
  import { download } from '#lib/csv.ts';
  import Icon from '#lib/Icon.svelte';
  import { emptyInventory, readInventory, changeInventory, inventoryKey, addItems, checkout, finishLoan, setRetired, outstanding, availableItems, overdue, inventoryCsv, type Inventory, type Loan } from '#lib/inventory.ts';
  let data=$state(emptyInventory()), ready=$state(false), busy=$state(false), error=$state(''), notice=$state('');
  let category=$state(''), first=$state(1), quantity=$state(10), custom=$state(''), addMode=$state<'numbered'|'custom'>('numbered');
  let classId=$state(''), studentId=$state(''), itemId=$state(''), due=$state(dayOf()), today=$state(dayOf());
  let itemFilter=$state(''), loanClass=$state(''), loanStatus=$state('out'), search=$state(''), showRetired=$state(false);
  const classes=$derived(account.classes);
  const students=$derived(classStudents(findClass(classId)).filter(s=>s.status==='current').sort((a,b)=>displayName(a).localeCompare(displayName(b))));
  const categories=$derived([...new Set(data.items.map(i=>i.category))].sort());
  const open=$derived(outstanding(data));
  const available=$derived(availableItems(data));
  const active=$derived(data.items.filter(i=>!i.retired));
  const late=$derived(open.filter(l=>overdue(l,today)));
  const matches=$derived(data.items.filter(i=>(showRetired||!i.retired)&&(!itemFilter||i.category===itemFilter)&&(!search||[i.category,i.label].join(' ').toLowerCase().includes(search.toLowerCase()))));
  const history=$derived([...data.loans].filter(l=>(!loanClass||l.classId===loanClass)&&(loanStatus==='all'||(loanStatus==='out'&&!l.outcome)||(loanStatus==='overdue'&&overdue(l,today))||l.outcome===loanStatus)).sort((a,b)=>b.issuedAt.localeCompare(a.issuedAt)));
  const historyClasses=$derived([...new Map(data.loans.map(l=>[l.classId,l.className])).entries()]);
  function refresh(){try{data=readInventory();ready=true;}catch(e){ready=false;error=String(e);}}
  onMount(()=>{
    refresh();
    classId=account.activeClass?.id??account.classes[0]?.id??'';
    const listen=(e:StorageEvent)=>{if(e.key===inventoryKey||e.key===null)refresh();};
    window.addEventListener('storage',listen);window.addEventListener(inventoryKey,refresh);
    const tick=setInterval(()=>today=dayOf(),30_000);
    return()=>{clearInterval(tick);window.removeEventListener('storage',listen);window.removeEventListener(inventoryKey,refresh);};
  });
  async function write(fn:(d:Inventory)=>void,message:string){
    if(!ready||busy)return false;
    busy=true;error='';notice='';
    try{data=await changeInventory(fn);notice=message;return true;}
    catch(e){error=e instanceof Error?e.message:String(e);return false;}finally{busy=false;}
  }
  async function add(){
    const name=category.trim();
    let labels:string[];
    if(addMode==='custom'){labels=custom.split(/[,\n]/).map(s=>s.trim()).filter(Boolean);}
    else{
      if(!Number.isInteger(first)||first<1||first>999999||!Number.isInteger(quantity)||quantity<1||quantity>200||first+quantity>1000000){error='Enter a starting number and 1–200 items.';return;}
      labels=Array.from({length:quantity},(_,i)=>String(first+i));
    }
    if(await write(d=>addItems(d,name,labels),labels.length+' item(s) added.')){custom='';if(addMode==='numbered')first+=quantity;}
  }
  async function issue(){
    const cls=findClass(classId),student=students.find(s=>s.id===studentId);
    if(!cls||!student||!itemId){error='Select a class, student and available item.';return;}
    const id=itemId,deadline=due,borrower={id:student.id,name:displayName(student),classId:cls.id,className:cls.name};
    if(await write(d=>checkout(d,id,borrower,deadline),'Item checked out.'))itemId='';
  }
  function close(loan:Loan,outcome:NonNullable<Loan['outcome']>){
    if(outcome==='lost'&&!confirm('Mark this item lost and remove it from available inventory? The checkout will stay in history.'))return;
    if(outcome==='voided'&&!confirm('Void this mistaken checkout? It will stay in history and the item will become available.'))return;
    void write(d=>finishLoan(d,loan.id,outcome),outcome==='returned'?'Item returned.':outcome==='lost'?'Item marked lost.':'Checkout voided.');
  }
  const name=(category:string,label:string)=>category+' · '+label;
  const status=(l:Loan)=>l.outcome??(overdue(l,today)?'overdue':'out');
  const dateTime=(value:string)=>new Date(value).toLocaleString([], {dateStyle:'short',timeStyle:'short'});
</script>
<svelte:head><title>Classroom Inventory · PackTrack</title></svelte:head>
<div class="page wide">
  <header class="page-head"><div><p class="eyebrow">Classroom tools</p><h1>Classroom Inventory</h1><p class="muted">Lend reusable supplies and equipment to students. Your numbered pencils still use <a href="/pencils">Pencil Station</a>.</p></div><a class="btn" href="/settings">Backup</a></header>
  {#if error}<p class="form-error" role="alert">{error}</p>{/if}
  {#if notice}<p class="notice-bar" role="status"><Icon name="check"/>{notice}</p>{/if}
  {#if ready}
    <div class="summary" aria-label="Inventory summary">
      <div class="metric"><span>Total active items</span><strong>{active.length}</strong></div>
      <div class="metric available"><span>Available</span><strong>{available.length}</strong></div>
      <div class="metric"><span>Checked out</span><strong>{open.length}</strong></div>
      <div class="metric late"><span>Overdue</span><strong>{late.length}</strong></div>
    </div>
    <div class="forms">
      <form class="card" onsubmit={e=>{e.preventDefault();void issue();}}>
        <h2>Check out an item</h2><p class="muted small">Select a student from your existing roster. Equipment is shared across periods.</p>
        {#if !classes.length}<p>Add a class and roster first. <a href="/roster">Open roster</a></p>{/if}
        <label class="field">Class<select bind:value={classId} onchange={()=>studentId=''}><option value="">Choose class</option>{#each classes as c (c.id)}<option value={c.id}>{c.name}</option>{/each}</select></label>
        <label class="field">Student<select bind:value={studentId}><option value="">Choose student</option>{#each students as s (s.id)}<option value={s.id}>{displayName(s)}</option>{/each}</select></label>
        <label class="field">Available item<select bind:value={itemId}><option value="">Choose item</option>{#each [...available].sort((a,b)=>name(a.category,a.label).localeCompare(name(b.category,b.label),undefined,{numeric:true})) as i (i.id)}<option value={i.id}>{name(i.category,i.label)}</option>{/each}</select></label>
        <label class="field">Due date (optional)<input type="date" bind:value={due}/></label>
        <div><button type="submit" class="btn btn-primary" disabled={busy||!studentId||!itemId||!classId}>Check out item</button></div>
      </form>
      <form class="card" onsubmit={e=>{e.preventDefault();void add();}}>
        <h2>Add equipment</h2><p class="muted small">Use one unique label per item, such as Calculator 1 or Chromebook A12.</p>
        <label class="field">Item category<input bind:value={category} maxlength="80" list="categories" placeholder="Calculators" required/></label>
        <datalist id="categories">{#each categories as c}<option value={c}></option>{/each}<option value="Calculators"></option><option value="Headphones"></option><option value="Books"></option><option value="Chargers"></option><option value="Chromebooks"></option></datalist>
        <label class="field">Label method<select bind:value={addMode}><option value="numbered">Numbered batch</option><option value="custom">Custom labels</option></select></label>
        {#if addMode==='numbered'}<div class="fields"><label class="field">Start number<input type="number" min="1" max="999999" bind:value={first}/></label><label class="field">Quantity<input type="number" min="1" max="200" bind:value={quantity}/></label></div>
        {:else}<label class="field">Labels (comma or line separated)<textarea rows="3" bind:value={custom} placeholder="A12, A13, B01"></textarea></label>{/if}
        <div><button type="submit" class="btn btn-primary" disabled={busy||!category.trim()}>Add items</button></div>
      </form>
    </div>
    <section class="card">
      <div class="card-head"><div><h2>Checkout records</h2><p class="muted small">Items stay checked out until you return, mark lost or void the checkout.</p></div><button class="btn" disabled={!history.length} onclick={()=>download('packtrack-inventory-'+today+'.csv',inventoryCsv(history,today),'text/csv')}><Icon name="download" size={16}/>Export CSV</button></div>
      <div class="fields filters"><label class="field">Status<select bind:value={loanStatus}><option value="out">Checked out</option><option value="overdue">Overdue</option><option value="all">All records</option><option value="returned">Returned</option><option value="lost">Lost</option><option value="voided">Voided</option></select></label><label class="field">Filter by class<select bind:value={loanClass}><option value="">All classes</option>{#each historyClasses as [id,n] (id)}<option value={id}>{n}</option>{/each}</select></label></div>
      {#if history.length}<div class="table-wrap"><table><thead><tr><th>Item</th><th>Student / class</th><th>Checked out</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {#each history as l (l.id)}<tr><td><strong>{name(l.category,l.label)}</strong></td><td>{l.studentName}<span class="muted small block">{l.className}</span></td><td>{dateTime(l.issuedAt)}</td><td>{l.due||'—'}</td><td><span class="badge" class:warn={status(l)==='overdue'}>{status(l)}</span>{#if l.closedAt}<span class="muted small block">{dateTime(l.closedAt)}</span>{/if}</td><td>{#if !l.outcome}<div class="actions"><button class="btn btn-small" disabled={busy} onclick={()=>close(l,'returned')}>Return</button><button class="btn btn-small" disabled={busy} onclick={()=>close(l,'lost')}>Lost</button><button class="btn btn-small btn-quiet" disabled={busy} onclick={()=>close(l,'voided')}>Void</button></div>{:else}—{/if}</td></tr>{/each}
      </tbody></table></div>{:else}<p class="empty">No matching checkouts.</p>{/if}
    </section>
    <section class="card">
      <div><h2>Equipment list</h2><p class="muted small">Available, checked-out and retired items. Restore retired equipment if it is found or repaired.</p></div>
      <div class="fields filters"><label class="field">Category<select bind:value={itemFilter}><option value="">All categories</option>{#each categories as c}<option value={c}>{c}</option>{/each}</select></label><label class="field">Search items<input bind:value={search} placeholder="Item name or number"/></label></div>
      <label class="check"><input type="checkbox" bind:checked={showRetired}/> Include retired items</label>
      {#if matches.length}<div class="table-wrap"><table><thead><tr><th>Category</th><th>Label</th><th>Status</th><th>Action</th></tr></thead><tbody>{#each [...matches].sort((a,b)=>name(a.category,a.label).localeCompare(name(b.category,b.label),undefined,{numeric:true})) as i (i.id)}{@const loan=open.find(l=>l.itemId===i.id)}<tr><td>{i.category}</td><td><strong>{i.label}</strong></td><td>{i.retired?'Retired':loan?'Checked out to '+loan.studentName:'Available'}</td><td>{#if !loan}<button class="btn btn-small" disabled={busy} onclick={()=>{if(i.retired||confirm('Retire this item? Its checkout history will be kept.'))void write(d=>setRetired(d,i.id,!i.retired),i.retired?'Item restored.':'Item retired.');}}>{i.retired?'Restore':'Retire'}</button>{:else}—{/if}</td></tr>{/each}</tbody></table></div>{:else}<p class="empty">No items match. Add equipment above.</p>{/if}
    </section>
  {:else if !error}<p>Loading equipment records…</p>{/if}
</div>
<style>
  .wide{max-width:1250px;}
  .summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;}
  .metric{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:16px;display:grid;gap:6px;}.metric span{color:var(--muted);font-size:13px;font-weight:700;}.metric strong{font-size:30px;line-height:1;font-variant-numeric:tabular-nums;}.available strong{color:var(--accent);}.late strong{color:var(--warn);}
  .forms{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start;}
  .fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}.filters{max-width:620px;}
  .actions{display:flex;gap:6px;flex-wrap:wrap;}.block{display:block;}.table-wrap{overflow:auto;}.badge{text-transform:capitalize;}textarea{width:100%;resize:vertical;}
  @media(max-width:760px){.forms{grid-template-columns:1fr}.summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>
