import json,pathlib,collections
P=pathlib.Path(__file__).resolve().parent.parent
R=json.load(open(P/'worker/data/data.json'))['roster'];G=json.load(open(P/'qa/server/character-grounding.json'));N=json.load(open(P/'catalog/reviewed-databook-facts.json'))
rows={str(r['id']):{'id':r['id'],'name':r['name'],'identityStatus':'unresolved' if r['id'] in (273,450,451) else 'established','facts':[]} for r in R}
sources=G['sources'].copy();sources.update({s['id']:s for s in N['sources']})
for cid,p in G['profiles'].items():
 if rows[cid]['identityStatus']=='unresolved':continue
 for f in p.get('claims',[]):
  if f.get('status')=='verified':
   rows[cid]['facts'].append({'id':f['id'],'characterId':int(cid),'field':f['field'],'value':f['value'],'status':'reviewed','cutoffStatus':'in_scope','sources':f.get('sourceIds',[]),'locator':f.get('cutoff',{}).get('note',''),'cutoffChapter':f.get('cutoff',{}).get('chapter'),'origin':'existing_reviewed_reference'})
for f in N['facts']:rows[str(f['characterId'])]['facts'].append(f)
# Candidate imports are retained separately offline, never bundled into the public asset or returned by API.
data={'version':'catalog-2026-11-11-v11','cutoffChapter':None,'scope':'all_published','characters':rows,'sources':sources,'metadata':{'characters':len(rows),'referenceFacts':sum(len(x['facts']) for x in rows.values()),'newDatabookFacts':len(N['facts']),'databookCharacters':len(set(f['characterId'] for f in N['facts'])),'heldIdentities':[273,450,451],'originalCandidateImportFacts':1510,'scope':'all_published','sourcePolicy':'Includes reviewed secondary references and translations. Original cards have not all been directly inspected.'}}
(P/'worker/data/catalog.json').write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')))
print(data['metadata'])

import re
p=P/'public/index.html';s=p.read_text();ids=sorted(set(f['characterId'] for f in N['facts']));s=re.sub(r'const DATABOOK_IDS = new Set\(\[[^\]]*\]\);','const DATABOOK_IDS = new Set('+json.dumps(ids)+');',s);p.write_text(s)
