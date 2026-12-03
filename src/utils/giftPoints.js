export function giftPoints(gift) {
  return gift.minimum === gift.maximum ? `${gift.minimum} 分` : `${gift.minimum}～${gift.maximum} 分`
}
