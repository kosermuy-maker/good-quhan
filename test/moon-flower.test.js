import { test } from 'node:test'
import assert from 'node:assert/strict'
import { moonFlower } from '../src/components/greenhouse/moonFlower.js'
import { FLOWERS, flowerStage } from '../src/data/greenhouse.js'

test('all garden species have five stages, distinct bloom meshes and two palettes', () => {
  const shapes = new Set()
  for (const [species, {goal}] of Object.entries(FLOWERS)) {
    const stages = Array.from({length:goal+1}, (_,i)=>flowerStage(i,goal).level)
    assert.deepEqual([...new Set(stages)], [0,1,2,3,4])
    assert.equal(stages.indexOf(4),goal)
    for (const level of new Set(stages)) {
      const plant = moonFlower(level<3 ? 'mystery' : species,level,0,true)
      const {geometry,material} = plant
      assert.ok(geometry.index.count/3 < 30000)
      for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite))
      if (level===4) {
        const bud=geometry.morphAttributes.position[0]
        assert.equal(bud.count,geometry.attributes.position.count)
        assert.ok(bud.array.every(Number.isFinite))
        assert.notDeepEqual(bud.array,geometry.attributes.position.array)
        shapes.add(geometry.index.count)
        const other = moonFlower(species,4,1)
        assert.notDeepEqual(geometry.attributes.color.array,other.geometry.attributes.color.array)
        other.geometry.dispose()
        other.material.dispose()
      }
      geometry.dispose()
      material.dispose()
    }
  }
  assert.ok(shapes.size>=8)
})
