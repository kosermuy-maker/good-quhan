import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seasonalSky, sunlight } from '../src/utils/studyClock.js'
import { prowl } from '../src/components/room3d/prowl.js'

test('Beijing sunrise, twilight, winter and local preview', () => {
  const noon = Date.UTC(2026,6,7,4)
  assert.equal(sunlight(noon),1)
  assert.equal(sunlight(noon+12*3600000),0)
  assert.ok(Math.abs(sunlight(noon+6*3600000)-.5)<.001)
  assert.equal(sunlight(noon,'night'),0)
  assert.equal(seasonalSky('snow', noon),'rain')
  assert.equal(seasonalSky('snow', Date.UTC(2026,11,7)),'snow')
})

test('cat leaves bed, pauses, returns to sleep, and stays put with reduced motion',()=>{
  assert.equal(prowl(11,false,2).offset,2)
  assert.equal(prowl(19,false,2).reverse,true)
  assert.equal(prowl(25,false,2).asleep,true)
  assert.equal(prowl(8,true,2).offset,0)
})
