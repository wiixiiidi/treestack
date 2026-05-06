/** @see butterfly-dag@4.3.26 TreeCanvas 内部 ScopeCompare */
import { uniq } from 'lodash-es'

export function scopeCompareEndpoints(scope1, scope2, isScopeStrict) {
  const _scope1 = (scope1 || '')
    .split(' ')
    .filter((item) => !!item)
  const _scope2 = (scope2 || '')
    .split(' ')
    .filter((item) => !!item)
  if (!isScopeStrict && (!scope1 || !scope2)) {
    return true
  }
  if (isScopeStrict && !scope1 && !scope2) {
    return true
  }
  const totalScope = _scope1.concat(_scope2)
  const uniqScope = uniq(totalScope)
  if (totalScope.length === uniqScope.length) {
    return false
  }
  return true
}
