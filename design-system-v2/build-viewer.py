#!/usr/bin/env python3
"""Regenerates tokens.css (local only) and cards.json for viewer.html. Run from design-system-v2/."""
import json,re,glob,os
root=os.path.dirname(os.path.abspath(__file__))
t=json.load(open(root+'/project/tokens.json'))
o=':root{\n'
for k in t['color']['tokens']: o+=f"--{k['name']}:{k['value']};\n"
for fam in ['spacing','radius','shadow','size','duration','easing','zIndex']:
    for k in t[fam]['tokens']: o+=f"--{k['name']}:{k['value']};\n"
o+='--font-sans:'+t['type']['families']['sans']+';--font-mono:'+t['type']['families']['mono']+';\n}\n'
open(root+'/tokens.css','w').write(o)
cards=[]
for p in sorted(glob.glob(root+'/project/components/*/preview.html')):
    n=p.split('/')[-2]; first=open(p).readline()
    g=re.search(r'group="([^"]*)"',first); h=re.search(r'height=(\d+)',first); w=re.search(r'width=(\d+)',first); s=re.search(r'subtitle="([^"]*)"',first)
    cards.append({'name':n,'group':g.group(1) if g else 'Other','height':int(h.group(1)) if h else 200,'width':int(w.group(1)) if w else 0,'subtitle':s.group(1) if s else '','readme':os.path.exists(os.path.dirname(p)+'/README.md')})
guides=[os.path.basename(x) for x in sorted(glob.glob(root+'/project/guides/*.md'))]
json.dump({'cards':cards,'guides':guides,'tokens':t},open(root+'/cards.json','w'),ensure_ascii=False)
print(len(cards),'cards',len(guides),'guides')
