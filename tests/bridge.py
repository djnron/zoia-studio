"""Loopback integration and provider contract tests, no external calls."""
import sys,json,threading,urllib.request,urllib.error
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import server
from unittest.mock import patch
with server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler) as http:
 server.HOST='127.0.0.1:'+str(http.server_port)
 root='http://'+server.HOST
 threading.Thread(target=http.serve_forever,daemon=True).start()
 def post(body,origin=root):
  req=urllib.request.Request(root+'/model',data=json.dumps(body).encode(),headers={'Content-Type':'application/json','Origin':origin})
  return json.load(urllib.request.urlopen(req))
 assert urllib.request.urlopen(root+'/').read()==Path('ZOIA-Studio.html').read_bytes()
 try:post({},'https://example.org')
 except urllib.error.HTTPError as e:assert e.code==403
 else:raise AssertionError()
 def fake(url,data=None,google=False):
  if '/tags' in url:return {'models':[{'name':'local'},{'name':'test-cloud'}]}
  if 'pageSize' in url:return {'models':[{'name':'models/gemini-test','supportedGenerationMethods':['generateContent']}]}
  text=json.dumps({'answer':'fixture','commands':['set trim level_control 20000']})
  if google:
   assert data['generationConfig']['responseJsonSchema']['type']=='object'
   return {'candidates':[{'content':{'parts':[{'text':text}]}}]}
  assert not data['stream'] and data['format']['type']=='object'
  return {'message':{'content':text}}
 with patch.object(server,'fetch',fake):
  for provider in ['Ollama','Gemini']:
   models=post(dict(provider=provider,action='models'))
   assert len(models)==1
   body=dict(provider=provider,action='chat',model=models[0],prompt='test',schema={'type':'object'})
   if provider=='Gemini':assert 'error' in post(body)
   assert post(dict(body,consent=True))['answer']=='fixture'
 http.shutdown()
print('Loopback, origin rejection, provider fixture shapes and Gemini consent passed')
