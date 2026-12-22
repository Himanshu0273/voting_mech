'use client'
import {useCallback,useEffect,useState,FormEvent} from 'react'
import {Award, LayoutDashboard, Vote, History, Settings, LogOut, Trophy, ArrowRight, Check, ShieldCheck, Menu, X, Users, Plus, Lock, CalendarDays, Sparkles, ChevronRight} from 'lucide-react'
import {api,post,Member,Round,Results,Candidate} from '../lib/api'

type Show = {round:Round;results:Results}
type Tab = 'Overview'|'Voting room'|'Winners archive'|'Administration'
const initials = (name:string) => name.split(' ').map(s=>s[0]).slice(0,2).join('').toUpperCase()
const date = (s:string|null) => s ? new Date(s).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}) : '—'
function Emblem(){
 return <svg viewBox="0 0 180 180" className="emblem" aria-hidden="true"><defs><linearGradient id="metal" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#f7e4a6"/><stop offset=".5" stopColor="#c69b4c"/><stop offset="1" stopColor="#8f672c"/></linearGradient></defs><g fill="none" stroke="url(#metal)" strokeWidth="2"><circle cx="90" cy="90" r="76"/><circle cx="90" cy="90" r="69" strokeDasharray="2 5"/><path d="M56 120 Q27 98 40 62 M124 120 Q153 98 140 62"/></g><g fill="url(#metal)">{Array.from({length:7},(_,i)=><g key={i}><ellipse cx={40+i*i*.36} cy={70+i*7.3} rx="3.4" ry="8" transform={`rotate(${-36-i*5} ${40+i*i*.36} ${70+i*7.3})`}/><ellipse cx={140-i*i*.36} cy={70+i*7.3} rx="3.4" ry="8" transform={`rotate(${36+i*5} ${140-i*i*.36} ${70+i*7.3})`}/></g>)}<path d="M67 55 H113 L108 86 Q105 101 94 105 V116 H108 V122 H72 V116 H86 V105 Q75 101 72 86Z"/><path d="M67 60 H54 Q52 87 74 90 L73 84 Q60 82 60 66 H68Z M113 60 H126 Q128 87 106 90 L107 84 Q120 82 120 66 H112Z"/><path d="M90 37 l2 5 6 1-5 3 1 6-4-4-5 4 1-6-4-3 6-1Z"/></g></svg>
}
function Avatar({name,index=0}:{name:string;index?:number}){return <span className={`avatar tone${index%4}`}>{initials(name)}</span>}
export default function Home(){
 const [today,setToday]=useState('')
 const [member,setMember]=useState<Member|null>(null), [rounds,setRounds]=useState<Round[]>([]), [shows,setShows]=useState<Show[]>([])
 const [tab,setTab]=useState<Tab>('Overview'),[error,setError]=useState(''),[ready,setReady]=useState(false),[menu,setMenu]=useState(false),[loginOpen,setLoginOpen]=useState(false)
 const [members,setMembers]=useState<Member[]>([]),[submitted,setSubmitted]=useState<Record<number,boolean>>({})
 const refresh=useCallback(async (m:Member|null)=>{
   const s=await api<Show[]>('/showcase'); setShows(s)
   if(m){const r=await api<Round[]>('/rounds');setRounds(r)
    const votes=await Promise.all(r.filter(x=>x.status==='open').map(async x=>[x.id,(await api<{submitted:boolean}>(`/rounds/${x.id}/my-ballot`)).submitted] as const))
    setSubmitted(Object.fromEntries(votes))
    if(m.admin) setMembers(await api<Member[]>('/members'))
   }else setRounds([])
 },[])
 useEffect(()=>{setToday(new Date().toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'}))},[])
 useEffect(()=>{let alive=true; (async()=>{try{let m:Member|null=null
   if(sessionStorage.getItem('awards_token')){try{m=await api<Member>('/auth/me')}catch{sessionStorage.removeItem('awards_token')}}
   if(alive){setMember(m);await refresh(m)}
 }catch(e){if(alive)setError((e as Error).message)}finally{if(alive)setReady(true)}})();return()=>{alive=false}},[refresh])
 async function login(e:FormEvent<HTMLFormElement>){e.preventDefault();setError('');const f=new FormData(e.currentTarget)
  try{const body=new URLSearchParams({username:String(f.get('email')),password:String(f.get('password'))})
   const res=await api<{access_token:string;member:Member}>('/auth/login',{method:'POST',body})
   sessionStorage.setItem('awards_token',res.access_token);setMember(res.member);setLoginOpen(false);await refresh(res.member)
  }catch(e){setError((e as Error).message)}}
 function logout(){sessionStorage.removeItem('awards_token');setMember(null);setTab('Overview');setLoginOpen(false);refresh(null).catch(e=>setError(e.message))}
 function go(t:Tab){setTab(t);setMenu(false);setError('');if((t==='Voting room'||t==='Administration')&&!member)setLoginOpen(true)}
 const open=rounds.filter(r=>r.status==='open')
 const latest=shows[0]
 const nav:[Tab,typeof LayoutDashboard][]=[['Overview',LayoutDashboard],['Voting room',Vote],['Winners archive',History],...(member?.admin?[['Administration',Settings] as [Tab,typeof LayoutDashboard]]:[])]
 async function changed(){if(member)await refresh(member)}
 return <div className="shell">
  <aside className={`sidebar ${menu?'visible':''}`}>
   <div className="brand"><div className="brandmark"><Award size={27}/></div><div><strong>The Gavel</strong><small>TOASTMASTERS CLUB</small></div></div>
   <div className="navlabel">CLUB SPACE</div>
   <nav>{nav.map(([label,Icon])=><button key={label} className={tab===label?'nav active':'nav'} onClick={()=>go(label)}><Icon size={19}/>{label}{tab===label&&<span className="navdot"/>}</button>)}</nav>
   <div className="sidebottom"><div className="sidequote"><Sparkles size={17}/><p>Celebrate the voices<br/>that inspire us.</p></div>
   {member?<button className="account" onClick={logout}><Avatar name={member.name}/><span><b>{member.name}</b><small>{member.admin?'Club admin':'Club member'} · Sign out</small></span><LogOut size={17}/></button>:<button className="account" onClick={()=>{setError('');setLoginOpen(true)}}><span className="avatar tone0"><ShieldCheck size={19}/></span><span><b>Member sign in</b><small>Access your ballot</small></span><ArrowRight size={17}/></button>}</div>
  </aside>
  <main className="main">
   <header className="topbar"><button className="mobilemenu" onClick={()=>setMenu(!menu)} aria-label="Toggle navigation">{menu?<X/>:<Menu/>}</button><div className="breadcrumb">Club space <ChevronRight size={14}/> <b>{tab}</b></div><div className="topright"><CalendarDays size={16}/>{today}</div></header>
   <div className="content">
   {error&&<div className="alert" role="alert">{error}</div>}
   {tab==='Overview'&&<>
    <div className="eyebrow"><span className="goldline"/> CLUB RECOGNITION</div>
    <h1>Awards dashboard</h1><p className="intro">Celebrate excellence in speaking and evaluation, every week.</p>
    <section className="hero">
      <div className="heroart"><div className="orbital o1"/><div className="orbital o2"/><Emblem/></div>
      <div className="herotext"><div className="heroeyebrow"><Sparkles size={15}/> WEEKLY RECOGNITION</div>
       <h2>{latest?(latest.round.kind==='weekly'?'Weekly award winners':'Championship winners'):'The weekly awards'}</h2>
       <p>{latest?(['speaker','evaluator'] as const).map(c=>`${c==='speaker'?'Speaker':'Evaluator'} · ${latest.results[c].winners.map(w=>w.name).join(' / ')||'No winner'}`).join('   |   '):'A celebration of the voices and insights that move our club forward.'}</p>
       <button className="goldbutton" onClick={()=>go(latest?'Winners archive':'Voting room')}>{latest?'Explore winners':'Enter voting room'} <ArrowRight size={17}/></button>
      </div>
    </section>
    <div className="sectionhead"><div><div className="eyebrow"><span className="goldline"/> THE BALLOT</div><h2>Voting room</h2></div><span className={open.length?'pill live':'pill'}><i/>{open.length?'Voting open':'No active ballot'}</span></div>
    {open.length?open.map(r=><div className="panel preview" key={r.id}><div className="iconbox"><Vote size={24}/></div><div className="grow"><h3>{r.title}</h3><p>{r.candidates.filter(c=>c.category==='speaker').length} speakers · {r.candidates.filter(c=>c.category==='evaluator').length} evaluators</p></div><button className="outline" onClick={()=>go('Voting room')}>{submitted[r.id]?'View ballot':'Open ballot'} <ArrowRight size={16}/></button></div>):<div className="panel empty"> {ready?'There are no open ballots right now.':'Loading club activity…'}</div>}
    <div className="sectionhead"><div><div className="eyebrow"><span className="goldline"/> HALL OF HONOUR</div><h2>Latest winners</h2></div><button className="textbutton" onClick={()=>go('Winners archive')}>View archive <ArrowRight size={16}/></button></div>
    {latest?<WinnerCards show={latest}/>:<div className="winnergrid">{(['speaker','evaluator'] as const).map((c,i)=><div className="panel winner" key={c}><div className="medal"><Trophy size={21}/></div><div><div className="cardlabel">BEST {c.toUpperCase()}</div><h3>Awaiting results</h3><p>Winners appear after voting closes</p></div></div>)}</div>}
   </>}
   {tab==='Voting room'&&<><div className="eyebrow"><span className="goldline"/> MEMBER BALLOT</div><h1>Voting room</h1><p className="intro">Choose one speaker and one evaluator for each open round.</p>
    {!member?<button className="goldbutton" onClick={()=>setLoginOpen(true)}>Sign in to vote <ArrowRight size={16}/></button>:open.length?open.map(r=><BallotForm key={r.id} round={r} submitted={!!submitted[r.id]} onDone={changed}/>):<div className="panel empty">No voting rounds are open.</div>}</>}
   {tab==='Winners archive'&&<><div className="eyebrow"><span className="goldline"/> HALL OF HONOUR</div><h1>Winners archive</h1><p className="intro">A record of weekly and championship results.</p>
    {shows.length?shows.map(s=><section className="archive" key={s.round.id}><div className="sectionhead"><h2>{s.round.title}</h2><span className="pill">{date(s.round.closed_at)}</span></div><WinnerCards show={s}/></section>):<div className="panel empty">No completed rounds yet.</div>}</>}
   {tab==='Administration'&&member?.admin&&<Admin rounds={rounds} members={members} onDone={changed}/>}
   </div>
  </main>
  {loginOpen&&<div className="overlay" onClick={()=>setLoginOpen(false)}><form className="dialog" onClick={e=>e.stopPropagation()} onSubmit={login}><button type="button" className="close" onClick={()=>setLoginOpen(false)} aria-label="Close"><X size={20}/></button><div className="iconbox"><ShieldCheck/></div><h2>Member sign in</h2><p>Use your club account to access voting.</p>{error&&<div className="alert">{error}</div>}<label>Email<input name="email" type="email" required autoComplete="username"/></label><label>Password<input name="password" type="password" required autoComplete="current-password"/></label><button className="goldbutton">Sign in <ArrowRight size={16}/></button></form></div>}
 </div>
}
function WinnerCards({show}:{show:Show}){return <div className="winnergrid">{(['speaker','evaluator'] as const).map((c,i)=><div className="panel winner" key={c}><div className="medal"><Trophy size={21}/></div><div><div className="cardlabel">BEST {c.toUpperCase()}</div><h3>{show.results[c].winners.map(w=>w.name).join(' · ')||'No votes cast'}</h3><p>{show.round.title} · {date(show.round.closed_at)}</p></div></div>)}</div>}
function BallotForm({round,submitted,onDone}:{round:Round;submitted:boolean;onDone:()=>Promise<void>}){
 const [choices,setChoices]=useState<Record<string,number>>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false)
 async function submit(e:FormEvent){e.preventDefault();setBusy(true);try{await api(`/rounds/${round.id}/ballot`,post({speaker_id:choices.speaker,evaluator_id:choices.evaluator}));await onDone()}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 return <form className="panel ballot" onSubmit={submit}><h2>{round.title}</h2>{submitted?<div className="success"><Check size={19}/> Your ballot has been submitted.</div>:<>
 {(['speaker','evaluator'] as const).map(cat=><fieldset key={cat}><legend>Best {cat}</legend><div className="choices">{round.candidates.filter(c=>c.category===cat).map((c,i)=><button type="button" key={c.id} className={choices[cat]===c.id?'choice selected':'choice'} onClick={()=>setChoices({...choices,[cat]:c.id})}><Avatar name={c.name} index={i}/>{c.name}{choices[cat]===c.id&&<Check size={16}/>}</button>)}</div></fieldset>)}
 <p className="privacy"><Lock size={15}/> Your selections are hidden from members. Admins can review individual ballots after closure.</p>{error&&<div className="alert">{error}</div>}<button className="goldbutton" disabled={!choices.speaker||!choices.evaluator||busy}>Submit ballot <ArrowRight size={16}/></button></>}</form>
}
function Admin({rounds,members,onDone}:{rounds:Round[];members:Member[];onDone:()=>Promise<void>}){
 const [error,setError]=useState(''),[audit,setAudit]=useState<{voter_id:number;speaker_id:number;evaluator_id:number}[]|null>(null),[auditRound,setAuditRound]=useState<Round|null>(null)
 const [title,setTitle]=useState(''),[kind,setKind]=useState<'weekly'|'championship'>('weekly'),[selected,setSelected]=useState<Record<string,number[]>>({speaker:[],evaluator:[]}),[editing,setEditing]=useState<number|null>(null)
 async function run(action:()=>Promise<void>){setError('');try{await action()}catch(e){setError((e as Error).message)}}
 async function saveRound(e:FormEvent){e.preventDefault();await run(async()=>{
  const candidates=(['speaker','evaluator'] as const).flatMap(category=>selected[category].map(member_id=>({member_id,category})))
  const data={title,kind,candidates}
  if(editing)await api(`/rounds/${editing}`,{method:'PATCH',body:JSON.stringify(data)})
  else await api('/rounds',post(data))
  setTitle('');setKind('weekly');setSelected({speaker:[],evaluator:[]});setEditing(null);await onDone()
 })}
 function toggle(cat:string,id:number){setSelected(prev=>({...prev,[cat]:prev[cat].includes(id)?prev[cat].filter(x=>x!==id):[...prev[cat],id]}))}
 function edit(r:Round){setEditing(r.id);setTitle(r.title);setKind(r.kind);setSelected({speaker:r.candidates.filter(c=>c.category==='speaker').map(c=>c.member_id),evaluator:r.candidates.filter(c=>c.category==='evaluator').map(c=>c.member_id)});window.scrollTo({top:0,behavior:'smooth'})}
 return <><div className="eyebrow"><span className="goldline"/> CLUB MANAGEMENT</div><h1>Administration</h1><p className="intro">Manage members, rounds and closed-ballot records.</p>
 {error&&<div className="alert">{error}</div>}
 <form className="panel adminform" onSubmit={saveRound}><h2>{editing?'Edit draft':'Create a round'}</h2>
 <label>Round title<input value={title} onChange={e=>setTitle(e.target.value)} required maxLength={160} placeholder="e.g. Week 12 Awards"/></label>
 <label>Round type<select value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="weekly">Weekly</option><option value="championship">Championship</option></select></label>
 {kind==='championship'&&<button type="button" className="outline" onClick={()=>run(async()=>{const q=await api<{rounds:number;candidates:Record<string,number[]>}>('/championship/qualifiers');if(q.rounds<5){setError('Five closed weekly rounds are required for suggestions.');return}setSelected(q.candidates)})}>Suggest recent weekly winners</button>}
 {(['speaker','evaluator'] as const).map(cat=><fieldset key={cat}><legend>Choose {cat} candidates</legend><div className="checks">{members.filter(m=>m.active).map(m=><label key={m.id}><input type="checkbox" checked={selected[cat].includes(m.id)} onChange={()=>toggle(cat,m.id)}/>{m.name}</label>)}</div></fieldset>)}
 <button className="goldbutton" disabled={!selected.speaker.length||!selected.evaluator.length}>{editing?'Save draft':'Create draft'} <Plus size={16}/></button>
 {editing&&<button type="button" className="textbutton" onClick={()=>{setEditing(null);setTitle('');setKind('weekly');setSelected({speaker:[],evaluator:[]})}}>Cancel edit</button>}</form>
 <div className="sectionhead"><h2>Rounds</h2></div>
 {rounds.map(r=><div className="panel preview" key={r.id}><div className="grow"><h3>{r.title}</h3><p>{r.kind} · {r.status}</p></div>
 {r.status==='draft'&&<><button className="outline" onClick={()=>edit(r)}>Edit</button><button className="outline" onClick={()=>run(async()=>{await api(`/rounds/${r.id}/open`,post());await onDone()})}>Open</button></>}
 {r.status==='open'&&<button className="outline" onClick={()=>run(async()=>{if(!window.confirm('Close voting? This publishes results and cannot be undone.'))return;await api(`/rounds/${r.id}/close`,post());await onDone()})}>Close voting</button>}
 {r.status==='closed'&&<button className="outline" onClick={()=>run(async()=>{setAudit(await api(`/rounds/${r.id}/audit`));setAuditRound(r)})}>View audit</button>}</div>)}
 {audit&&auditRound&&<div className="panel adminform"><h2>Ballot audit · {auditRound.title}</h2><p>Private admin record</p>{audit.map((b,i)=><p key={i}>{members.find(m=>m.id===b.voter_id)?.name} → {auditRound.candidates.find(c=>c.id===b.speaker_id)?.name} (speaker), {auditRound.candidates.find(c=>c.id===b.evaluator_id)?.name} (evaluator)</p>)}<button className="outline" onClick={()=>setAudit(null)}>Hide audit</button></div>}
 <div className="sectionhead"><h2>Member roster</h2><Users size={20}/></div>
 <form className="panel adminform" onSubmit={e=>{e.preventDefault();const form=e.currentTarget;const f=new FormData(form);run(async()=>{await api('/members',post({name:f.get('name'),email:f.get('email'),password:f.get('password'),admin:f.get('admin')==='on'}));form.reset();await onDone()})}}>
 <h3>Add member</h3><label>Name<input name="name" required/></label><label>Email<input name="email" type="email" required/></label><label>Temporary password<input name="password" type="password" minLength={10} required autoComplete="new-password"/></label><label className="inline"><input name="admin" type="checkbox"/>Admin access</label><button className="goldbutton">Add member</button>
 </form>
 {members.map(m=><div className="panel preview" key={m.id}><Avatar name={m.name}/><div className="grow"><h3>{m.name}</h3><p>{m.email} · {m.admin?'Admin':'Member'} · {m.active?'Active':'Inactive'}</p></div><button className="outline" onClick={()=>run(async()=>{await api(`/members/${m.id}`,{method:'PATCH',body:JSON.stringify({active:!m.active})});await onDone()})}>{m.active?'Deactivate':'Activate'}</button></div>)}
 </>
}
