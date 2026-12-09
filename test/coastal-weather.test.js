import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import { WEATHER, coastWeatherAt, makeCoastWeather } from '../src/components/room3d/coastalWeather.js'

test('shared weather uses fixed four-hour Beijing watches, including all five skies', () => {
  const slots = new Set()
  const base = Date.parse('2026-12-09T00:00:00+08:00')
  for (let i = 0; i < 30; i++) {
    const t = base + 4 * 3600000 * i
    const kind = coastWeatherAt(t)
    assert.ok(WEATHER[kind])
    assert.equal(coastWeatherAt(t + 4 * 3600000 - 1), kind)
    assert.equal(coastWeatherAt(Date.parse(new Date(t).toISOString())), kind)
    slots.add(kind)
  }
  assert.equal(slots.size, 5)
})

test('visible precipitation stays outside the cottage; reduced motion hides falling particles', () => {
  const field = makeCoastWeather({
    compact: true, width: 8.6, depth: 7.2,
    shore: { water: new T.Mesh(), pavers: new T.Mesh(), coast: () => 6.8, sandY: () => -.6, tide: -1.15 },
  })
  const fog = new T.FogExp2(), sun = new T.DirectionalLight(), sky = new T.HemisphereLight()
  const step = (kind, zone, reduced = false) => field.update(kind, zone, 1.1, .2, reduced, fog, sun, sky)
  const [rain, snow, ripples] = field.group.children
  for (const [kind, obj] of [['rain',rain], ['snow',snow]]) {
    step(kind,'shore')
    assert.ok(obj.visible)
    const p = obj.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) assert.ok(p.getX(i) > 4.3 || p.getZ(i) > 3.6)
  }
  step('rain','shore',true)
  assert.ok(!rain.visible && !snow.visible && ripples.visible)
  step('rain','terrace',true)
  assert.equal(ripples.visible,false)
  step('rain',null)
  assert.equal(field.group.visible,false)
  assert.equal(fog.density,.014)
})
