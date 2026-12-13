import { TCString } from '@ohos/ohos_iabtcf'

// Synthetic version 2 core segments. No user data.
const english = 'CP3tAUAP3tAU' + 'AAqAHBENAqEg' + 'AIAAAAAAACiQ' + 'ABqAAAAA'
const french = 'CP3tAUAP3tAU' + 'ABlAHBFRAqEg' + 'AEAAAAAAAAqI' + 'ABkAAAAA'

function decode(input: string): string {
  try {
    const model = TCString.decode(input)
    return [
      model.version.toString(),
      model.cmpId.toString(),
      model.cmpVersion.toString(),
      model.consentLanguage,
      model.vendorListVersion.toString(),
      model.policyVersion.toString(),
      model.isServiceSpecific.toString(),
      model.publisherCountryCode,
      model.purposeConsents.has(1).toString(),
      model.purposeConsents.has(2).toString(),
      model.vendorConsents.has(1).toString(),
      model.vendorConsents.has(2).toString(),
      model.vendorConsents.has(3).toString()
    ].join('|')
  } catch (error) {
    return (error as Error).name
  }
}

export function observe(): string[] {
  return [english, french, '!', english + '.8', 'C', ''].map((value: string) => decode(value))
}
