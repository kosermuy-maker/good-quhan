// The plinth, sewing box and sconces share a group distinct from the study.
// Derive its state even when a reduced-motion cut skips the transition.
export function showFloors({ room, model, upper, connector }, floor, coast, terrace, settled, onJetty = false) {
  const top = !onJetty && (Boolean(coast) || floor !== 'study' || (!terrace && !settled))
  const bottom = !onJetty && (floor !== 'greenhouse' || !settled)
  const changed = upper.group.visible !== top || room.visible !== bottom || model.visible !== (bottom && !terrace)
  connector.structure.visible = !terrace && !onJetty
  upper.group.visible = connector.cap.visible = top
  connector.supports.visible = bottom
  room.visible = bottom
  model.visible = bottom && !terrace
  return changed
}

export function frameGreenhouse(position, target, view, height, aspect) {
  if (view === 'skylight') {
    // Eye height at the end of the settee. Leave room for the glass ridge.
    position.set(2.86, height + 1.34, -.837)
    target.set(-1.95, height + 2.52, -1.09)
    return Math.max(60, 360 / Math.PI * Math.atan(.46 / aspect))
  }
  if (view === 'planter') {
    position.set(-1.08, height + 2.30, 1.57)
    target.set(-2.25, height + 1.48, -.28)
    return Math.max(41, 360 / Math.PI * Math.atan(.34 / aspect))
  }
  position.set(12.3, height + 8.6, 13.9)
  target.set(-.22, height + 1.95, .10)
  return 34
}

export function frameCoast(position, aim, aspect) {
  // Keep the entire island in the horizontal field, even with a tall canvas.
  const distance = Math.max(38, Math.min(54, 46 / aspect))
  aim.set(2.85, 1.25, 1.2)
  position.set(.493, .545, .679).multiplyScalar(distance).add(aim)
  return Math.max(34, 360 / Math.PI * Math.atan(12.45 / (distance * aspect)))
}
