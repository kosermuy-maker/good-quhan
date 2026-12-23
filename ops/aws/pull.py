"""Install the successful main build, never run deployment scripts from the archive."""
import os, re, sys, json, hashlib, subprocess, tempfile, tarfile, urllib.request, io
from pathlib import Path

REPO='kosermuy-maker/good-quhan'
ROOT=Path('/opt/quhan-stage')
MAX=24*1024*1024

def get(path,binary=False):
    host='https://github.com/' if binary else 'https://api.github.com/repos/'
    req=urllib.request.Request(host+REPO+'/'+path,headers={'User-Agent':'moonlight-stage'})
    with urllib.request.urlopen(req,timeout=30) as response:
        if not response.url.startswith('https://'): raise ValueError('redirect')
        data=response.read(MAX+1)
        if len(data)>MAX: raise ValueError('size')
        return data if binary else json.loads(data)

def fetch():
    sha=get('commits/main')['sha']
    if not re.fullmatch('[0-9a-f]{40}',sha): raise ValueError('sha')
    if (ROOT/'current').resolve().name.startswith(sha+'-'): return
    path='actions/workflows/ohio.yml/runs?branch=main&head_sha='+sha+'&per_page=10'
    runs=get(path)['workflow_runs']
    run=next((r for r in runs if r['head_sha']==sha and r['head_branch']=='main' and
        r['head_repository']['full_name']==REPO and r['event'] in ('push','workflow_dispatch') and
        r['conclusion']=='success'),None)
    if not run:return
    rid=int(run['id'])
    attempt=int(run['run_attempt'])
    jobs=get(f'actions/runs/{rid}/attempts/{attempt}/jobs')['jobs']
    hashes=[j['name'][7:] for j in jobs if j['conclusion']=='success' and re.fullmatch('bundle-[a-f0-9]{64}',j['name'])]
    if len(hashes)!=1:raise ValueError('missing job checksum')
    data=get(f'releases/download/ohio-{sha}-{rid}-{attempt}/moonlight.tgz',True)
    if hashlib.sha256(data).hexdigest()!=hashes[0]:raise ValueError('checksum')
    if get('commits/main')['sha']!=sha:return
    sys.stdout.buffer.write(f'{sha}-{rid}{attempt:04d}\n'.encode()+data)

def install():
    os.umask(0o022)
    packet=subprocess.check_output(['/usr/sbin/runuser','-u','quhanpull','--','/usr/bin/python3','-I',__file__,'fetch'],timeout=150)
    if not packet:return
    name,data=packet.split(b'\n',1)
    name=name.decode('ascii')
    if not re.fullmatch('[a-f0-9]{40}-[0-9]+',name):raise ValueError('version')
    target=ROOT/'releases'/name
    if target.exists():raise ValueError('already attempted, inspect manually')
    total=0
    with tempfile.TemporaryDirectory(dir=ROOT/'releases') as tmp:
        with tarfile.open(fileobj=io.BytesIO(data),mode='r|gz') as archive:
            for i,item in enumerate(archive):
                if i>2000:raise ValueError('too many files')
                if item.isdir():continue
                path=item.name
                total+=item.size
                if (not item.isfile() or item.size<0 or total>64*1024*1024 or '..' in Path(path).parts or
                    not re.fullmatch(r'(dist/[^\\]+|server/migrations/[a-z0-9_]+\.sql|ops/aws/service\.mjs)',path)):
                    raise ValueError('invalid entry')
                dest=Path(tmp)/path
                dest.parent.mkdir(parents=True,exist_ok=True)
                with dest.open('xb') as out:out.write(archive.extractfile(item).read())
        os.chmod(tmp,0o755)
        os.rename(tmp,target)
    subprocess.run(['/usr/local/libexec/quhan-stage-activate',name],check=True)
    print('Activated',name)

if __name__=='__main__':
    if sys.argv[1:]==['fetch']:fetch()
    else:install()
