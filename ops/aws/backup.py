"""Root-owned staging maintenance. No imports from deployed application."""
import sqlite3, time, os, sys, tempfile, shutil, subprocess, fcntl
from pathlib import Path
os.umask(0o077)
folder=Path('/var/backups/quhan-stage')
live=Path('/var/lib/quhan-stage/study.sqlite')
lock=(folder/'lock').open('a')
fcntl.flock(lock,fcntl.LOCK_EX)
def verify(conn):
    conn.execute("PRAGMA trusted_schema=OFF")
    if conn.execute('PRAGMA integrity_check').fetchall()!=[('ok',)] or conn.execute('PRAGMA foreign_key_check').fetchone():
        raise ValueError('Invalid snapshot')
    if not conn.execute('SELECT 1 FROM journal WHERE id=1 AND json_valid(data)').fetchone():
        raise ValueError('Missing journal')
def copy(src,dest):
    if src.is_symlink() or not src.is_file() or dest.exists():
        raise ValueError('Unsafe path')
    db=sqlite3.connect(src.as_uri()+'?mode=ro',uri=True)
    out=sqlite3.connect(dest)
    db.backup(out)
    db.close()
    verify(out)
    out.close()
def backup():
    dest=folder/('auto-'+str(time.time_ns())+'.sqlite')
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        stage=Path(tmp)/'verified.sqlite'
        copy(live,stage)
        os.replace(stage,dest)
    for old in sorted(folder.glob('auto-*.sqlite'))[:-28]:
        old.unlink()
    print(dest.name)
if len(sys.argv)==1:
    backup()
elif len(sys.argv)==3 and sys.argv[1]=='restore':
    name=sys.argv[2]
    if Path(name).name!=name or not name.endswith('.sqlite'):sys.exit(2)
    if subprocess.check_output(['systemctl','show','-p','ActiveState','--value','quhan-stage']).strip()!=b'inactive':
        sys.exit('Stop quhan-stage before restoring')
    with tempfile.TemporaryDirectory(dir=folder) as tmp:
        candidate=Path(tmp)/'candidate.sqlite'
        copy(folder/name,candidate)
        backup()
        shutil.chown(candidate,'quhanstage','quhanstage')
        with sqlite3.connect(live) as db:
            if db.execute('PRAGMA wal_checkpoint(TRUNCATE)').fetchone()[0]:sys.exit('Database busy')
        db.close()
        for suffix in ['-wal','-shm']:
            Path(str(live)+suffix).unlink(missing_ok=True)
        os.replace(candidate,live)
else:sys.exit(2)
