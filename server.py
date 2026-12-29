"""Optional local model bridge. No file service except the built app."""
import json, os, re, webbrowser, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError
HOST='127.0.0.1:8787'
KEY=os.environ.pop('GEMINI_API_KEY','')
G='https://generativelanguage.googleapis.com/v1beta/models'
O='http://127.0.0.1:11434/api'
def fetch(url,data=None,google=False):
    headers={'Content-Type':'application/json'}
    if google:
        if not KEY: raise ValueError('Set GEMINI_API_KEY before launching the bridge.')
        headers['x-goog-api-key']=KEY
    req=Request(url,data=json.dumps(data).encode() if data else None,headers=headers)
    with urlopen(req,timeout=180) as r: return json.load(r)
def ask(q):
    g=q['provider']=='Gemini'
    if q['action']=='models':
        if g: return [m['name'].split('/')[-1] for m in fetch(G+'?pageSize=1000',google=True)['models'] if 'generateContent' in m.get('supportedGenerationMethods',[]) and 'gemini' in m['name']]
        return [m['name'] for m in fetch(O+'/tags')['models'] if not m.get('remote_model') and 'cloud' not in m['name']]
    model=q['model']
    if not re.fullmatch(r'[A-Za-z0-9._:/-]{1,150}',model) or '..' in model: raise ValueError('Invalid model')
    if g:
        if not q.get('consent') or '/' in model: raise ValueError('Confirm the Gemini request.')
        data={'contents':[{'parts':[{'text':q['prompt']}]}],'generationConfig':{'responseMimeType':'application/json','responseJsonSchema':q['schema']}}
        parts=fetch(G+'/'+model+':generateContent',data,True)['candidates'][0]['content']['parts']
        return json.loads(''.join(x.get('text','') for x in parts if not x.get('thought')))
    if model not in ask({'provider':'Ollama','action':'models'}): raise ValueError('Select an installed local model')
    data={'model':model,'stream':False,'messages':[{'role':'user','content':q['prompt']}],'format':q['schema'],'options':{'temperature':0,'num_ctx':32768}}
    return json.loads(fetch(O+'/chat',data)['message']['content'])
class Handler(BaseHTTPRequestHandler):
    def send(self,b,kind='application/json',code=200):
        self.send_response(code)
        self.send_header('Content-Type',kind+'; charset=utf-8')
        self.send_header('X-Frame-Options','DENY')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(b)
    def do_GET(self):
        if self.headers.get('Host')!=HOST or self.path!='/': return self.send_error(404)
        self.send(Path(__file__).with_name('ZOIA-Studio.html').read_bytes(),'text/html')
    def do_POST(self):
        if self.headers.get('Host')!=HOST or self.headers.get('Origin')!='http://'+HOST or self.path!='/model' or self.headers.get('Content-Type')!='application/json':return self.send_error(403)
        try:
            n=int(self.headers['Content-Length'])
            if not 0<n<1000000:raise ValueError('Prompt too large')
            result=ask(json.loads(self.rfile.read(n)))
        except HTTPError as e:result={'error':'Model service HTTP '+str(e.code)+'. Check model, schema support, key and quota.'}
        except Exception as e:result={'error':str(e)[:300]}
        self.send(json.dumps(result).encode())
if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',8787),Handler)
    print('http://'+HOST+' • Control-C to stop')
    threading.Timer(.6,lambda:webbrowser.open('http://'+HOST)).start()
    server.serve_forever()
