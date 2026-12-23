import test from 'node:test'
import assert from 'node:assert/strict'
import {generateKeyPairSync, sign} from 'node:crypto'
import {accessRoles, validAccessPins, verifyAccessIdentity, listenerEnvironment, workerHeaders} from '../ops/aws/access.mjs'

const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048})
const jwk = {...publicKey.export({format: 'jwk'}), kid: 'test-key'}
const now = 2_000_000_000
const config = {
  issuer: 'https://test.cloudflareaccess.com', audience: 'test-audience',
  keys: [jwk], emails: {owner: 'owner@example.test', admin: 'admin@example.test'}
}
const claims = {iss: config.issuer, aud: [config.audience], type: 'app',
  email: config.emails.owner, sub: 'test-owner-subject', exp: now + 600, nbf: now - 30}
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url')
const issue = (payload = claims, header = {alg: 'RS256', kid: jwk.kid}) => {
  const data = encode(header) + '.' + encode(payload)
  return data + '.' + sign('RSA-SHA256', Buffer.from(data), privateKey).toString('base64url')
}
const check = (token, settings = config, time = now) => verifyAccessIdentity(token, settings, time)

test('only signed emails selected by a complete and distinct role map authorize room requests', () => {
  assert.deepEqual(check(issue()), {email: config.emails.owner, role: 'owner', sub: claims.sub})
  assert.deepEqual(check(issue({...claims, email: 'ADMIN@EXAMPLE.TEST', sub: 'test-admin-subject', role:'owner'})),
    {email: config.emails.admin, role:'admin', sub:'test-admin-subject'})
  assert.equal(check(issue({...claims, email:'unknown@example.test'})), null)
  assert.equal(check(issue(), {...config, emails: {admin: config.emails.admin}}), null)
  assert.equal(accessRoles({...config, emails: {owner:'same@EXAMPLE.TEST',admin:'same@example.test'}}), null)
})

test('Access app token signature, key ID, algorithm, issuer, audience, type and timestamps all apply', () => {
  for(const change of [
    {iss:'https://untrusted.test'}, {aud:['wrong-audience']}, {type:'org'},
    {exp:now}, {exp:String(now+1000)}, {nbf:now+1}, {nbf:String(now-1)},
    {sub:''}, {sub:null}, {email:undefined}, {common_name:'service-token'}
  ]) assert.equal(check(issue({...claims,...change})), null, JSON.stringify(change))
  assert.equal(check(issue(claims, {alg:'none',kid:jwk.kid})), null)
  assert.equal(check(issue(claims, {alg:'HS256',kid:jwk.kid})), null)
  assert.equal(check(issue(claims, {alg:'RS256',kid:'unknown-key'})), null)
  assert.equal(check(issue(),config,claims.exp),null)
  const [header,,signature] = issue().split('.')
  assert.equal(check(header+'.'+encode({...claims,email:config.emails.admin})+'.'+signature), null)
  assert.equal(check(issue(), {...config,keys:[]}),null)
  assert.equal(check(issue(), {...config,keys:[jwk,jwk]}),null)
  assert.equal(check(issue()+'garbage'),null)
  assert.equal(check('not.a.valid.token'),null)
  assert.equal(check(undefined),null)
  assert.equal(check([issue(),issue()]),null)
})

test('listener boundary strips spoofed identity headers and overrides stale configuration', () => {
  const base = {room:'unrelated',QUHAN_VERIFIED_ACCESS:{role:'admin'},QUHAN_ACCESS_STORE:{fake:true}}
  const identity = check(issue())
  const store = {fixture:true}
  const preview = listenerEnvironment(base,false,identity,store)
  assert.equal(preview.QUHAN_VERIFIED_ACCESS,undefined)
  assert.equal(preview.QUHAN_ACCESS_STORE,undefined)
  const room = listenerEnvironment(base,true,identity,store)
  assert.deepEqual(room.QUHAN_VERIFIED_ACCESS,identity)
  assert.equal(room.QUHAN_ACCESS_STORE,store)
  const headers = workerHeaders({'Cf-Access-Authenticated-User-Email':'spoofed@example.test',
    'Cf-Access-Jwt-Assertion':issue(),'Quhan-Verified-Access':'admin',authorization:'Bearer test','content-type':'application/json',
    cookie:'test=value'})
  for(const name of ['cf-access-authenticated-user-email','cf-access-jwt-assertion','quhan-verified-access']) assert.equal(headers.has(name),false)
  assert.equal(headers.get('authorization'),'Bearer test')
  assert.equal(headers.get('content-type'),'application/json')
  assert.equal(headers.get('cookie'),'test=value')
})

test('formal roles require distinct 3–12 digit PIN strings in private config', () => {
  assert.equal(validAccessPins('138','9901'),true)
  for(const pair of [['123','123'],['02','9901'],['abc','9901'],['1234567890123','9901'],[123,'9901'],[undefined,'9901'],[' 123','9901'],['123','']]) assert.equal(validAccessPins(...pair),false)
})