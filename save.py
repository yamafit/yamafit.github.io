# 使い方: python3 save.py <queue番号> < コード   発行コードは変えずに保存。合わなければ保存しない
import json,sys,re,html,datetime,os
from urllib.parse import unquote,urlsplit
i=int(sys.argv[1]);q=json.load(open('queue.json'))[i];c=sys.stdin.read()
if c.endswith('\n'):c=c[:-1]
MAT={'himaraya':'4BEE11+9E68DU+575I+BW8O2','alpen':'4BEET5+EXMG1E+3OSK+BW8O2','rakuten':'4BEE10+169SQA+2HOM+BW8O1'}[q['shop']]
err=[]
m=re.match(r'<a href="([^"]+)" rel="nofollow">([^<]*)</a>',c)
if not m: sys.exit('NG: 形が違う')
h,t=m.group(1),html.unescape(m.group(2))
if t!=q['text']:err.append('商品名')
if 'a8mat='+MAT not in h or any(x!=MAT for x in re.findall(r'a8mat=([^&"]+)',c)):err.append('サイト')
if '169TI2' in c or '9E695M' in c:err.append('RUN FIT')
r=unquote(h.split('a8ejpredirect=',1)[1])
if q['shop']=='rakuten':
    p=re.search(r'\?pc=([^&]+)&m=([^&]+)',r)
    ds=[unquote(x) for x in p.groups()] if p else []
else: ds=[r]
if not ds or any(d!=q['dest'] for d in ds):err.append('飛び先 '+str(ds))
if err: sys.exit('NG: '+' / '.join(err))
L='issued.jsonl';done={json.loads(l)['n'] for l in open(L)} if os.path.exists(L) else set()
if i in done: sys.exit('保存済み')
open(L,'a').write(json.dumps({'n':i,'shop':q['shop'],'text':t,'dest':q['dest'],'ids':q['ids'],'site':'yamafit','code':c,'at':datetime.datetime.utcnow().isoformat()},ensure_ascii=False)+'\n')
print('OK',i,len(done)+1,'件目')
