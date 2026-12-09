# Đọc hộp thư thử (mail.tm). Thông tin đăng nhập nằm ở qa/be/secret/inbox.json (không commit).
import json, sys, time, urllib.request, re
cfg = json.load(open('qa/be/secret/inbox.json'))
def api(path):
    r = urllib.request.Request('https://api.mail.tm' + path, headers={'Authorization': 'Bearer ' + cfg['token'], 'Accept': 'application/json'})
    return json.load(urllib.request.urlopen(r, timeout=20))
want = int(sys.argv[1]) if len(sys.argv) > 1 else 0
for _ in range(12):
    ms = api('/messages')
    ms = ms.get('hydra:member', ms) if isinstance(ms, dict) else ms
    if len(ms) >= want: break
    time.sleep(5)
print(time.strftime('%H:%M:%S'), 'so thu:', len(ms))
for m in sorted(ms, key=lambda x: x['createdAt']):
    d = api('/messages/' + m['id'])
    text = re.sub(r'([?&]t=)[\w.\-]+', r'\1<token>', d.get('text') or '')
    print('---', m['createdAt'], '|', m['from']['address'], '|', m['subject'], '| html:', bool(d.get('html')))
    if '-v' in sys.argv: print(text[:900])
