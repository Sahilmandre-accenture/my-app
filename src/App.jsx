import { useState, useEffect, useRef } from "react";
import { supabase, ATTACHMENTS_BUCKET, ROWS_TABLE } from "./supabaseClient";

const PHASES = ["Plan & Analyze", "Design", "Build", "Test", "Cut-over"];

const PHASE_META = {
  "Plan & Analyze": { color: "#185FA5", light: "#E6F1FB", accent: "#B5D4F4", icon: "📋" },
  "Design":         { color: "#0F6E56", light: "#E1F5EE", accent: "#9FE1CB", icon: "🎨" },
  "Build":          { color: "#854F0B", light: "#FAEEDA", accent: "#FAC775", icon: "🔧" },
  "Test":           { color: "#A32D2D", light: "#FCEBEB", accent: "#F7C1C1", icon: "🧪" },
  "Cut-over":       { color: "#533AB7", light: "#EEEDFE", accent: "#CECBF6", icon: "🚀" },
};

const SEED_DATA = [
  { id:"r0",  phase:"Plan & Analyze", subActivity:"Fit-Gap Analysis",                  claudeSolution:"Fit-Gap Analysis Agent\n\nUpload AS-IS process narratives and SAP scope documents. Claude identifies gaps between current-state and TO-BE processes across all modules and produces a structured gap log with severity ratings.",                                                                                                                                             suggestions:"Start with a Claude Project containing AS-IS docs and the SAP standard process library. Use a consistent prompt template per module (MM, FICO, SD, PP, PS) for repeatable output. Export directly to Excel as a gap register.",                                                                                                                   ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r1",  phase:"Plan & Analyze", subActivity:"Requirements Documentation",          claudeSolution:"Requirements Drafting Assistant\n\nTransform raw workshop notes and interview transcripts into structured BRDs with acceptance criteria, business rules, and traceability tags.",                                                                                                                                                                                          suggestions:"Feed Claude the raw workshop transcription or notes. Fix a BRD template schema in the system prompt so output is consistent across sessions. Saves 2–3 hours per workshop cycle.",                                                                                                                                                          ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r2",  phase:"Plan & Analyze", subActivity:"Stakeholder RACI Matrix",             claudeSolution:"RACI Generator\n\nDefine roles, responsibilities, accountabilities, and consulted parties across all SDLC phases and module teams. Claude outputs a formatted RACI matrix ready for stakeholder review.",                                                                                                                                                                  suggestions:"Provide Claude with the org chart, module list, and workstream owners as context. A RACI can be built in one pass and refined iteratively. Works well as a claude.ai Artifact for live editing.",                                                                                                                                             ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r3",  phase:"Plan & Analyze", subActivity:"Risk Register",                       claudeSolution:"Risk Register Builder\n\nGenerate a comprehensive project risk register with probability/impact ratings, risk owners, mitigation strategies, and contingency plans based on project scope, user count, and module complexity.",                                                                                                                                              suggestions:"Include project parameters (user count, go-live date, module scope, geography) in the prompt for calibrated risk output. Refresh at each phase gate by re-prompting with updated context.",                                                                                                                                                  ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r4",  phase:"Plan & Analyze", subActivity:"Project Charter Drafting",            claudeSolution:"Project Charter Agent\n\nDraft a complete project charter including executive summary, objectives, success criteria, milestones, governance model, and budget outline — ready for steering committee presentation.",                                                                                                                                                        suggestions:"Use a master charter template as a file upload so Claude fills project-specific content rather than free-forming. Iterate section by section for large programmes. Estimated saving: 6–10 hours per charter.",                                                                                                                                 ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r5",  phase:"Plan & Analyze", subActivity:"Process Mapping & Narratives",        claudeSolution:"Process Narrative Generator\n\nGenerate AS-IS and TO-BE process narratives for each in-scope module area, structured by process level (L2/L3/L4) and ready for blueprint workshop input or sign-off documentation.",                                                                                                                                                     suggestions:"Pre-load the SAP standard process hierarchy as reference material. Generate narratives module by module to keep context focused. Output feeds directly into Visio/LucidChart process map prompts.",                                                                                                                                           ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r6",  phase:"Plan & Analyze", subActivity:"Project Governance Framework",        claudeSolution:"Governance Documentation Suite\n\nDraft the full project governance framework including meeting cadence schedule, escalation paths, decision log templates, change control process, and steering committee reporting templates.",                                                                                                                                            suggestions:"Combine with the charter drafting use case for an end-to-end project initiation pack. Claude can generate all governance artefacts in a single structured session if given the project parameters upfront.",                                                                                                                                  ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r7",  phase:"Plan & Analyze", subActivity:"Scope Statement & WBS",               claudeSolution:"Scope & WBS Drafting Tool\n\nGenerate a detailed scope statement and Work Breakdown Structure (WBS) with deliverable-level task descriptions, dependencies, and indicative effort sizing per phase and workstream.",                                                                                                                                                      suggestions:"Provide module list, delivery approach (big bang vs phased), and geography scope as inputs. Output aligns naturally with MS Project / Smartsheet WBS import formats if structured as a numbered list.",                                                                                                                                       ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r8",  phase:"Design",         subActivity:"Solution Blueprint",                   claudeSolution:"Solution Blueprint Generator\n\nGenerate module-level solution blueprints capturing configuration decisions, business rules, SAP process assignments, and design rationale. Structured for blueprint workshop review and sign-off.",                                                                                                                                       suggestions:"Upload the approved BRD and gap log as source documents. Claude cross-references requirements to produce a traceable blueprint. One session per module keeps quality high. Saves approximately 4–6 hours per module.",                                                                                                                        ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r9",  phase:"Design",         subActivity:"Integration Specification",            claudeSolution:"Integration Spec Writer\n\nCreate technical interface specifications for system integrations — covering message structure, trigger events, frequency, transformation rules, error handling, and retry logic for each interface.",                                                                                                                                           suggestions:"Use a standard integration spec template as a system prompt anchor. Provide the interface inventory as a list so Claude generates specs sequentially. Critical for iDoc, API, and middleware (MuleSoft/BTP) integrations.",                                                                                                                    ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r10", phase:"Design",         subActivity:"Data Architecture Documentation",      claudeSolution:"Data Architecture & Governance Docs\n\nDocument master data governance rules, object hierarchies, data ownership, migration scope, data quality rules, and field mapping guidelines per module and data domain.",                                                                                                                                                        suggestions:"Feed the legacy system data dictionary and SAP data model as reference files. Claude maps fields and flags data quality gaps automatically. Output feeds directly into the data migration strategy document.",                                                                                                                                 ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r11", phase:"Design",         subActivity:"Configuration Workbook",               claudeSolution:"Configuration Workbook Builder\n\nGenerate structured configuration workbooks with IMG path references, parameter value tables, configuration rationale notes, and sign-off columns covering all in-scope SAP configuration areas.",                                                                                                                                        suggestions:"Upload the solution blueprint as input. Claude extracts all configuration decisions and formats them into a workbook structure. Reduces config workbook build time from days to hours.",                                                                                                                                                      ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r12", phase:"Design",         subActivity:"Authorization Concept",                claudeSolution:"Authorization Concept Designer\n\nDraft a role-based access control (RBAC) authorization concept mapping business roles to SAP transaction codes, Fiori tiles, org-level assignments, and segregation of duties (SoD) rules.",                                                                                                                                            suggestions:"Provide the role catalogue and business org structure as inputs. Claude maps roles to SAP standard roles and flags SoD conflicts. Can integrate with SAP GRC design principles. Audit-ready output format recommended.",                                                                                                                       ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r13", phase:"Design",         subActivity:"Process Flow Narratives",              claudeSolution:"Process Flow Narrative Engine\n\nProduce step-by-step SAP process flow narratives for all in-scope L3/L4 processes — ready for blueprint sign-off. Includes transaction codes, roles, system triggers, and exception handling steps.",                                                                                                                                   suggestions:"Pair with a process mapping tool prompt to generate both narrative and Visio-compatible flow descriptions in one session. Use the module solution blueprint as source context to ensure alignment with design decisions.",                                                                                                                      ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r14", phase:"Design",         subActivity:"Technical Architecture Document",      claudeSolution:"Technical Architecture Doc Generator\n\nDraft the technical architecture document covering system landscape, infrastructure sizing, network topology, interface architecture, and SAP Basis configuration requirements.",                                                                                                                                                  suggestions:"Best used with Basis/infrastructure inputs provided as structured data. Claude assembles narrative and table sections. Combine with the integration spec use case for a complete technical design pack.",                                                                                                                                      ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r15", phase:"Design",         subActivity:"Design Sign-off Tracker",              claudeSolution:"Design Governance Tracker\n\nGenerate a structured design decision log and sign-off tracker capturing open design issues, decisions made, approvers, and outstanding items — formatted for steering committee reporting.",                                                                                                                                                  suggestions:"Run as a standing Claude Project updated after each design workshop. Can consume workshop notes and extract decisions and open items automatically. Dramatically reduces post-workshop admin effort.",                                                                                                                                         ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r16", phase:"Build",          subActivity:"RICEFW Catalogue & Plan",              claudeSolution:"RICEFW Catalogue Generator\n\nUpload functional specs and generate a structured RICEFW catalogue with object type, complexity rating, effort estimate, developer assignment, and delivery milestone per object.",                                                                                                                                                          suggestions:"Provide the gap log and solution blueprint as inputs so Claude can infer RICEFW candidates from design decisions. Cross-reference with the module team to validate complexity ratings before baselining estimates.",                                                                                                                           ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r17", phase:"Build",          subActivity:"ABAP Code Review",                     claudeSolution:"ABAP Code Review Agent\n\nPaste ABAP code for instant review — Claude flags performance issues, non-standard coding practices, hardcoded values, missing error handling, and SAP security vulnerabilities with remediation suggestions.",                                                                                                                                  suggestions:"Establish a standard code review checklist in the system prompt (SAP coding standards, performance rules, SoD-sensitive tcodes). Run before every transport release to reduce defect escape rate to testing phases.",                                                                                                                         ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r18", phase:"Build",          subActivity:"Functional Spec Drafting",             claudeSolution:"Functional Specification Writer\n\nGenerate structured functional specification documents for Reports, Interfaces, Conversions, Enhancements, Forms, and Workflows — covering business logic, field mapping, error handling, and sign-off sections.",                                                                                                                       suggestions:"Use a locked FS template (with mandatory sections) as the system prompt anchor. Feed Claude the BRD requirement and gap log entry as input per object. Estimated saving: 2–4 hours per functional spec.",                                                                                                                                    ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r19", phase:"Build",          subActivity:"Unit Test Scripts",                    claudeSolution:"Unit Test Script Generator\n\nAuto-generate unit test scripts for each RICEFW object with numbered test steps, prerequisite data, expected results, pass/fail criteria columns, and defect logging fields.",                                                                                                                                                              suggestions:"Generate unit test scripts in parallel with functional specs — Claude can produce both from the same input. Aligns with the developer's spec so edge cases and negative tests are not missed. Integrates with HP ALM / Zephyr templates.",                                                                                                    ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r20", phase:"Build",          subActivity:"Configuration Guides",                 claudeSolution:"Step-by-Step Configuration Guide Builder\n\nProduce detailed configuration guides for each IMG activity with navigation path, parameter values to enter, validation steps, screenshots descriptions, and transport request notes.",                                                                                                                                       suggestions:"Generate one guide per configuration area immediately after the config workbook is approved. Claude can batch-produce guides for an entire module in one session if the workbook is provided as a structured input.",                                                                                                                         ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r21", phase:"Build",          subActivity:"Data Migration Programs",              claudeSolution:"Data Migration Specification Suite\n\nGenerate data migration object specs, LSMW/BAPI field mapping templates, data extraction rules, transformation logic, reconciliation checklists, and cutover load sequence documentation.",                                                                                                                                         suggestions:"Feed the legacy data dictionary and SAP target field list as inputs. Claude produces the mapping template and flags mandatory fields, data type mismatches, and validation rules. Reduces migration spec effort by 40–60%.",                                                                                                                   ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r22", phase:"Build",          subActivity:"Development Progress Tracker",         claudeSolution:"RICEFW Status & RAG Reporting Agent\n\nGenerate weekly development status reports from RICEFW tracker data — summarising completed objects, RAG status, blockers, at-risk items, and recommended actions for the delivery manager.",                                                                                                                                      suggestions:"Provide the RICEFW tracker as a file upload each week. Claude extracts status, computes completion percentages, and drafts a narrative summary ready for the project status report. Saves 1–2 hours of reporting effort per week.",                                                                                                          ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r23", phase:"Build",          subActivity:"Transport & Release Documentation",    claudeSolution:"Transport Request & Release Notes Generator\n\nDraft transport request documentation, release notes, and deployment sequence guides for each build sprint — covering object list, dependencies, and rollback instructions.",                                                                                                                                              suggestions:"Run after each sprint closure. Feed Claude the transport log and sprint summary. Output can be stored in the project RAID log and shared with the Basis team for transport scheduling. Reduces release management admin significantly.",                                                                                                      ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r24", phase:"Test",           subActivity:"SIT Test Script Library",              claudeSolution:"SIT Script Generator\n\nGenerate end-to-end System Integration Test scripts covering cross-module scenarios (MM→FICO, SD→FICO, PP→MM) with data inputs, expected system behaviour, and pass/fail criteria for each step.",                                                                                                                                               suggestions:"Base scripts on the approved process flow narratives and integration specs from the Design phase. Claude can generate a full SIT library for a module pair in one session. Import directly into HP ALM or Zephyr test management tools.",                                                                                                     ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r25", phase:"Test",           subActivity:"UAT Scenario Design",                  claudeSolution:"UAT Scenario Builder\n\nBuild role-based UAT scenarios mapped to business user journeys, covering happy paths, exception scenarios, and negative tests — with data setup instructions and business sign-off columns.",                                                                                                                                                    suggestions:"Map UAT scenarios to user roles from the authorization concept document. Claude ensures all Fiori app transactions are covered per role. Output is structured for non-technical business testers with plain-language step descriptions.",                                                                                                      ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r26", phase:"Test",           subActivity:"Defect Triage & Root Cause",           claudeSolution:"Defect Triage & RCA Agent\n\nPaste defect descriptions for instant triage — Claude categorises severity, identifies probable root cause (config, development, data, or process), and recommends resolution steps and retesting scope.",                                                                                                                                  suggestions:"Integrate into the daily defect review meeting. Teams paste defect descriptions into Claude during the call for real-time triage. Reduces average triage time from 30+ minutes to under 5 minutes per defect.",                                                                                                                              ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r27", phase:"Test",           subActivity:"Test Summary Reports",                 claudeSolution:"Test Phase Reporting Agent\n\nFeed in test execution data and have Claude generate executive test summary reports with pass rates, defect density by module, risk status, outstanding blockers, and sign-off readiness assessment.",                                                                                                                                       suggestions:"Provide the test execution export (CSV or paste) as input. Claude formats the narrative report and highlights go/no-go risk items. Output is ready for steering committee within minutes of data extraction.",                                                                                                                                ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r28", phase:"Test",           subActivity:"Regression Test Packs",                claudeSolution:"Regression Scope Identifier\n\nFollowing defect fixes or configuration changes, generate targeted regression test packs identifying which scenarios must be re-executed per impacted object, module, and integration point.",                                                                                                                                               suggestions:"Feed Claude the change description and the full test script library. Claude cross-references impact and outputs a prioritised regression scope list. Prevents over-testing (full regression) and under-testing (missed impacts).",                                                                                                             ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r29", phase:"Test",           subActivity:"Performance Test Criteria",            claudeSolution:"Performance Test Design Agent\n\nDefine performance test acceptance criteria, volume profiles, concurrent user estimates, and KPI thresholds for critical SAP transactions by module — aligned to go-live business volumes.",                                                                                                                                             suggestions:"Provide peak business volume data (e.g. period-end transaction counts, batch job runtimes from legacy) as input. Claude produces a performance test plan ready for the infrastructure and Basis teams to execute against.",                                                                                                                    ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r30", phase:"Test",           subActivity:"Test Defect Weekly Report",            claudeSolution:"Defect Trend & Weekly Status Report\n\nGenerate weekly defect trend reports summarising open/closed/in-progress counts by severity and module, with narrative commentary, risk flags, and recommended management actions.",                                                                                                                                               suggestions:"Paste or upload the weekly defect export from the test management tool. Claude produces a formatted report with trend analysis in minutes. Eliminates the manual effort of building weekly test status decks.",                                                                                                                                ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r31", phase:"Test",           subActivity:"Entry & Exit Criteria Documentation",  claudeSolution:"Test Phase Entry/Exit Criteria Generator\n\nDraft formal entry and exit criteria documents for each test phase (SIT, UAT, Regression, Performance) covering quality gates, sign-off requirements, and escalation thresholds.",                                                                                                                                           suggestions:"Generate at the start of the Test phase using the test strategy as input. Claude aligns criteria to project risk profile (module count, user count, integration complexity). Use as the baseline for go/no-go governance decisions.",                                                                                                         ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r32", phase:"Cut-over",       subActivity:"Cutover Plan & Sequence",              claudeSolution:"Cutover Task Planner\n\nGenerate a detailed cutover task list with sequence dependencies, responsible team/role, estimated duration, predecessor tasks, and rollback trigger points — structured for execution in a cutover command centre.",                                                                                                                              suggestions:"Provide the system landscape, module list, data migration objects, and go-live weekend window as inputs. Claude produces a sequenced task plan that can be imported into MS Project or a cutover tracking tool. Validate with the Basis and data migration leads.",                                                                            ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r33", phase:"Cut-over",       subActivity:"Go / No-Go Checklist",                 claudeSolution:"Go/No-Go Readiness Checklist Builder\n\nBuild a structured go/no-go readiness checklist across all workstreams — technical, functional, data, training, infrastructure, and business sign-off — with RAG status columns and accountable owners.",                                                                                                                        suggestions:"Generate the checklist 4 weeks before go-live and use it as a living document updated daily in the final week. Claude can re-score readiness each day if given the updated status inputs. Critical for steering committee confidence.",                                                                                                       ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r34", phase:"Cut-over",       subActivity:"Hypercare Runbook",                    claudeSolution:"Hypercare Support Runbook Generator\n\nProduce a hypercare support runbook with escalation paths, incident severity definitions, on-call rota structure, first-response scripts, daily stand-up agenda templates, and issue tracker setup guidance.",                                                                                                                     suggestions:"Draft 3–4 weeks before go-live so the hypercare team can review and rehearse. Claude can tailor the runbook to the specific module team structure and support model (L1/L2/L3). Reduces hypercare set-up effort by 50–70%.",                                                                                                                 ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r35", phase:"Cut-over",       subActivity:"User Communications",                  claudeSolution:"Go-Live Communications Suite\n\nDraft go-live communications for end users, business leads, and executives — covering what is changing, timeline, support contacts, FAQs, and post-go-live feedback channels. Tailored by audience.",                                                                                                                                     suggestions:"Generate communications in three tiers: executive briefing, manager communications, and end-user messages. Claude adapts tone and detail level per audience automatically when given role context.",                                                                                                                                          ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r36", phase:"Cut-over",       subActivity:"Training Materials",                   claudeSolution:"Role-Based Training Content Generator\n\nGenerate role-based quick reference guides, transaction cheat sheets, Fiori app navigation guides, and onboarding content for end users — derived from process narratives and configuration guides.",                                                                                                                            suggestions:"Feed approved process flow narratives and configuration guides as source material. Claude generates training content that is accurate to the configured system, not generic SAP training. Pair with a LMS upload for digital delivery at scale.",                                                                                             ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r37", phase:"Cut-over",       subActivity:"Lessons Learned & KT Docs",            claudeSolution:"Lessons Learned & AMS Handover Suite\n\nCompile structured lessons learned documents and knowledge transfer packs for the AMS team handover — covering open issues, known defects, workarounds, key contacts, and support escalation paths.",                                                                                                                           suggestions:"Run a lessons learned session with Claude synthesising team inputs into a structured document. KT pack can be generated from the project artefact library in one session. Critical for a clean transition from project team to run-state support.",                                                                                          ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r38", phase:"Cut-over",       subActivity:"Mock Cutover Planning",                claudeSolution:"Mock Cutover Script & Debrief Template\n\nGenerate a structured mock cutover run script with time-boxed tasks, responsible roles, checkpoint gates, and a post-mock debrief template capturing issues, timing variances, and plan updates required.",                                                                                                                     suggestions:"Run at least two mock cutovers. Claude generates the mock script from the master cutover plan, and produces the debrief report from team notes after each run. Ensures the production cutover runs like clockwork.",                                                                                                                         ideaBrief:"", ideaDetail:"", attachments:[] },
  { id:"r39", phase:"Cut-over",       subActivity:"Post Go-Live Stabilisation Report",    claudeSolution:"Hypercare Stabilisation Report Generator\n\nGenerate daily and weekly hypercare stabilisation reports summarising incident volumes by module, resolution times, outstanding issues, user adoption indicators, and recommended actions.",                                                                                                                                  suggestions:"Feed the daily incident log as input. Claude produces an executive-ready report in minutes. Run for the first 4 weeks post go-live. Provides the project sponsor with real-time confidence in system stability.",                                                                                                                             ideaBrief:"", ideaDetail:"", attachments:[] },
];

// ── helpers ──────────────────────────────────────────────────────────────────
const uid = () => `r${Date.now()}_${Math.random().toString(36).slice(2,7)}`;
const wordCount = (s) => s.trim() ? s.trim().split(/\s+/).length : 0;
const BRIEF_LIMIT = 1000;
const DETAIL_LIMIT = 10000;

// ── EditModal ─────────────────────────────────────────────────────────────────
function EditModal({ row, onSave, onClose }) {
  const [form, setForm] = useState({ ...row });
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef();

  const set = (k) => (e) => setForm(f => ({ ...f, [k]: e.target.value }));

  const [uploading, setUploading] = useState(false);

  const addFiles = async (files) => {
    const allowed = ["application/pdf",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "application/vnd.ms-powerpoint",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    const list = Array.from(files).filter(file =>
      allowed.includes(file.type) || file.name.match(/\.(pdf|pptx?|docx?)$/i)
    );
    if (!list.length) return;
    setUploading(true);
    try {
      for (const file of list) {
        const path = `${form.id}/${Date.now()}_${file.name.replace(/[^\w.\-]/g, "_")}`;
        const { error } = await supabase.storage.from(ATTACHMENTS_BUCKET).upload(path, file, { upsert: false });
        if (error) { alert(`Upload failed: ${error.message}`); continue; }
        const { data: pub } = supabase.storage.from(ATTACHMENTS_BUCKET).getPublicUrl(path);
        setForm(f => ({
          ...f,
          attachments: [...f.attachments, { name: file.name, size: file.size, path, url: pub.publicUrl, type: file.type }]
        }));
      }
    } finally {
      setUploading(false);
    }
  };

  const removeFile = async (i) => {
    const att = form.attachments[i];
    if (att?.path) {
      await supabase.storage.from(ATTACHMENTS_BUCKET).remove([att.path]);
    }
    setForm(f => ({ ...f, attachments: f.attachments.filter((_, idx) => idx !== i) }));
  };

  const bw = wordCount(form.ideaBrief);
  const dw = wordCount(form.ideaDetail);

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(10,14,30,0.72)", zIndex:1000, display:"flex", alignItems:"center", justifyContent:"center", padding:"16px" }}>
      <div style={{ background:"#fff", borderRadius:"16px", width:"100%", maxWidth:"860px", maxHeight:"92vh", overflow:"hidden", display:"flex", flexDirection:"column", boxShadow:"0 32px 80px rgba(0,0,0,0.35)" }}>
        {/* header */}
        <div style={{ background: PHASE_META[form.phase]?.color || "#1E2761", padding:"20px 28px", display:"flex", alignItems:"center", gap:12, flexShrink:0 }}>
          <span style={{ fontSize:22 }}>{PHASE_META[form.phase]?.icon}</span>
          <div style={{ flex:1 }}>
            <div style={{ color:"rgba(255,255,255,0.65)", fontSize:12, fontFamily:"'DM Mono', monospace", letterSpacing:"0.08em", textTransform:"uppercase" }}>{form.phase}</div>
            <div style={{ color:"#fff", fontSize:17, fontWeight:700, fontFamily:"'Playfair Display', Georgia, serif", marginTop:2 }}>{form.subActivity}</div>
          </div>
          <button onClick={onClose} style={{ background:"rgba(255,255,255,0.15)", border:"none", color:"#fff", width:36, height:36, borderRadius:"50%", cursor:"pointer", fontSize:18, display:"flex", alignItems:"center", justifyContent:"center" }}>×</button>
        </div>

        {/* body */}
        <div style={{ overflowY:"auto", padding:"24px 28px", flex:1, display:"flex", flexDirection:"column", gap:20 }}>

          {/* sub-activity (editable unless it's an existing base row) */}
          <Field label="Sub-Activity" required>
            <input value={form.subActivity} onChange={set("subActivity")}
              style={inputStyle()} placeholder="Sub-activity name" />
          </Field>

          <Field label="Claude GenAI Solution">
            <textarea value={form.claudeSolution} onChange={set("claudeSolution")}
              rows={4} style={{ ...inputStyle(), resize:"vertical" }} placeholder="Describe the Claude solution for this activity..." />
          </Field>

          <Field label="Suggestions & Comments">
            <textarea value={form.suggestions} onChange={set("suggestions")}
              rows={3} style={{ ...inputStyle(), resize:"vertical" }} placeholder="Tips, accelerators, implementation notes..." />
          </Field>

          <Field label={`Idea Proposed — Brief Description`} hint={`${bw} / ${BRIEF_LIMIT} words`} hintColor={bw > BRIEF_LIMIT ? "#c0392b" : "#888"}>
            <textarea value={form.ideaBrief} onChange={set("ideaBrief")}
              rows={5} style={{ ...inputStyle(), resize:"vertical" }}
              placeholder="Describe your idea in up to 1,000 words. What problem does it solve? What is the GenAI approach?" />
            {bw > BRIEF_LIMIT && <span style={{ color:"#c0392b", fontSize:12 }}>Exceeds {BRIEF_LIMIT}-word limit by {bw - BRIEF_LIMIT} words</span>}
          </Field>

          <Field label="Idea Detail — How It Works" hint={`${dw} / ${DETAIL_LIMIT} words`} hintColor={dw > DETAIL_LIMIT ? "#c0392b" : "#888"}>
            <textarea value={form.ideaDetail} onChange={set("ideaDetail")}
              rows={10} style={{ ...inputStyle(), resize:"vertical" }}
              placeholder="Provide full detail of your idea — up to 10,000 words. Cover architecture, data flows, Claude prompting strategy, integration points, expected outcomes, and how to measure success." />
            {dw > DETAIL_LIMIT && <span style={{ color:"#c0392b", fontSize:12 }}>Exceeds {DETAIL_LIMIT}-word limit by {dw - DETAIL_LIMIT} words</span>}
          </Field>

          {/* attachments */}
          <Field label="Attachments" hint="PDF, PPTX, DOC/DOCX only">
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={e => { e.preventDefault(); setDragOver(false); addFiles(e.dataTransfer.files); }}
              onClick={() => fileRef.current.click()}
              style={{ border:`2px dashed ${dragOver ? "#185FA5" : "#ccc"}`, borderRadius:10, padding:"24px 16px", textAlign:"center", cursor:"pointer", background: dragOver ? "#E6F1FB" : "#fafafa", transition:"all 0.2s" }}>
              <div style={{ fontSize:28, marginBottom:6 }}>{uploading ? "⏳" : "📎"}</div>
              <div style={{ color:"#555", fontSize:14 }}>{uploading ? "Uploading…" : <>Drag & drop files here, or <span style={{ color:"#185FA5", fontWeight:600 }}>browse</span></>}</div>
              <div style={{ color:"#aaa", fontSize:12, marginTop:4 }}>Accepts PDF, PPTX, PPT, DOC, DOCX</div>
            </div>
            <input ref={fileRef} type="file" multiple accept=".pdf,.pptx,.ppt,.doc,.docx" style={{ display:"none" }}
              onChange={e => { addFiles(e.target.files); e.target.value = ""; }} />
            {form.attachments.length > 0 && (
              <div style={{ marginTop:10, display:"flex", flexDirection:"column", gap:6 }}>
                {form.attachments.map((a, i) => (
                  <div key={i} style={{ display:"flex", alignItems:"center", gap:8, background:"#f4f4f4", borderRadius:8, padding:"8px 12px" }}>
                    <span style={{ fontSize:18 }}>{a.name.endsWith(".pdf") ? "📄" : a.name.match(/\.pptx?$/) ? "📊" : "📝"}</span>
                    <span style={{ flex:1, fontSize:13, color:"#333", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{a.name}</span>
                    <span style={{ fontSize:11, color:"#aaa" }}>{(a.size/1024).toFixed(0)} KB</span>
                    <button onClick={() => removeFile(i)} style={{ background:"none", border:"none", color:"#c0392b", cursor:"pointer", fontSize:16, lineHeight:1 }}>×</button>
                  </div>
                ))}
              </div>
            )}
          </Field>
        </div>

        {/* footer */}
        <div style={{ padding:"16px 28px", borderTop:"1px solid #eee", display:"flex", justifyContent:"flex-end", gap:10, flexShrink:0 }}>
          <button onClick={onClose} style={{ padding:"10px 22px", border:"1.5px solid #ddd", borderRadius:8, background:"#fff", cursor:"pointer", fontSize:14, color:"#555" }}>Cancel</button>
          <button onClick={() => onSave(form)}
            style={{ padding:"10px 28px", border:"none", borderRadius:8, background:PHASE_META[form.phase]?.color || "#1E2761", color:"#fff", cursor:"pointer", fontSize:14, fontWeight:700 }}>
            Save Changes
          </button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, hint, hintColor="#888", required, children }) {
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
      <div style={{ display:"flex", alignItems:"baseline", gap:6 }}>
        <label style={{ fontSize:13, fontWeight:700, color:"#2c2c2c", fontFamily:"'DM Mono', monospace", letterSpacing:"0.04em", textTransform:"uppercase" }}>{label}{required && <span style={{ color:"#c0392b" }}> *</span>}</label>
        {hint && <span style={{ fontSize:11, color:hintColor, marginLeft:"auto" }}>{hint}</span>}
      </div>
      {children}
    </div>
  );
}

const inputStyle = () => ({
  width:"100%", padding:"10px 14px", border:"1.5px solid #e0e0e0", borderRadius:8,
  fontSize:14, color:"#2c2c2c", fontFamily:"'Source Serif 4', Georgia, serif",
  lineHeight:1.6, boxSizing:"border-box", outline:"none",
  transition:"border-color 0.2s"
});

// ── AddRowModal ───────────────────────────────────────────────────────────────
function AddRowModal({ phase, onSave, onClose }) {
  const blank = { id: uid(), phase, subActivity:"", claudeSolution:"", suggestions:"", ideaBrief:"", ideaDetail:"", attachments:[] };
  return <EditModal row={blank} onSave={onSave} onClose={onClose} />;
}

// ── PhaseSection ──────────────────────────────────────────────────────────────
function PhaseSection({ phase, rows, onEdit, onAdd, onDelete }) {
  const [collapsed, setCollapsed] = useState(false);
  const meta = PHASE_META[phase];
  const filled = rows.filter(r => r.ideaBrief || r.ideaDetail || r.attachments?.length).length;

  return (
    <div style={{ marginBottom:24, borderRadius:14, overflow:"hidden", boxShadow:"0 2px 12px rgba(0,0,0,0.07)" }}>
      {/* phase header */}
      <div onClick={() => setCollapsed(c=>!c)} style={{ background:meta.color, padding:"14px 20px", display:"flex", alignItems:"center", gap:12, cursor:"pointer", userSelect:"none" }}>
        <span style={{ fontSize:22 }}>{meta.icon}</span>
        <div style={{ flex:1 }}>
          <div style={{ color:"#fff", fontWeight:800, fontSize:16, fontFamily:"'Playfair Display', Georgia, serif" }}>{phase}</div>
          <div style={{ color:"rgba(255,255,255,0.65)", fontSize:12, marginTop:2 }}>{rows.length} sub-activities · {filled} with ideas</div>
        </div>
        <div style={{ display:"flex", gap:8, alignItems:"center" }}>
          <button onClick={e => { e.stopPropagation(); onAdd(phase); }}
            style={{ background:"rgba(255,255,255,0.2)", border:"1.5px solid rgba(255,255,255,0.4)", color:"#fff", padding:"6px 14px", borderRadius:7, fontSize:12, fontWeight:700, cursor:"pointer", display:"flex", alignItems:"center", gap:5 }}>
            + Add Sub-Activity
          </button>
          <span style={{ color:"rgba(255,255,255,0.7)", fontSize:18 }}>{collapsed ? "▶" : "▼"}</span>
        </div>
      </div>

      {/* column headers */}
      {!collapsed && (
        <>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1.4fr 1.4fr 1fr 1fr 80px", background:meta.light, borderBottom:`2px solid ${meta.accent}`, padding:"8px 16px", gap:8 }}>
            {["Sub-Activity","Claude GenAI Solution","Suggestions & Comments","Idea Brief","Idea Detail",""].map((h,i) => (
              <div key={i} style={{ fontSize:11, fontWeight:700, color:meta.color, fontFamily:"'DM Mono', monospace", letterSpacing:"0.06em", textTransform:"uppercase" }}>{h}</div>
            ))}
          </div>

          {/* rows */}
          {rows.map((row, idx) => (
            <RowItem key={row.id} row={row} meta={meta} idx={idx} onEdit={() => onEdit(row)} onDelete={() => onDelete(row.id)} />
          ))}
        </>
      )}
    </div>
  );
}

function RowItem({ row, meta, idx, onEdit, onDelete }) {
  const hasIdea = row.ideaBrief || row.ideaDetail || row.attachments?.length;
  const bw = wordCount(row.ideaBrief);
  const dw = wordCount(row.ideaDetail);

  return (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1.4fr 1.4fr 1fr 1fr 80px", gap:8, padding:"12px 16px", background: idx%2===0 ? "#fff" : "#fafafa", borderBottom:"1px solid #f0f0f0", alignItems:"start" }}>
      {/* sub-activity */}
      <div>
        <div style={{ fontWeight:700, fontSize:13, color:"#1a1a2e", lineHeight:1.4 }}>{row.subActivity}</div>
        {row.attachments?.length > 0 && (
          <div style={{ marginTop:5, display:"flex", flexWrap:"wrap", gap:4 }}>
            {row.attachments.map((a,i) => (
              <span key={i} style={{ background:meta.accent, color:meta.color, fontSize:10, padding:"2px 7px", borderRadius:99, fontWeight:600 }}>
                {a.name.endsWith(".pdf")?"📄":a.name.match(/\.pptx?$/)?"📊":"📝"} {a.name.length>18?a.name.slice(0,16)+"…":a.name}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* claude solution */}
      <CellText text={row.claudeSolution} />

      {/* suggestions */}
      <CellText text={row.suggestions} />

      {/* idea brief */}
      <div>
        {row.ideaBrief ? (
          <>
            <CellText text={row.ideaBrief} />
            <span style={{ fontSize:10, color:"#888", marginTop:3, display:"block" }}>{bw} words</span>
          </>
        ) : (
          <span style={{ color:"#ccc", fontSize:12, fontStyle:"italic" }}>No idea yet</span>
        )}
      </div>

      {/* idea detail */}
      <div>
        {row.ideaDetail ? (
          <>
            <CellText text={row.ideaDetail} lines={2} />
            <span style={{ fontSize:10, color:"#888", marginTop:3, display:"block" }}>{dw} words</span>
          </>
        ) : (
          <span style={{ color:"#ccc", fontSize:12, fontStyle:"italic" }}>No detail yet</span>
        )}
      </div>

      {/* actions */}
      <div style={{ display:"flex", flexDirection:"column", gap:6, alignItems:"center" }}>
        <button onClick={onEdit}
          style={{ background:meta.color, color:"#fff", border:"none", borderRadius:7, padding:"6px 12px", fontSize:12, fontWeight:700, cursor:"pointer", width:"100%" }}>
          ✏️ Edit
        </button>
        <button onClick={onDelete}
          style={{ background:"#fff", color:"#c0392b", border:"1.5px solid #f5c6c6", borderRadius:7, padding:"5px 12px", fontSize:12, cursor:"pointer", width:"100%" }}>
          🗑
        </button>
      </div>
    </div>
  );
}

function CellText({ text, lines=3 }) {
  const [expanded, setExpanded] = useState(false);
  if (!text) return <span style={{ color:"#ccc", fontSize:12, fontStyle:"italic" }}>—</span>;
  const parts = text.split("\n\n");
  const short = parts[0];
  const hasMore = parts.length > 1 || text.length > 120;
  return (
    <div style={{ fontSize:12, color:"#333", lineHeight:1.6 }}>
      {expanded ? text : (hasMore ? short.slice(0,120)+(short.length>120?"…":"") : text)}
      {hasMore && (
        <button onClick={() => setExpanded(e=>!e)}
          style={{ background:"none", border:"none", color:"#185FA5", cursor:"pointer", fontSize:11, padding:"0 4px", fontWeight:600 }}>
          {expanded?" show less":" ...more"}
        </button>
      )}
    </div>
  );
}

// ── Stats bar ─────────────────────────────────────────────────────────────────
function StatsBar({ rows }) {
  const total = rows.length;
  const withIdea = rows.filter(r => r.ideaBrief).length;
  const withDetail = rows.filter(r => r.ideaDetail).length;
  const withFile = rows.filter(r => r.attachments?.length).length;
  return (
    <div style={{ display:"flex", gap:12, flexWrap:"wrap", margin:"0 0 20px" }}>
      {[
        { label:"Total Rows", val:total, color:"#1E2761" },
        { label:"Ideas Proposed", val:withIdea, color:"#185FA5" },
        { label:"Detailed Ideas", val:withDetail, color:"#0F6E56" },
        { label:"With Attachments", val:withFile, color:"#854F0B" },
      ].map(s => (
        <div key={s.label} style={{ background:"#fff", border:`1.5px solid #eee`, borderRadius:10, padding:"12px 18px", flex:1, minWidth:120, boxShadow:"0 1px 4px rgba(0,0,0,0.06)" }}>
          <div style={{ fontSize:28, fontWeight:800, color:s.color, fontFamily:"'Playfair Display', Georgia, serif" }}>{s.val}</div>
          <div style={{ fontSize:11, color:"#888", marginTop:2, fontFamily:"'DM Mono', monospace", textTransform:"uppercase", letterSpacing:"0.06em" }}>{s.label}</div>
        </div>
      ))}
    </div>
  );
}

// ── Main App ──────────────────────────────────────────────────────────────────
export default function App() {
  const [rows, setRows] = useState(null);
  const [editRow, setEditRow] = useState(null);
  const [addPhase, setAddPhase] = useState(null);
  const [saved, setSaved] = useState(false);
  const [search, setSearch] = useState("");
  const [filterPhase, setFilterPhase] = useState("All");

  const flashSaved = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  // Load from Supabase on mount; seed table if empty
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data, error } = await supabase.from(ROWS_TABLE).select("*").order("created_at", { ascending: true });
      if (cancelled) return;
      if (error) {
        console.error("Load failed:", error);
        setRows(SEED_DATA);
        return;
      }
      if (!data || data.length === 0) {
        const seed = SEED_DATA.map((r, i) => ({ ...r, sort_order: i }));
        const { error: seedErr } = await supabase.from(ROWS_TABLE).insert(seed);
        if (seedErr) console.error("Seed failed:", seedErr);
        setRows(seed);
      } else {
        setRows(data);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Realtime sync — other users' changes appear live
  useEffect(() => {
    const channel = supabase
      .channel("sdlc-rows-changes")
      .on("postgres_changes", { event: "*", schema: "public", table: ROWS_TABLE }, (payload) => {
        setRows(curr => {
          if (!curr) return curr;
          if (payload.eventType === "INSERT") {
            if (curr.some(r => r.id === payload.new.id)) return curr;
            return [...curr, payload.new];
          }
          if (payload.eventType === "UPDATE") {
            return curr.map(r => r.id === payload.new.id ? payload.new : r);
          }
          if (payload.eventType === "DELETE") {
            return curr.filter(r => r.id !== payload.old.id);
          }
          return curr;
        });
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  const saveEdit = async (form) => {
    const exists = rows.some(r => r.id === form.id);
    setRows(exists ? rows.map(r => r.id === form.id ? form : r) : [...rows, form]);
    setEditRow(null);
    setAddPhase(null);
    const { error } = await supabase.from(ROWS_TABLE).upsert(form);
    if (error) { alert(`Save failed: ${error.message}`); return; }
    flashSaved();
  };

  const saveAdd = (form) => saveEdit(form);

  const deleteRow = async (id) => {
    if (!window.confirm("Delete this sub-activity?")) return;
    const row = rows.find(r => r.id === id);
    setRows(rows.filter(r => r.id !== id));
    if (row?.attachments?.length) {
      const paths = row.attachments.map(a => a.path).filter(Boolean);
      if (paths.length) await supabase.storage.from(ATTACHMENTS_BUCKET).remove(paths);
    }
    const { error } = await supabase.from(ROWS_TABLE).delete().eq("id", id);
    if (error) alert(`Delete failed: ${error.message}`);
    else flashSaved();
  };

  if (!rows) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:"100vh", fontFamily:"Georgia, serif", color:"#555", fontSize:16 }}>
      Loading framework data…
    </div>
  );

  const filtered = rows.filter(r => {
    const q = search.toLowerCase();
    const matchPhase = filterPhase === "All" || r.phase === filterPhase;
    const matchSearch = !q || r.subActivity.toLowerCase().includes(q) || r.claudeSolution.toLowerCase().includes(q) || r.ideaBrief.toLowerCase().includes(q);
    return matchPhase && matchSearch;
  });

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=DM+Mono:wght@400;500&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&display=swap');
        * { box-sizing: border-box; margin:0; padding:0; }
        body { background:#f2f1ee; }
        textarea:focus, input:focus { border-color:#185FA5 !important; box-shadow:0 0 0 3px rgba(24,95,165,0.12); }
        ::-webkit-scrollbar { width:6px; } ::-webkit-scrollbar-track { background:#f0f0f0; } ::-webkit-scrollbar-thumb { background:#ccc; border-radius:3px; }
      `}</style>

      {/* Header */}
      <div style={{ background:"#1E2761", padding:"0", position:"sticky", top:0, zIndex:100, boxShadow:"0 4px 20px rgba(0,0,0,0.25)" }}>
        <div style={{ maxWidth:1400, margin:"0 auto", padding:"18px 28px", display:"flex", alignItems:"center", gap:16 }}>
          <div style={{ flex:1 }}>
            <div style={{ color:"rgba(255,255,255,0.55)", fontSize:11, fontFamily:"'DM Mono', monospace", letterSpacing:"0.12em", textTransform:"uppercase" }}>SAP S/4HANA · GenAI Framework</div>
            <div style={{ color:"#fff", fontSize:22, fontWeight:800, fontFamily:"'Playfair Display', Georgia, serif", marginTop:2 }}>Claude SDLC Idea Portal</div>
          </div>
          {saved && <div style={{ background:"rgba(255,255,255,0.15)", color:"#fff", padding:"6px 14px", borderRadius:20, fontSize:12, fontWeight:600 }}>✓ Saved</div>}
        </div>
        {/* filter bar */}
        <div style={{ background:"rgba(255,255,255,0.07)", borderTop:"1px solid rgba(255,255,255,0.1)", padding:"10px 28px" }}>
          <div style={{ maxWidth:1400, margin:"0 auto", display:"flex", gap:10, alignItems:"center", flexWrap:"wrap" }}>
            <input value={search} onChange={e=>setSearch(e.target.value)}
              placeholder="Search sub-activities, solutions, ideas…"
              style={{ flex:1, minWidth:220, background:"rgba(255,255,255,0.12)", border:"1px solid rgba(255,255,255,0.2)", borderRadius:8, padding:"8px 14px", color:"#fff", fontSize:13, outline:"none" }} />
            <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
              {["All",...PHASES].map(p => (
                <button key={p} onClick={() => setFilterPhase(p)}
                  style={{ padding:"6px 14px", borderRadius:20, border:"1.5px solid", fontSize:12, fontWeight:600, cursor:"pointer", transition:"all 0.15s",
                    background: filterPhase===p ? (p==="All"?"#fff":PHASE_META[p]?.color||"#fff") : "transparent",
                    color: filterPhase===p ? (p==="All"?"#1E2761":"#fff") : "rgba(255,255,255,0.7)",
                    borderColor: filterPhase===p ? "transparent" : "rgba(255,255,255,0.25)" }}>
                  {p==="All" ? "All Phases" : (PHASE_META[p]?.icon+" "+p)}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{ maxWidth:1400, margin:"0 auto", padding:"24px 28px" }}>
        <StatsBar rows={rows} />

        {PHASES.filter(p => filterPhase==="All" || filterPhase===p).map(phase => {
          const phaseRows = filtered.filter(r => r.phase === phase);
          if (filterPhase !== "All" && filterPhase !== phase) return null;
          return (
            <PhaseSection key={phase} phase={phase} rows={phaseRows}
              onEdit={row => setEditRow(row)}
              onAdd={ph => setAddPhase(ph)}
              onDelete={deleteRow} />
          );
        })}

        {filtered.length === 0 && (
          <div style={{ textAlign:"center", padding:"60px 20px", color:"#aaa", fontSize:16 }}>
            No rows match your search.
          </div>
        )}
      </div>

      {/* Modals */}
      {editRow && <EditModal row={editRow} onSave={saveEdit} onClose={() => setEditRow(null)} />}
      {addPhase && <AddRowModal phase={addPhase} onSave={saveAdd} onClose={() => setAddPhase(null)} />}
    </>
  );
}
