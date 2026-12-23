import test from 'node:test'
import assert from 'node:assert/strict'
import {framePolicy} from '../ops/aws/policy.mjs'

test('only the Bottle Tide dialog allows same-origin framing', () => {
  assert.equal(framePolicy('/experiences/bottle-tide/index.html'), 'SAMEORIGIN')
  for (const path of ['/index.html','/api/study','/experiences/other/index.html','/experiences/bottle-tide/index.html.bak']) {
    assert.equal(framePolicy(path), 'DENY')
  }
})
