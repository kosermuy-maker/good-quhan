"""Offline restore and deterministic logical comparison. Never emit row values."""
import hashlib, json, sqlite3, sys, os
from pathlib import Path

def require(ok):
    if not ok:
        raise ValueError("verification failed")

def audit(db):
    require(db.execute("PRAGMA integrity_check").fetchall()==[("ok",)])
    require(not db.execute("PRAGMA foreign_key_check").fetchall())
    tables={}
    for name, in db.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"):
        require(name.replace('_','').isalnum())
        rows=db.execute('SELECT * FROM "' + name + '"')
        cols=[c[0] for c in rows.description]
        def encode(obj):
            return json.dumps(obj,ensure_ascii=False,separators=(',',':'),default=lambda v:dict(blob=v.hex())).encode()
        values=sorted(encode(row) for row in rows)
        tables[name]=[len(values), hashlib.sha256(b'\n'.join([encode(cols),*values])).hexdigest()]
    return tables

def main(folder):
    info=json.loads((folder/'manifest.json').read_bytes())['sql']
    sql=(folder/'production.sql').read_bytes()
    require(len(sql)==info['bytes'] and hashlib.sha256(sql).hexdigest()==info['sha256'])
    raw=folder/'original.sqlite'
    target=folder/'stage.sqlite'
    require(not raw.exists() and not target.exists())
    src=sqlite3.connect(raw)
    src.set_authorizer(lambda action,*args: sqlite3.SQLITE_DENY if action in (sqlite3.SQLITE_ATTACH,sqlite3.SQLITE_DETACH) else sqlite3.SQLITE_OK)
    src.executescript(sql.decode('utf-8-sig'))
    src.commit()
    before=audit(src)
    require({k:v[0] for k,v in before.items()}==info['table_counts'])
    dst=sqlite3.connect(target)
    src.backup(dst)
    src.close()
    dst.execute('PRAGMA foreign_keys=ON')
    migrations=sorted((Path(__file__).resolve().parents[2]/'server/migrations').glob('*.sql'))
    require(len(migrations)==12)
    dst.executescript('BEGIN IMMEDIATE;\n'+'\n'.join(m.read_text(encoding='utf8') for m in migrations)+'\nCOMMIT;')
    after=audit(dst)
    require(all(after[k]==v for k,v in before.items()))
    require(set(after)-set(before) <= {'memory_wall','future_letters'})
    require(dst.execute('SELECT count(*) FROM journal WHERE id=1 AND json_valid(data)').fetchone()[0]==1)
    dst.close()
    (folder/'audit.json').write_text(json.dumps(dict(before=before,after=after),indent=2))
    print('Verified',len(before),len(after),sum(v[0] for k,v in before.items() if k!='sqlite_sequence'))

if __name__=='__main__':
    os.umask(0o077)
    try:
        if sys.argv[1]=='restore':
            main(Path(sys.argv[2]))
        else:
            db=sqlite3.connect(Path(sys.argv[2]).resolve().as_uri()+'?mode=ro',uri=True)
            print(json.dumps(audit(db),sort_keys=True))
    except Exception as e:
        sys.exit('Failed '+type(e).__name__+' at '+str(e.__traceback__.tb_next.tb_lineno if e.__traceback__.tb_next else 0))
