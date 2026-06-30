import { isNumber } from 'lodash-es'

export function check(v) {
  return isNumber(v) ? v : 0
}
