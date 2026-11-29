import React,{useEffect,useId,useRef} from 'react';
import {FileText,X,Search} from '../lib/icons.jsx';

export const Loading=({text='Cargando información...'})=><div className="loading" role="status" aria-live="polite"><span className="spinner" aria-hidden="true"/>{text}</div>;
export const Empty=({icon:Icon=FileText,title='No hay información todavía',text='',action})=><div className="empty"><div className="icon-chip"><Icon size={23}/></div><h3>{title}</h3><p>{text}</p>{action}</div>;
export function Modal({title,children,onClose,actions}){
 const dialogRef=useRef(null),id=useId();
 useEffect(()=>{
  const previous=document.activeElement;
  const dialog=dialogRef.current;
  const focusable=()=>[...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), textarea:not(:disabled), select:not(:disabled), a[href]')].filter(el=>el.getClientRects().length);
  const first=focusable()[0];first?.focus();
  function keyboard(e){if(e.key==='Escape'){e.preventDefault();onClose?.();return;}
   if(e.key!=='Tab')return;const list=focusable();if(!list.length)return;const f=list[0],l=list.at(-1);
   if(e.shiftKey&&document.activeElement===f){e.preventDefault();l.focus();}
   else if(!e.shiftKey&&document.activeElement===l){e.preventDefault();f.focus();}
  }
  document.addEventListener('keydown',keyboard);
  return()=>{document.removeEventListener('keydown',keyboard);previous?.focus?.();};
 },[]);
 return <div className="modal-overlay" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose?.();}}>
  <section ref={dialogRef} className="modal" role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}>
    <header className="modal-head"><h2 id={id}>{title}</h2><button type="button" className="icon-button" onClick={onClose} aria-label="Cerrar ventana"><X size={19}/></button></header>
    {children}{actions&&<div className="modal-actions">{actions}</div>}
  </section>
 </div>;
}
export const SearchInput=({value,onChange,placeholder='Buscar...'})=><div className="search-wrap"><Search size={18}/><input type="search" className="input" value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} aria-label="Buscar"/></div>;
export const dateLabel=value=>{if(!value)return '—';const d=new Date(value);return Number.isNaN(d.getTime())?'—':new Intl.DateTimeFormat('es-PE',{year:'numeric',month:'short',day:'numeric'}).format(d);};
export const getInitials=u=>((u?.nombres?.[0]||'')+(u?.apellidos?.[0]||'')).toUpperCase()||'US';
