(()=>{
 const freeze=o=>{if(o&&typeof o==='object'){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
 const types=freeze({
 personal:{label:'Personal',groups:{}},
 business:{label:'Business',groups:{
 Executive:[['overview','Company overview','Performance, priorities and next actions'],['revenue','Company profile & briefing','Business profile, offer and management review','profile']],
 Sales:[['revenue','CRM & leads','Opportunities, contacts and pipeline','pipeline'],['revenue','Lead research & missions','Source evidence and research runs','research'],['revenue','Follow-ups & sales drafts','Review drafts and prepare next actions','campaigns']],
 Marketing:[['revenue','Campaign preparation','Campaign briefs and review-ready copy','campaigns'],['revenue','Market research','Reviewed sources and research evidence','research'],['revenue','Brand & positioning','Company offer, target market and brand','profile']],
 Operations:[['project','Projects','Shared project management'],['task','Tasks & handoffs','Assign and track delivery'],['document','Documents','Shared business records'],['maps','Mindmaps','Workspace knowledge'],['revenue','Connections & inbox','Integration status and manual reply triage','connections']],
 Finance:[['finance','Income, expenses & receipts','Recorded transactions and linked revenue']],
 People:[['members','Team & permissions','Workspace members and access']]
 }},
 ugc_travel:{label:'UGC Travel',groups:{
 Discover:[['ugc_discovery','Discovery','Review public sources'],['ugc_properties','Properties','Locations and contacts']],
 Connect:[['ugc_outreach','Outreach','Manual activity history'],['ugc_collaborations','Collaborations','Stages and terms']],
 Create:[['ugc_proposals','Proposals & Moodboards','Briefs and revisions'],['ugc_content','Content Studio','Deliverables']],
 Travel:[['ugc_travel','Travel Planner','Stays and deadlines']],
 Execute:[['task','Tasks','Shared tasks'],['document','Resources','Documents'],['maps','Mindmaps','Workspace knowledge']],
 Team:[['ugc_team','AI Workforce','Public property discovery (review required)'],['members','Members','Workspace settings']]
 }}});
 const get=t=>Object.hasOwn(types,t)?types[t]:types.business,groups=t=>get(t).groups;
 const modules=t=>Object.freeze([...new Set([...Object.values(groups(t)).flat().map(x=>x[0]),...(t==='ugc_travel'?['overview']:[])])]);
 window.JarvisWorkspaceRegistry6=freeze({get,groups,modules,isAllowed:(t,m)=>modules(t).includes(m),label:t=>get(t).label});
})();
