import {useEffect,useState} from 'react';
import {M3Button,M3TextField} from '../../components/material/core';
import {navigatePreview} from '../access/navigation';
import {reviewFields as fields} from './reviewFields';
type Version={version:number;state:'draft'|'final';at:string;content:Record<string,string>};
type DemoCase={id:string;initials:string;age:number;reaction:string;medicine:string;versions:Version[]};
const initialCases:DemoCase[]=[
 {id:'DEMO-ADR-001',initials:'FX',age:32,reaction:'Itching and red skin patches',medicine:'DEMO-MED-A',versions:[]},
 {id:'DEMO-ADR-002',initials:'TZ',age:45,reaction:'Skin rash and dizziness',medicine:'DEMO-MED-B',versions:[]},
 {id:'DEMO-ADR-003',initials:'LM',age:28,reaction:'Nausea',medicine:'DEMO-MED-C',versions:[]},
 {id:'DEMO-ADR-004',initials:'QR',age:36,reaction:'Fictional skin irritation',medicine:'DEMO-MED-D',versions:[{version:1,state:'draft',at:'2026-11-14T08:00:00+05:30',content:{clinicalAssessment:'Fictional draft for interface testing only.',causality:'Not assessed'}}]},
 {id:'DEMO-ADR-005',initials:'UV',age:41,reaction:'Fictional nausea',medicine:'DEMO-MED-E',versions:[{version:1,state:'final',at:'2026-11-14T08:30:00+05:30',content:Object.fromEntries(fields.map(([key])=>[key,key==='causality'?'Not assessed':'Synthetic interface example only; no clinical conclusion.']))}]},
];
export function DemoReviewWorkspace(){
 const [cases,setCases]=useState(initialCases),[tab,setTab]=useState<'new'|'draft'|'final'>('new'),[selected,setSelected]=useState(''),[content,setContent]=useState<Record<string,string>>({}),[message,setMessage]=useState(''),[confirming,setConfirming]=useState(false),[dirty,setDirty]=useState(false);
 useEffect(()=>{const guard=(e:Event)=>{if(dirty&&!window.confirm('Leave unsaved simulation changes?'))e.preventDefault();};const unload=(e:BeforeUnloadEvent)=>{if(dirty){e.preventDefault();e.returnValue='';}};window.addEventListener('apip:before-navigate',guard);window.addEventListener('beforeunload',unload);return()=>{window.removeEventListener('apip:before-navigate',guard);window.removeEventListener('beforeunload',unload);};},[dirty]);
 const item=cases.find(c=>c.id===selected),last=item?.versions.at(-1),final=last?.state==='final';
 const visible=cases.filter(c=>(c.versions.at(-1)?.state??'new')===tab);
 function open(c:DemoCase){if(dirty&&!window.confirm('Discard unsaved simulation changes?'))return;setSelected(c.id);setContent({...c.versions.at(-1)?.content});setDirty(false);setMessage('');setConfirming(false);}
 function save(state:'draft'|'final'){
  if(!item||final)return;
  if(state==='final'&&['clinicalAssessment','medicineVerification','seriousness','outcome','causality','causalityReasoning'].some(k=>!content[k]?.trim())){setMessage('Complete the required assessment, medicine verification, seriousness, outcome, causality and reasoning fields.');return;}
  const version:Version={version:(last?.version??0)+1,state,at:new Date().toISOString(),content:{...content}};
  setCases(old=>old.map(c=>c.id===item.id?{...c,versions:[...c.versions,version]}:c));setDirty(false);setConfirming(false);setMessage('Simulation only — not saved to the patient database');
 }
 return <section className="specialist-workspace demo-review" aria-labelledby="demo-title">
 <M3Button variant="text" onClick={()=>{if(!dirty||window.confirm('Discard unsaved simulation changes?'))navigatePreview('/specialist/home');}}>Return to specialist dashboard</M3Button>
 <h1 id="demo-title">Patient ADR Review Workspace</h1>
 <p>Review fictional patient reports, examine their information and explore professional assessment workflows.</p>
 <div className="specialist-notice" role="note"><strong>Verification Pending — Demo Access</strong><p>Fictional fixtures only · Simulation only — not saved to the patient database. No live review permission, patient connection or archive. Refresh clears all simulated changes.</p></div>
 {item?<>
 <M3Button variant="text" onClick={()=>{if(!dirty||window.confirm('Discard unsaved simulation changes?')){setSelected('');setDirty(false);}}}>Back to demo reports</M3Button>
 <h2>{item.id} · Patient-finalized version 1</h2>
 <div className="demo-report-grid"><section className="specialist-profile"><h2>Read-only fictional patient report</h2><dl>{Object.entries({'Patient initials':item.initials,'Fictional age':item.age,'Reaction':item.reaction,'Start date':'13 November 2026','Stop date':'Unknown','Suspected medication':item.medicine,'Dose / route / frequency':'Unknown — not supplied','Seriousness':'Unknown — reporter not assessed','Outcome':'Unknown','Relevant history':'Not supplied','Original version':'1 · finalized 14 November 2026'}).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><h3>Patient-provided narrative</h3><p>Fictional {item.initials} reported {item.reaction.toLowerCase()} after taking {item.medicine}. This is invented demonstration text, not causality evidence.</p></section>
 <aside className="specialist-profile"><h2>Original report preview</h2><p>No PDF fixture is generated for this demo case. No PDF is archived or downloaded. The authorized live workspace retains the original PvPI viewer.</p></aside></div>
 <section className="specialist-profile"><h2>Messages &amp; Activity</h2><p>Simulated chronological conversation for {item.id}; not a live patient messaging service.</p><ol className="demo-message-thread" tabIndex={0} aria-label={'Simulated messages for '+item.id}>
 {[
 ['System','09:00','Fictional report version 1 finalized.'],
 ['Patient','09:05',`I noticed ${item.reaction.toLowerCase()} after taking ${item.medicine}.`],
 ['Specialist','09:10','Thank you for reporting this. Could you clarify when the reaction began?'],
 ['Patient','09:15','About three hours after the second dose. This timing is a simulated message, not a change to the finalized report.'],
 ['Specialist','09:20','Thank you. I will record that information in the fictional assessment.'],
 ].map(([role,time,text])=><li className={'demo-message demo-message-'+role.toLowerCase()} key={time}><strong>{role} · Simulated</strong><time dateTime={'2026-11-14T'+time+':00+05:30'}>14 Nov · {time} IST</time><p>{text}</p></li>)}
 </ol></section>
 <section className="specialist-profile"><h2>{final?'Finalized simulation — read only':'Simulated professional assessment'}</h2><p>Human-entered demonstration only; patient answers cannot be edited. Reviewer: Fictional Demo Reviewer. No automated conclusions.</p>
 <div className="specialist-fields">{fields.map(([key,label])=><M3TextField key={key} label={label} type="textarea" maxLength={4000} value={content[key]??''} readOnly={final} disabled={final} onChange={e=>{setContent(old=>({...old,[key]:e.target.value}));setDirty(true);}}/>)}</div>
 {message&&<p role="status">{message}</p>}
 {!final&&<div className="specialist-actions"><M3Button onClick={()=>save('draft')}>Save simulated draft</M3Button><M3Button variant="outlined" onClick={()=>setConfirming(true)}>Finalize simulation</M3Button></div>}
 {confirming&&<section aria-label="Confirm simulated finalization"><p>Finalize this fictional version? It becomes read-only within this session. Nothing is submitted or stored in the patient database.</p><M3Button onClick={()=>save('final')}>Confirm simulated finalization</M3Button><M3Button variant="text" onClick={()=>setConfirming(false)}>Cancel</M3Button></section>}
 <details><summary>Simulation version history ({item.versions.length})</summary>{item.versions.map(v=><details key={v.version}><summary>Version {v.version} · {v.state} · {new Date(v.at).toLocaleString()}</summary><dl>{fields.map(([key,label])=><div key={key}><dt>{label}</dt><dd>{v.content[key]||'Not recorded'}</dd></div>)}</dl></details>)}</details>
 </section>
 </>:<>
 <div className="specialist-nav" role="group" aria-label="Fictional review stages">{([['new','New Patient Reports'],['draft','Reviews in Progress'],['final','Completed Reviews']] as const).map(([key,label])=><M3Button key={key} variant={tab===key?'filled':'outlined'} onClick={()=>setTab(key)}>{label} ({cases.filter(c=>(c.versions.at(-1)?.state??'new')===key).length})</M3Button>)}</div>
 {!visible.length?<p>No fictional cases in this stage.</p>:visible.map(c=><article className="specialist-profile review-report-row" key={c.id}><h2>{c.id}</h2><p>Fictional {c.initials} · age {c.age} · {c.reaction} · {c.medicine}</p><p>Patient finalized: 14 Nov 2026 · Original revision 1</p><p>{c.versions.at(-1)?`${c.versions.at(-1)!.state} · Assessment version ${c.versions.at(-1)!.version} · Updated ${new Date(c.versions.at(-1)!.at).toLocaleString()} · Fictional Demo Reviewer`:'Awaiting simulated assignment'}</p>{c.versions.at(-1)?.state==='draft'&&<p>Assessment fields recorded: {fields.filter(([k])=>c.versions.at(-1)!.content[k]?.trim()).length} of {fields.length}</p>}{c.versions.at(-1)?.state==='final'&&<p>Demo PDF not generated; no archive file exists.</p>}<M3Button onClick={()=>open(c)}>{tab==='final'?'View Assessment':tab==='draft'?'Continue Review':'View Report'}</M3Button></article>)}
 </>}
 </section>;
}
