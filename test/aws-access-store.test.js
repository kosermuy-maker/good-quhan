import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { DatabaseSync } from 'node:sqlite'
import { openAccessStore } from '../ops/aws/access-store.mjs'

const person={email:'reader@example.test',role:'owner',sub:'dev-person'}
const other={email:'keeper@example.test',role:'admin',sub:'dev-keeper'}
const fakePin='86473'

test('access PIN limiter survives service restarts and new browsers, isolates identities, and releases after five minutes',()=>{
  const root=mkdtempSync(join(tmpdir(),'study-access-test-')),file=join(root,'auth.sqlite')
  let now=Date.UTC(2030,1,1),store=openAccessStore(file,()=>now)
  const restart=()=>{store.close();store=openAccessStore(file,()=>now)}
  try{
    for(let i=0;i<8;i++)assert.equal(store.checkPin(person,undefined,fakePin).status,401)
    assert.ok(store.checkPin(person,fakePin,fakePin).ok)
    for(let i=0;i<4;i++){assert.equal(store.checkPin(person,'not-the-pin',fakePin).status,401);restart()}
    assert.equal(store.checkPin({...person,sub:'changed-sub'},'bad',fakePin).status,429)
    restart()
    assert.equal(store.checkPin(person,fakePin,fakePin).retryAfter,300)
    assert.ok(store.checkPin(other,fakePin,fakePin).ok)
    now+=299_000
    assert.equal(store.checkPin(person,fakePin,fakePin).retryAfter,1)
    now+=1000
    assert.ok(store.checkPin(person,fakePin,fakePin).ok)
    assert.equal(store.checkPin(person,'bad',fakePin).status,401)
    const check=new DatabaseSync(file,{readOnly:true})
    try{
      assert.deepEqual(check.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(x=>x.name),['attempts'])
      const row=check.prepare('SELECT * FROM attempts').get()
      assert.match(row.subject,/^[0-9a-f]{64}$/)
      assert.equal(row.failures,1)
    }finally{check.close()}
  }finally{store.close();rmSync(root,{recursive:true,force:true})}
})
