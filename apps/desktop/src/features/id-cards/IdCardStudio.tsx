import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { ArrowDownToLine, BookOpen, CreditCard, Eye, FileImage, FolderOpen, ImagePlus, Plus, Printer, RotateCcw, Save, Trash2, Upload, UserRound } from "lucide-react";
import { downloadFile, dataUrlBlob } from "../design/files";
import { useHistoryState } from "../design/useHistoryState";
import { cardSheet, exportError, maxPeople, newPerson, newProject, size, templates, type CardPerson, type CardProject, type CardSide } from "./model";
import { cardImage, exportCards, renderCard } from "./artwork";
import { deleteCardProject, loadCardProjects, saveCardProject } from "./storage";
import "../pos/pos.css";
import "./id-cards.css";

type Panel = "Content" | "Design" | "Print setup";
function CardPreview({ project, person, side }: { project: CardProject; person: CardPerson; side: CardSide }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    void renderCard(project, person, side, 220).then(rendered => {
      if (cancelled || !ref.current) return;
      ref.current.width = rendered.width; ref.current.height = rendered.height;
      ref.current.getContext("2d")?.drawImage(rendered,0,0);
      setError("");
    }).catch(err => { if (!cancelled) setError(String(err)); });
    return () => { cancelled = true; };
  }, [project, person, side]);
  return <div className={`id-card-preview id-card-${project.orientation}`}>
    <canvas ref={ref} role="img" aria-label={`${side} ID card preview for ${person.name || "unnamed person"}`} />
    {error && <p role="alert">{error}</p>}
  </div>;
}
function ImageField({ label, value, onImage, busy }: { label: string; value: string; onImage: (file?: File) => void; busy: boolean }) {
  return <div className="id-image-field">
    {value ? <img src={value} alt={label} /> : <span><ImagePlus size={25} /></span>}
    <div><strong>{label}</strong><small>PNG or JPEG</small><label className="pos-secondary id-upload"><Upload size={15} /> {value ? "Replace" : "Upload"}<input type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" aria-label={`Upload ${label}`} disabled={busy} onChange={e => { const file=e.target.files?.[0]; e.target.value=""; if(file) onImage(file); }} /></label></div>
    {value && <button className="pos-icon" disabled={busy} onClick={() => onImage()} aria-label={`Remove ${label}`}><Trash2 size={17} /></button>}
  </div>;
}
export default function IdCardStudio() {
  const [project,setProject,history] = useHistoryState(newProject);
  const [personId,setPersonId] = useState(project.people[0].id);
  const [side,setSide] = useState<CardSide>("front");
  const [panel,setPanel] = useState<Panel>("Content");
  const [saved,setSaved] = useState<CardProject[]>([]);
  const [layout,setLayout] = useState<"individual"|"sheet">("sheet");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  const lock = useRef(false);
  const person = project.people.find(item=>item.id===personId) || project.people[0];
  const sheet = cardSheet(project.orientation);
  const dimensions = size(project.orientation);
  const total = project.people.length*project.copies;
  const pages = layout === "sheet" ? Math.ceil(total / sheet.cells.length) : total;
  const issue=exportError(project);
  const selectedTemplate=templates.find(template=>template.id===project.template)!;
  useEffect(() => {
    void loadCardProjects().then(setSaved).catch(err=>setError(String(err)));
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer=setTimeout(()=>setNotice(""),3000);
    return ()=>clearTimeout(timer);
  }, [notice]);
  const update = <K extends keyof CardProject>(key: K,value: CardProject[K]) => setProject(old=>({...old,[key]:value}));
  const personUpdate = <K extends keyof CardPerson>(key: K,value: CardPerson[K]) => setProject(old=>({...old,people:old.people.map(item=>item.id===person.id?{...item,[key]:value}:item)}));
  function open(projectToOpen: CardProject) {
    if (project.savedAt !== "" && JSON.stringify(saved.find(value=>value.id===project.id)) !== JSON.stringify(project) && !window.confirm("You have unsaved edits. Open another project?")) return;
    if (!project.savedAt && (project.organization || project.people.some(item=>item.name)) && !window.confirm("Open another project and discard the unsaved draft?")) return;
    setProject(projectToOpen); history.clear(); setPersonId(projectToOpen.people[0].id); setSide("front"); setError(""); setPanel("Content");
  }
  function addPerson() {
    if (project.people.length>=maxPeople) return;
    const next=newPerson(); setProject(old=>({...old,people:[...old.people,next]})); setPersonId(next.id);
  }
  function removePerson() {
    if (project.people.length===1) return;
    const people=project.people.filter(item=>item.id!==person.id);
    setProject(old=>({...old,people})); setPersonId(people[0].id);
  }
  async function operation(task:()=>Promise<void>) {
    if (lock.current) return;
    lock.current=true; setBusy(true); setError(""); setNotice("");
    try { await task(); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { lock.current=false; setBusy(false); }
  }
  function upload(file: File | undefined, kind: "photo" | "logo") {
    if (!file) { if(kind==="photo") personUpdate("photo",""); else update("logo",""); return; }
    void operation(async () => {
      const image=await cardImage(file,kind==="logo");
      if (kind==="logo") update("logo",image);
      else personUpdate("photo",image);
    });
  }
  function save() {
    void operation(async () => {
      const next={...project,title:project.title.trim()||"Untitled ID cards",savedAt:new Date().toISOString()};
      await saveCardProject(next);
      setProject(old=>old===project?next:old);
      setSaved(await loadCardProjects()); setNotice("Project saved locally.");
    });
  }
  function removeSaved(item: CardProject) {
    if (!window.confirm(`Delete the saved project "${item.title}"?`)) return;
    void operation(async () => {
      await deleteCardProject(item.id);
      setSaved(await loadCardProjects());
      if (item.id===project.id) setProject(old=>({...old,savedAt:""}));
      setNotice("Saved project deleted.");
    });
  }
  const filename=project.title.trim().replace(/[^\p{L}\p{N}_-]+/gu,"-") || "id-cards";
  function pdf(preview: boolean) {
    if (issue) { setError(issue); return; }
    void operation(async ()=>{
      const bytes=await exportCards(project,layout);
      if (preview && window.printflow?.printPdf) await window.printflow.printPdf(Array.from(bytes));
      else downloadFile(new Blob([new Uint8Array(bytes)],{type:"application/pdf"}),`${filename}-${layout}.pdf`);
      setNotice(preview?"Print preview opened.":"PDF exported.");
    });
  }
  function png() {
    if (!project.organization.trim() || !person.name.trim() || !person.number.trim()) { setError("Enter the organization, cardholder name and ID number."); return; }
    void operation(async ()=>{
      const canvas=await renderCard(project,person,side,300);
      downloadFile(dataUrlBlob(canvas.toDataURL("image/png")),`${filename}-${side}.png`);
      setNotice("300 DPI card image exported.");
    });
  }
  const stringInput = (key: keyof Pick<CardPerson,"name"|"role"|"number"|"department"|"validUntil">, limit: number, placeholder: string) => ({
    value:person[key], maxLength:limit, placeholder,
    onChange:(event:ChangeEvent<HTMLInputElement>)=>personUpdate(key,event.target.value),
  });

  return <main className="pos id-studio">
    <header className="pos-heading">
      <div><div className="pos-kicker"><span className="pos-status-dot" /> DESIGN & CREATE</div><h1>ID Card Studio<span>.</span></h1><p>Create professional front and back identification cards and print-ready sheets.</p></div>
      <div className="id-toolbar">
        <button className="pos-secondary" disabled={busy} onClick={()=>open(newProject())}><Plus size={17}/> New project</button>
        <button className="pos-secondary" disabled={busy} onClick={save}><Save size={16}/> Save project</button>
        <button className="pos-primary" disabled={busy||!!issue} onClick={()=>pdf(false)}><ArrowDownToLine size={17}/> Export PDF</button>
      </div>
    </header>
    {error && <div className="pos-banner pos-error" role="alert">{error}<button onClick={()=>setError("")} aria-label="Dismiss error">×</button></div>}
    {notice && <div className="pos-banner pos-success" role="status">{notice}</div>}
    <section className="id-templates" aria-label="ID card templates">
      {templates.map(template=><button key={template.id} data-template={template.id} className={`id-template ${project.template===template.id?"active":""}`} onClick={()=>setProject(old=>({...old,template:template.id,accent:template.accent,background:template.background}))} disabled={busy}>
        <div className="id-template-thumb" style={{background:template.background}}><i style={{background:template.accent}}/><span/><b style={{background:template.accent}}/><em/><small style={{background:template.accent}}/></div>
        <span><strong>{template.name}</strong><small>{template.description}</small></span>
      </button>)}
    </section>
    <div className="id-editor">
      <section className="pos-panel id-inspector">
        <div className="pos-section-heading"><div><h2>Card editor</h2><p>{selectedTemplate.name}</p></div><button className="pos-icon" aria-label="Undo" disabled={!history.canUndo||busy} onClick={history.undo}><RotateCcw size={17}/></button></div>
        <div className="id-panel-tabs">{(["Content","Design","Print setup"] as const).map(value=><button key={value} className={panel===value?"active":""} onClick={()=>setPanel(value)}>{value}</button>)}</div>
        {panel==="Content"&&<div className="pos-form id-fields">
          <label>Project name<input maxLength={120} value={project.title} onChange={e=>update("title",e.target.value)}/></label>
          <label>Organization name<input maxLength={100} placeholder="School, company or club" value={project.organization} onChange={e=>update("organization",e.target.value)}/></label>
          <label>Card heading<input maxLength={70} value={project.subtitle} onChange={e=>update("subtitle",e.target.value)}/></label>
          <ImageField label="Organization logo" value={project.logo} busy={busy} onImage={file=>upload(file,"logo")}/>
          <div className="id-divider"/>
          <div className="id-people-header"><h3>Cardholders ({project.people.length})</h3><button className="pos-secondary" disabled={busy||project.people.length>=maxPeople} onClick={addPerson}><Plus size={15}/> Add</button></div>
          <div className="id-people">{project.people.map((item,index)=><button key={item.id} className={person.id===item.id?"active":""} disabled={busy} onClick={()=>setPersonId(item.id)}><UserRound size={16}/><span>{item.name||`Cardholder ${index+1}`}</span><small>{item.number||"Draft"}</small></button>)}</div>
          <label>Full name<input {...stringInput("name",100,"Cardholder name")}/></label>
          <label>ID number<input {...stringInput("number",50,"EMP-0001")}/></label>
          <label>Position / role<input {...stringInput("role",80,"Student, staff or member")}/></label>
          <label>Department<input {...stringInput("department",80,"Department or class")}/></label>
          <label>Valid until<input type="date" value={person.validUntil} onChange={e=>personUpdate("validUntil",e.target.value)}/></label>
          <ImageField label="Cardholder photo" value={person.photo} busy={busy} onImage={file=>upload(file,"photo")}/>
          <button className="pos-secondary" disabled={busy||project.people.length===1} onClick={removePerson}><Trash2 size={15}/> Remove cardholder</button>
          <label>Back instructions<textarea rows={4} maxLength={240} value={project.backText} onChange={e=>update("backText",e.target.value)}/></label>
          <label>Return / contact information<input maxLength={120} value={project.contact} onChange={e=>update("contact",e.target.value)} placeholder="Phone, address or website"/></label>
        </div>}
        {panel==="Design"&&<div className="pos-form id-fields">
          <label>Card orientation<select value={project.orientation} onChange={e=>update("orientation",e.target.value as CardProject["orientation"])}><option value="landscape">Landscape · 85.6 × 54 mm</option><option value="portrait">Portrait · 54 × 85.6 mm</option></select></label>
          <div className="pos-two"><label>Accent color<input type="color" value={project.accent} onChange={e=>update("accent",e.target.value)}/></label><label>Background color<input type="color" value={project.background} onChange={e=>update("background",e.target.value)}/></label></div>
          <label>Photo shape<select value={project.photoShape} onChange={e=>update("photoShape",e.target.value as CardProject["photoShape"])}><option value="rounded">Rounded rectangle</option><option value="circle">Circle</option><option value="square">Rectangle</option></select></label>
          <label className="pos-check"><input type="checkbox" checked={project.doubleSided} onChange={e=>{update("doubleSided",e.target.checked);if(!e.target.checked)setSide("front");}}/> Include back side</label>
        </div>}
        {panel==="Print setup"&&<div className="pos-form id-fields">
          <label>PDF layout<select value={layout} onChange={e=>setLayout(e.target.value as typeof layout)}><option value="sheet">A4 print sheets</option><option value="individual">Individual card-size pages</option></select></label>
          <label>Copies per cardholder<input type="number" min={1} max={200} value={project.copies} onChange={e=>update("copies",Math.max(1,Math.min(200,Math.floor(Number(e.target.value)||1))))}/></label>
          <label className="pos-check"><input type="checkbox" checked={project.doubleSided} onChange={e=>{update("doubleSided",e.target.checked);if(!e.target.checked)setSide("front");}}/> Include back side</label>
          <label className="pos-check"><input type="checkbox" checked={project.cutGuides} disabled={layout==="individual"} onChange={e=>update("cutGuides",e.target.checked)}/> Add A4 cut guides</label>
          <div className="id-info"><strong>Print output</strong><p>{total} cards · {pages*(project.doubleSided?2:1)} PDF pages · 300 DPI</p><p>{layout==="sheet"?`A4, ${sheet.cells.length} cards per sheet. Print at actual size${project.doubleSided?", duplex flip on long edge":""}.`:"Exact card dimensions. Each side is a separate PDF page."}</p></div>
          {layout==="sheet"&&<div className="id-sheet-map" aria-label="First A4 sheet layout">
            {sheet.cells.slice(0,Math.min(total,sheet.cells.length)).map((cell,index)=><span key={index} style={{
              left:`${100*(side==="back"?sheet.width-cell.x-sheet.cellWidth:cell.x)/sheet.width}%`,
              top:`${100*cell.y/sheet.height}%`,
              width:`${100*sheet.cellWidth/sheet.width}%`,
              height:`${100*sheet.cellHeight/sheet.height}%`,
              background:project.background,borderColor:project.accent,color:project.accent,
            }}>{index+1}</span>)}
          </div>}
        </div>}
      </section>
      <section className="id-work-area">
        <div className="id-canvas-header"><div><Eye size={18}/><strong>Live preview</strong><small>{dimensions.width} × {dimensions.height} mm</small></div><div className="id-panel-tabs"><button className={side==="front"?"active":""} onClick={()=>setSide("front")}>Front</button><button className={side==="back"?"active":""} disabled={!project.doubleSided} onClick={()=>setSide("back")}>Back</button></div></div>
        <div className="id-canvas">
          <CardPreview project={project} person={person} side={side}/>
          <span className="id-canvas-caption">{person.name||"Cardholder"} · {side==="front"?"Front side":"Back side"}</span>
        </div>
        <div className="id-preview-footer"><span><CreditCard size={17}/> {project.people.length} cardholders · {total} cards</span><div className="id-toolbar"><button className="pos-secondary" disabled={busy} onClick={png}><FileImage size={16}/> PNG</button>{window.printflow?.printPdf&&<button className="pos-secondary" disabled={busy||!!issue} onClick={()=>pdf(true)}><Printer size={16}/> Print preview</button>}<button className="pos-primary" disabled={busy||!!issue} onClick={()=>pdf(false)}><ArrowDownToLine size={16}/> PDF</button></div></div>
        {issue&&<p className="id-export-message">{issue}</p>}
        <section className="pos-panel id-saved">
          <div className="pos-section-heading"><div><h2><FolderOpen size={19}/> Saved projects</h2><p>Resume and update your editable local projects.</p></div></div>
          {saved.length ? <div className="id-saved-list">{saved.map(item=><div className="id-saved-entry" key={item.id}><button className="id-saved-project" disabled={busy} onClick={()=>open(item)}><span className="pos-stat-icon lilac"><CreditCard size={20}/></span><span><strong>{item.title}</strong><small>{item.people.length} cardholders · {new Date(item.savedAt).toLocaleDateString("en-LK")}</small></span><BookOpen size={17}/></button><button className="pos-icon" disabled={busy} onClick={()=>removeSaved(item)} aria-label={`Delete ${item.title}`}><Trash2 size={16}/></button></div>)}</div>:<div className="pos-empty">Saved ID card projects will appear here.</div>}
        </section>
      </section>
    </div>
  </main>;
}
