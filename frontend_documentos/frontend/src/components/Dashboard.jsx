import React,{useEffect,useState} from 'react';
import {Plus,FileText,Library,FileClock,ArrowUpRight,ArrowRight,Sparkles,FolderOpen,Clock3} from '../lib/icons.jsx';
import { api } from '../lib/api.js';
import {Empty,Loading,dateLabel} from './UI.jsx';
export default function Dashboard({navigate,reload,notify}){
  const [docs,setDocs]=useState([]);const [templates,setTemplates]=useState([]);const [loading,setLoading]=useState(true);
  useEffect(()=>{setLoading(true);Promise.all([api.docs(),api.templates()]).then(([d,p])=>{setDocs(d);setTemplates(p);}).catch(e=>notify(e.message,'error')).finally(()=>setLoading(false));},[reload]);
  if(loading)return <Loading/>;
  const total=docs.filter(d=>d.estado==='guardado').length;
  const drafts=docs.filter(d=>d.estado==='borrador'||d.tiene_cambios_pendientes).length;
  return <>
    <div className="page-heading"><div><h1 className="page-title">Dashboard</h1><p className="page-subtitle">Plataforma para la gestión y generación de documentos asistida por IA.</p></div><button className="btn btn-primary" onClick={()=>navigate('plantillas')}>Nuevo documento <Plus size={17}/></button></div>
    <div className="stats-grid">
      {[{title:'Documentos guardados',count:total,icon:FileText,click:'documentos'},{title:'Plantillas disponibles',count:templates.length,icon:Library,click:'plantillas'},{title:'Borradores',count:drafts,icon:FileClock,click:'borradores'}].map(s=><button key={s.title} onClick={()=>navigate(s.click)} className="card stat" style={{textAlign:'left',cursor:'pointer'}}><div className="stat-label">{s.title}</div><div className="stat-value">{String(s.count).padStart(2,'0')}</div><div className="stat-icon"><s.icon size={19}/></div></button>)}
    </div>
    <section className="card" style={{padding:22,marginBottom:32,display:'flex',alignItems:'center',justifyContent:'space-between',gap:18,flexWrap:'wrap'}}>
      <div className="row" style={{alignItems:'flex-start',gap:14}}><span className="icon-chip"><Sparkles size={20}/></span><div><h2 style={{fontSize:18,margin:'0 0 5px'}}>Chat con Gemini</h2><p className="muted" style={{fontSize:13,margin:0}}>Pide ayuda o menciona el documento que necesitas. Gemini detectará una plantilla y abrirá un borrador automáticamente.</p></div></div>
      <button className="btn btn-brand" onClick={()=>navigate('chat')}>Abrir chat <ArrowRight size={15}/></button>
    </section>
    <div className="row-between" style={{marginBottom:17}}><h2 style={{fontSize:20,margin:0}}>Plantillas populares</h2><button onClick={()=>navigate('plantillas')} className="btn btn-ghost btn-sm">Ver todas <ArrowRight size={15}/></button></div>
    {templates.length?<div className="dash-grid">{templates.slice(0,3).map(t=><div key={t.id_plantilla} className="card dash-template"><div className="row-between"><div className="icon-chip"><FileText size={18}/></div><button className="icon-button" title={'Usar '+t.nombre} onClick={()=>navigate('plantillas')}><ArrowUpRight size={18}/></button></div><h3>{t.nombre}</h3><p>{t.descripcion||'Crea y personaliza un documento con esta plantilla.'}</p><div className="dash-template-footer"><span>{t.tipo_documento}</span><button className="btn btn-ghost btn-sm" style={{color:'var(--brand)'}} onClick={()=>navigate('plantillas')}>Usar plantilla →</button></div></div>)}</div>
     :<div className="card"><Empty icon={Library} title="Aún no hay plantillas" text="Un administrador puede crear la primera plantilla desde Administración." action={<button onClick={()=>navigate('plantillas')} className="btn btn-outline">Ver biblioteca</button>}/></div>}
    <div className="dashboard-bottom"><section className="card"><div className="row-between" style={{marginBottom:10}}><h2 style={{fontSize:17,margin:0}}>Actividad reciente</h2><Clock3 size={17} color="#919191"/></div>{docs.length?<div className="recent-list">{docs.slice(0,5).map(d=><div key={d.id_documento} className="recent-item"><div className="icon-chip"><FileText size={17}/></div><div className="meta"><strong>{d.nombre}</strong><small>Actualizado {dateLabel(d.fecha_actualizacion)}</small></div><span className={'tag '+(d.estado==='guardado'?'tag-success':'tag-warning')}>{d.estado}</span><button className="icon-button" title={'Abrir '+d.nombre} onClick={()=>navigate('editor',d.id_documento)}><ArrowUpRight size={16}/></button></div>)}</div>:<p className="muted" style={{fontSize:13}}>Aquí aparecerán tus últimos documentos.</p>}</section>
    <section className="card" style={{background:'linear-gradient(145deg,#f2f2f1,white)'}}><div className="icon-chip" style={{marginBottom:16}}><Sparkles size={19}/></div><h2 style={{fontSize:20}}>Tu próximo documento empieza aquí</h2><p className="muted" style={{fontSize:13}}>Elige una plantilla, completa los datos y crea tu propio documento con asistencia de IA.</p><button className="btn btn-brand" onClick={()=>navigate('plantillas')}>Explorar plantillas <ArrowRight size={15}/></button></section></div>
  </>;
}
