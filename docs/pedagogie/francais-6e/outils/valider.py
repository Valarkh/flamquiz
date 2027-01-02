#!/usr/bin/env python3
"""Contrôle de structure. Usage : python3 docs/pedagogie/francais-6e/outils/valider.py"""
import json,glob,os,collections,sys,re
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
plan={l['id']:l for l in json.load(open(os.path.join(R,'PLAN-PRODUCTION-6E.json'),encoding='utf-8'))['lecons']}
L=[json.load(open(f,encoding='utf-8')) for f in sorted(glob.glob(os.path.join(R,'lecons','*.json')))]
err=[];ids=collections.Counter();en=collections.Counter();pos=collections.Counter();long=[];n=0
done={d['id'] for d in L}
for d in L:
    i=d['id']
    if i not in plan: err.append(i+': hors plan')
    for p in d['prerequis']:
        if p not in done: err.append(i+': prérequis non rédigé '+p)
    for c in d['questions_comprehension']:
        if not isinstance(c,dict) or not all(c.get(k) for k in ('question','reponse_attendue','explication','criteres_de_correction')): err.append(i+': compréhension')
    own={e['id'] for e in d['exercices']}
    for p in ('application','reinvestissement','transfert'):
        if not any(e['palier']==p for e in d['exercices']): err.append(i+': palier '+p)
    if 'evaluation' in d and d['evaluation']['bareme']!=sum(q['points'] for q in d['evaluation']['questions']): err.append(i+': barème')
    for e in d['exercices']:
        n+=1;ids[e['id']]+=1;en[(e['enonce'],str(e.get('choix')))]+=1
        if not e.get('explication'): err.append(e['id']+': explication')
        if e['type']=='qcm':
            c=e['choix'];r=e['reponse'];pos[r]+=1
            if len(set(c))!=len(c) or not 0<=r<len(c): err.append(e['id']+': choix')
            if set(e['retours_erreurs'])!={str(k) for k in range(len(c)) if k!=r}: err.append(e['id']+': retours')
            if e['consolidation'] not in own or e['transfert'] not in own: err.append(e['id']+': lien')
            m=max(len(x) for k,x in enumerate(c) if k!=r)
            if len(c[r])>1.6*m and len(c[r])-m>6: long.append(e['id'])
        elif not e.get('reponse_attendue'): err.append(e['id']+': réponse')
err+=[f"doublon {k}" for k,v in ids.items() if v>1]+[f"énoncé en double {k}" for k,v in en.items() if v>1]
print(f"leçons={len(L)} exercices={n} qcm={sum(pos.values())} position={dict(sorted(pos.items()))} réponses_trop_longues={len(long)} erreurs={len(err)}")
for x in long+err: print(x)
sys.exit(1 if err else 0)
