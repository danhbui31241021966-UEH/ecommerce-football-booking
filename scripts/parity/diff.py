import json,sys
m=json.load(open(sys.argv[1])); r=json.load(open(sys.argv[2]))
def flat(o,p=''):
    if isinstance(o,dict):
        for k,v in o.items(): yield from flat(v,p+'/'+k)
    else: yield p,o
for sec in [k for k in m if k not in('kind','base','at')]:
    a=dict(flat(m.get(sec,{}))); b=dict(flat(r.get(sec,{})))
    print('==',sec,'same' if a==b else 'DIFF')
    for k in sorted(set(a)|set(b)):
        if a.get(k)!=b.get(k): print(' ',k,'| mock:',a.get(k),'| real:',b.get(k))
