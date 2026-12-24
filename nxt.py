# 次に作る分を表示: python3 nxt.py <店> <件数>
import json,sys
from urllib.parse import unquote_plus,quote_plus,unquote
Q=json.load(open('queue.json'));done={json.loads(l)['n'] for l in open('issued.jsonl')}
shop,n=sys.argv[1],int(sys.argv[2]);k=0;hold=0;left=0
for i,x in enumerate(Q):
  if x['shop']!=shop:continue
  w=unquote_plus(x['dest'])
  import re
  if re.search(r'[ （(]ウィ([ ）)/]|$)',w): hold+=1;continue
  if i in done: continue
  left+=1
  if k<n:
    q=w.split('q=' if shop=='himaraya' else 'swrd=',1)[1] if shop!='rakuten' else w.split('/mall/',1)[1].rstrip('/')
    print(i,q,'' if q==x['text'] else x['text'],sep='|');k+=1
print('残り',left,'後回し',hold)
