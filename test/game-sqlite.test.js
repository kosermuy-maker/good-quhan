import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readdirSync,readFileSync} from 'node:fs'

test('the D1 migration chain applies to empty SQLite and preserves pre-attic notes',()=>{
  const dir=new URL('../server/migrations/',import.meta.url)
  const db=new DatabaseSync(':memory:')
  try{
    db.exec('PRAGMA foreign_keys=ON')
    for(const file of readdirSync(dir).filter(f=>f.endsWith('.sql')).sort()){
      if(file.startsWith('0011_')){
        db.prepare('INSERT INTO study_notes(id,request_id,body,sent_at) VALUES(?,?,?,?)').run('n','r','一页旧笔记',1)
      }
      db.exec(readFileSync(new URL(file,dir),'utf8'))
    }
    db.exec("INSERT INTO memory_wall VALUES(8,'n')")
    assert.throws(()=>db.exec("INSERT INTO memory_wall VALUES(1,'n')"),/UNIQUE/)
    assert.throws(()=>db.exec("INSERT INTO memory_wall VALUES(1,'missing')"),/FOREIGN KEY/)
    db.exec("DELETE FROM memory_wall WHERE slot=8")
    assert.equal(db.prepare('SELECT body FROM study_notes').get().body,'一页旧笔记')
    assert.throws(()=>db.exec("INSERT INTO memory_wall VALUES(9,'n')"),/CHECK/)
    db.exec("INSERT INTO future_letters VALUES('f','admin','r','明天',99,0)")
    assert.throws(()=>db.exec("INSERT INTO future_letters VALUES('other','admin','r','明天',99,0)"),/UNIQUE/)
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok')
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
  }finally{db.close()}
})
