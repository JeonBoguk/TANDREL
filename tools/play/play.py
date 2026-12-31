# python play.py <포트> '<명령 목록 JSON>'
import sys,json,urllib.request
r=urllib.request.Request(f'http://127.0.0.1:{sys.argv[1]}/',data=json.dumps({'cmds':json.loads(sys.argv[2])}).encode('utf8'),method='POST'); print(urllib.request.urlopen(r,timeout=100).read().decode('utf8'))
