import { GVL, TCModel, TCString, VendorList } from '@ohos/ohos_iabtcf'

// Fully synthetic, embedded list. No network or user consent data.
function vendors(): VendorList {
  return {
    gvlSpecificationVersion: 3, vendorListVersion: 42, tcfPolicyVersion: 4,
    lastUpdated: '2024-01-01T00:00:00.000Z',
    purposes: { '1': { id: 1, name: 'Test purpose', description: 'Fixture' } },
    specialPurposes: {}, features: {}, specialFeatures: {}, stacks: {},
    vendors: {
      '1': { id: 1, name: 'Test vendor', purposes: [1], legIntPurposes: [],
        flexiblePurposes: [], specialPurposes: [], features: [], specialFeatures: [] }
    }
  }
}

function encode(allow: boolean): string {
  const gvl = new GVL(vendors())
  const model = new TCModel(gvl)
  model.cmpId = 42
  model.cmpVersion = 7
  model.isServiceSpecific = true
  model.publisherCountryCode = 'US'
  if (allow) {
    model.purposeConsents.set(1)
    model.vendorConsents.set(1)
  }
  model.created = new Date(1704067200000)
  model.lastUpdated = new Date(1704067200000)
  const encoded = TCString.encode(model)
  const decoded = TCString.decode(encoded)
  return [gvl.isReady.toString(), gvl.vendors['1'].name, encoded,
    decoded.vendorListVersion.toString(), decoded.purposeConsents.has(1).toString(),
    decoded.vendorConsents.has(1).toString()].join('|')
}

export function observe(): string[] {
  const output: string[] = []
  try {
    TCString.encode(new TCModel())
    output.push('unexpected success')
  } catch (error) {
    output.push((error as Error).name)
  }
  output.push(encode(false))
  output.push(encode(true))
  return output
}
