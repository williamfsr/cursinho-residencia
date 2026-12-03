#!/usr/bin/env python3
"""Regenera data/questions.json a partir dos .txt em fontes/questoes/.

Uso (dentro da pasta do site):  python3 fontes/gerar_questoes.py

Formato de cada questão:
  @ ÁREA|número-do-tópico|dificuldade(1-3)
  enunciado...
  A) ...  B) ...  C) ...  D) ...
  = B
  > comentário

O número do tópico é o "id" em data/syllabus.json. As alternativas são
embaralhadas de forma fixa (semente) ao gerar, para o gabarito não ficar viciado.
"""
import re, json, random, glob, os

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.dirname(AQUI)
S = json.load(open(os.path.join(RAIZ, 'data/syllabus.json'), encoding='utf-8'))
topics = {t['id']: t for t in S['topics']}
areas = {a['id'] for a in S['areas']}
out, erros = [], []

for f in sorted(glob.glob(os.path.join(AQUI, 'questoes/*.txt'))):
    for b in re.split(r'\n(?=@\s)', open(f, encoding='utf-8').read()):
        b = b.strip()
        if not b.startswith('@'):
            continue
        L = b.split('\n')
        head = [x.strip() for x in L.pop(0)[1:].split('|')]
        a, t = head[0], int(head[1])
        d = int(head[2]) if len(head) > 2 else 2
        q, o, c, e, st = '', [], None, '', 'q'
        for ln in L:
            m = re.match(r'^\s*([A-E])\)\s+(.*)', ln)
            if m:
                o.append(m.group(2).strip()); st = 'o'; continue
            m = re.match(r'^\s*=\s*([A-E])', ln)
            if m:
                c = ord(m.group(1)) - 65; st = 'g'; continue
            m = re.match(r'^\s*>\s*(.*)', ln)
            if m:
                e = m.group(1).strip(); st = 'e'; continue
            if st == 'q':
                q += ('\n' if q else '') + ln
            elif st == 'e':
                e += ' ' + ln.strip()
        q = q.strip()
        if a not in areas or t not in topics or topics[t]['a'] != a or c is None or c >= len(o) or len(o) < 4 or not e:
            erros.append((os.path.basename(f), a, t, q[:50]))
            continue
        out.append(dict(a=a, t=t, q=q, o=o, c=c, e=e, d=d))

for i, x in enumerate(out):
    r = random.Random(1000 + i)
    idx = list(range(len(x['o'])))
    r.shuffle(idx)
    x['c'] = idx.index(x['c'])
    x['o'] = [x['o'][j] for j in idx]
    x['id'] = f'q{i+1:03d}'
    x['src'] = 'Autoral'

print(len(out), 'questões;', 'ERROS:' if erros else 'sem erros', erros)
if not erros:
    ordem = ['id', 'a', 't', 'q', 'o', 'c', 'e', 'd', 'src']
    json.dump([{k: x[k] for k in ordem} for x in out],
              open(os.path.join(RAIZ, 'data/questions.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=0)
